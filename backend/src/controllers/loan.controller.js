const VehicleLoan = require("../models/VehicleLoan");
const Vehicle = require("../models/Vehicle");
const Company = require("../models/Company");
const User = require("../models/User");
const InAppAlert = require("../models/InAppAlert");
const { sendLoanEmiAlertEmail, isSmtpConfigured } = require("../services/email.service");
const { logAudit } = require("../utils/auditLogger");

/**
 * Compute EMI, total interest, total payable, and monthly amortization schedule.
 */
function calculateLoanSchedule({
  loanAmount,
  downPayment,
  interestRate,
  interestType,
  totalInstallments,
  customEmiAmount,
  loanStartDate,
  emiDeductionDay,
}) {
  const principal = Math.max(0, Number(loanAmount || 0) - Number(downPayment || 0));
  const n = Math.max(1, parseInt(totalInstallments, 10) || 12);
  const annualRate = Math.max(0, Number(interestRate || 0));
  const monthlyRate = annualRate / 12 / 100;

  let emi = Number(customEmiAmount || 0);
  if (!emi || emi <= 0) {
    if (annualRate === 0) {
      emi = Math.round(principal / n);
    } else if (interestType === "FLAT") {
      const flatInterest = principal * (annualRate / 100) * (n / 12);
      emi = Math.round((principal + flatInterest) / n);
    } else {
      const factor = Math.pow(1 + monthlyRate, n);
      emi = Math.round((principal * monthlyRate * factor) / (factor - 1));
    }
  } else {
    emi = Math.round(emi);
  }

  const totalPayable = emi * n;
  const totalInterest = Math.max(0, totalPayable - principal);

  const start = loanStartDate ? new Date(loanStartDate) : new Date();
  const day = Math.min(31, Math.max(1, parseInt(emiDeductionDay, 10) || start.getDate() || 5));

  // First due date: if start date's day >= deduction day, start next month; else same month
  let firstMonthOffset = start.getDate() > day ? 1 : 0;

  const installments = [];
  let remainingPrincipal = principal;
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  for (let i = 0; i < n; i++) {
    const targetYear = start.getFullYear();
    const targetMonth = start.getMonth() + firstMonthOffset + i;
    const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const dueDate = new Date(targetYear, targetMonth, Math.min(day, lastDayOfMonth), 10, 0, 0);

    let interestComp = 0;
    let principalComp = 0;
    if (interestType === "FLAT") {
      interestComp = Math.round(totalInterest / n);
      principalComp = Math.max(0, emi - interestComp);
    } else if (monthlyRate > 0) {
      interestComp = Math.round(remainingPrincipal * monthlyRate);
      principalComp = Math.max(0, emi - interestComp);
      remainingPrincipal = Math.max(0, remainingPrincipal - principalComp);
    } else {
      principalComp = emi;
    }

    const isPastDue = dueDate < now;
    installments.push({
      installmentNumber: i + 1,
      dueDate,
      emiAmount: emi,
      principalComponent: principalComp,
      interestComponent: interestComp,
      status: isPastDue ? "OVERDUE" : "PENDING",
    });
  }

  const computedEndDate =
    installments.length > 0 ? installments[installments.length - 1].dueDate : start;

  return {
    principalAmount: principal,
    emiAmount: emi,
    totalInterest,
    totalPayable,
    loanEndDate: computedEndDate,
    installments,
  };
}

/**
 * Resolve recipient email list for a company (company email + active COMPANY_ADMIN / ACCOUNTANT).
 */
async function getCompanyFinanceEmails(companyId) {
  const [company, staff] = await Promise.all([
    Company.findById(companyId).select("name email").lean(),
    User.find({
      companyId,
      isActive: true,
      role: { $in: ["COMPANY_ADMIN", "ACCOUNTANT", "BRANCH_MANAGER"] },
      email: { $ne: "" },
    })
      .select("email")
      .lean(),
  ]);
  const emails = new Set();
  if (company?.email) emails.add(company.email.trim());
  for (const u of staff) {
    if (u.email) emails.add(u.email.trim());
  }
  return { companyName: company?.name || "TMS Partner", emails: Array.from(emails) };
}

exports.getLoans = async (req, res) => {
  try {
    const companyId = req.companyId;
    const { status, vehicleId, search } = req.query;

    const filter = { companyId };
    if (status && status !== "ALL" && status !== "OVERDUE_EMIS") {
      filter.status = status;
    }
    if (vehicleId) filter.vehicleId = vehicleId;
    if (search) {
      const rx = new RegExp(search.trim(), "i");
      filter.$or = [{ vehicleNumber: rx }, { bankName: rx }, { loanNumber: rx }];
    }

    const loans = await VehicleLoan.find(filter)
      .populate("vehicleId", "vehicleNumber vehicleType ownershipType")
      .sort({ createdAt: -1 });

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // Sync overdue status dynamically on read for display accuracy
    let totalActiveLoans = 0;
    let totalFinancedPrincipal = 0;
    let monthlyEmiOutflow = 0;
    let totalRemainingBalance = 0;
    let overdueEmisCount = 0;
    let upcomingEmisCount = 0;
    const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const enrichedLoans = loans.map((loanDoc) => {
      const loan = loanDoc.toObject();
      let paidCount = 0;
      let paidTotal = 0;
      let overdueCount = 0;
      let nextDueInstallment = null;

      loan.installments = (loan.installments || []).map((inst) => {
        const due = new Date(inst.dueDate);
        let effStatus = inst.status;
        if (effStatus !== "PAID" && due < now && loan.status === "ACTIVE") {
          effStatus = "OVERDUE";
        }
        if (effStatus === "PAID") {
          paidCount++;
          paidTotal += inst.paidAmount || inst.emiAmount || 0;
        } else {
          if (!nextDueInstallment) nextDueInstallment = { ...inst, status: effStatus };
          if (effStatus === "OVERDUE") overdueCount++;
          if (loan.status === "ACTIVE" && due >= now && due <= threeDaysLater) {
            upcomingEmisCount++;
          }
        }
        return { ...inst, status: effStatus };
      });

      const remainingBalance = Math.max(0, (loan.totalPayable || 0) - paidTotal);
      if (loan.status === "ACTIVE") {
        totalActiveLoans++;
        totalFinancedPrincipal += loan.principalAmount || 0;
        monthlyEmiOutflow += loan.emiAmount || 0;
        totalRemainingBalance += remainingBalance;
        overdueEmisCount += overdueCount;
      }

      return {
        ...loan,
        paidInstallmentsCount: paidCount,
        remainingInstallmentsCount: Math.max(0, (loan.totalInstallments || 0) - paidCount),
        paidAmountTotal: paidTotal,
        remainingBalance,
        overdueCount,
        nextDueInstallment,
      };
    });

    const finalLoans =
      status === "OVERDUE_EMIS"
        ? enrichedLoans.filter((l) => l.status === "ACTIVE" && l.overdueCount > 0)
        : enrichedLoans;

    res.json({
      success: true,
      loans: finalLoans,
      summary: {
        totalActiveLoans,
        totalFinancedPrincipal,
        monthlyEmiOutflow,
        totalRemainingBalance,
        overdueEmisCount,
        upcomingEmisCount,
      },
    });
  } catch (error) {
    console.error("Get Loans Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getLoanById = async (req, res) => {
  try {
    const loan = await VehicleLoan.findOne({ _id: req.params.id, companyId: req.companyId })
      .populate("vehicleId", "vehicleNumber vehicleType")
      .lean();
    if (!loan) {
      return res.status(404).json({ success: false, message: "Loan record not found" });
    }
    res.json({ success: true, loan });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createLoan = async (req, res) => {
  try {
    const companyId = req.companyId;
    const {
      vehicleId,
      bankName,
      loanNumber,
      loanAmount,
      downPayment,
      interestRate,
      interestType,
      totalInstallments,
      emiAmount,
      loanStartDate,
      loanEndDate,
      emiDeductionDay,
      status,
      notes,
    } = req.body;

    if (!vehicleId || !bankName || !loanAmount) {
      return res.status(400).json({
        success: false,
        message: "Vehicle, Bank Name, and Loan Amount are required",
      });
    }

    const vehicle = await Vehicle.findOne({ _id: vehicleId, companyId }).select("vehicleNumber");
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Selected vehicle not found" });
    }

    const schedule = calculateLoanSchedule({
      loanAmount,
      downPayment,
      interestRate,
      interestType: interestType || "REDUCING",
      totalInstallments: totalInstallments || 12,
      customEmiAmount: emiAmount,
      loanStartDate: loanStartDate || new Date(),
      emiDeductionDay: emiDeductionDay || 5,
    });

    const loan = await VehicleLoan.create({
      companyId,
      vehicleId: vehicle._id,
      vehicleNumber: vehicle.vehicleNumber,
      bankName: bankName.trim(),
      loanNumber: (loanNumber || "").trim().toUpperCase(),
      loanAmount: Number(loanAmount),
      downPayment: Number(downPayment || 0),
      principalAmount: schedule.principalAmount,
      interestRate: Number(interestRate || 0),
      interestType: interestType || "REDUCING",
      totalInstallments: Number(totalInstallments || 12),
      emiAmount: schedule.emiAmount,
      totalInterest: schedule.totalInterest,
      totalPayable: schedule.totalPayable,
      loanStartDate: loanStartDate ? new Date(loanStartDate) : new Date(),
      loanEndDate: loanEndDate ? new Date(loanEndDate) : schedule.loanEndDate,
      emiDeductionDay: Number(emiDeductionDay || 5),
      status: status || "ACTIVE",
      notes: notes || "",
      installments: schedule.installments,
      createdBy: req.user._id,
    });

    await logAudit({
      req,
      action: "CREATE_VEHICLE_LOAN",
      entityType: "LOAN",
      entityId: loan._id,
      description: `Registered ${loan.bankName} loan for ${loan.vehicleNumber} (EMI ₹${loan.emiAmount})`,
    });

    res.status(201).json({ success: true, loan });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "A loan with this Account / Loan Number already exists.",
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateLoan = async (req, res) => {
  try {
    const loan = await VehicleLoan.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!loan) {
      return res.status(404).json({ success: false, message: "Loan not found" });
    }

    const { bankName, loanNumber, emiDeductionDay, status, notes, foreclosureNotes } = req.body;
    if (bankName !== undefined) loan.bankName = bankName.trim();
    if (loanNumber !== undefined) loan.loanNumber = loanNumber.trim().toUpperCase();
    if (emiDeductionDay !== undefined) loan.emiDeductionDay = Number(emiDeductionDay);
    if (status !== undefined) loan.status = status;
    if (notes !== undefined) loan.notes = notes;
    if (foreclosureNotes !== undefined) loan.foreclosureNotes = foreclosureNotes;

    await loan.save();
    res.json({ success: true, loan });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.payInstallment = async (req, res) => {
  try {
    const { id, installmentId } = req.params;
    const { paymentMode, transactionRef, paidDate, paidAmount, markAs } = req.body;

    const loan = await VehicleLoan.findOne({ _id: id, companyId: req.companyId });
    if (!loan) {
      return res.status(404).json({ success: false, message: "Loan not found" });
    }

    const inst = loan.installments.id(installmentId);
    if (!inst) {
      return res.status(404).json({ success: false, message: "Installment not found" });
    }

    if (markAs === "PENDING") {
      inst.status = new Date(inst.dueDate) < new Date() ? "OVERDUE" : "PENDING";
      inst.paidDate = null;
      inst.paidAmount = 0;
      inst.paymentMode = "";
      inst.transactionRef = "";
      if (loan.status === "CLOSED") loan.status = "ACTIVE";
    } else {
      inst.status = "PAID";
      inst.paidDate = paidDate ? new Date(paidDate) : new Date();
      inst.paidAmount = Number(paidAmount || inst.emiAmount);
      inst.paymentMode = paymentMode || "AUTO_DEBIT";
      inst.transactionRef = transactionRef || "";
      inst.remarks = req.body.remarks || "";

      // Auto-close loan if all installments are PAID
      const allPaid = loan.installments.every((i) => i.status === "PAID");
      if (allPaid) {
        loan.status = "CLOSED";
      }
      // Clear any persisted InAppAlert for this installment
      await InAppAlert.deleteOne({
        companyId: req.companyId,
        alertKey: `loan-emi-${loan._id}-${inst._id}`,
      });
    }

    await loan.save();

    await logAudit({
      req,
      action: markAs === "PENDING" ? "REVERT_LOAN_EMI" : "PAY_LOAN_EMI",
      entityType: "LOAN",
      entityId: loan._id,
      description: `EMI #${inst.installmentNumber} for ${loan.vehicleNumber} marked ${inst.status}`,
    });

    res.json({ success: true, loan });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.sendManualEmiReminder = async (req, res) => {
  try {
    const loan = await VehicleLoan.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!loan) {
      return res.status(404).json({ success: false, message: "Loan not found" });
    }

    const nextPending = loan.installments.find((i) => i.status !== "PAID");
    if (!nextPending) {
      return res.status(400).json({ success: false, message: "All EMIs are already paid!" });
    }

    const { companyName, emails } = await getCompanyFinanceEmails(req.companyId);
    if (emails.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No company or accountant email configured to send alert.",
      });
    }

    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const due = new Date(nextPending.dueDate);
    due.setHours(0, 0, 0, 0);
    const daysLeft = Math.floor((due - now) / (1000 * 60 * 60 * 24));

    // Upsert In-App Alert too
    await InAppAlert.findOneAndUpdate(
      { alertKey: `loan-emi-${loan._id}-${nextPending._id}`, companyId: req.companyId },
      {
        $set: {
          category: "ACCOUNTS",
          severity: daysLeft <= 0 ? "CRITICAL" : "WARNING",
          title: `EMI ${daysLeft < 0 ? "Overdue" : "Due"}: ${loan.vehicleNumber}`,
          message: `${loan.bankName} EMI #${nextPending.installmentNumber}/${loan.totalInstallments} of ₹${nextPending.emiAmount.toLocaleString("en-IN")} due on ${due.toLocaleDateString("en-IN")}.`,
          link: "/admin/expenses/loans",
          entityType: "LOAN",
          entityId: loan._id,
          scheduledDate: new Date(),
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
        $setOnInsert: { isRead: false },
      },
      { upsert: true }
    );

    if (!isSmtpConfigured()) {
      return res.json({
        success: true,
        emailSent: false,
        message: "In-App Bell Alert created! (SMTP not configured on server for outgoing email.)",
      });
    }

    const emailRes = await sendLoanEmiAlertEmail({
      to: emails.join(","),
      companyName,
      vehicleNumber: loan.vehicleNumber,
      bankName: loan.bankName,
      loanNumber: loan.loanNumber,
      installmentNumber: nextPending.installmentNumber,
      totalInstallments: loan.totalInstallments,
      emiAmount: nextPending.emiAmount,
      dueDate: nextPending.dueDate,
      daysLeft,
    });

    nextPending.lastAlertSentDate = new Date().toISOString().split("T")[0];
    await loan.save();

    res.json({
      success: true,
      emailSent: Boolean(emailRes?.sent),
      recipients: emails,
      message: emailRes?.sent
        ? `EMI Email & In-App alert sent to ${emails.join(", ")}`
        : "In-App Alert created (SMTP send skipped).",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteLoan = async (req, res) => {
  try {
    const loan = await VehicleLoan.findOneAndDelete({
      _id: req.params.id,
      companyId: req.companyId,
    });
    if (!loan) {
      return res.status(404).json({ success: false, message: "Loan not found" });
    }
    await InAppAlert.deleteMany({ companyId: req.companyId, entityType: "LOAN", entityId: loan._id });
    res.json({ success: true, message: "Vehicle loan deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

