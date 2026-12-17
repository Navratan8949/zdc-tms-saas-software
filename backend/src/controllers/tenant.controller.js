const crypto = require("crypto");
const Company = require("../models/Company");
const Branch = require("../models/Branch");
const User = require("../models/User");
const Vehicle = require("../models/Vehicle");
const Driver = require("../models/Driver");
const Party = require("../models/Party");
const Route = require("../models/Route");
const Booking = require("../models/Booking");
const LorryReceipt = require("../models/LorryReceipt");
const Trip = require("../models/Trip");
const Plan = require("../models/Plan");
const SaasInvoice = require("../models/SaasInvoice");
const NumberingSeries = require("../models/NumberingSeries");
const { logAudit } = require("../utils/auditLogger");
const { deleteUploadedFileIfChanged } = require("../utils/fileCleanup");
const { validateGstinChecksum } = require("../utils/gstValidator");
const { sendSaasInvoiceEmail } = require("../services/email.service");
const {
  ALL_TMS_MODULES,
  DEFAULT_PLAN_MODULES,
  PLAN_DURATION_DAYS,
  syncDurationPlans,
} = require("../constants/tmsModules");

// @desc    Onboard a New Transport Company Tenant (Company + Head Office Branch + Owner User + Default Series)
// @route   POST /api/v1/tenants/onboard
// @access  Private (SUPER_ADMIN only)
exports.onboardCompany = async (req, res, next) => {
  try {
    const {
      name,
      legalName,
      gstin,
      pan,
      email,
      phone,
      address,
      plan = "TRIAL",
      limits,
      enabledModules,
      enabledRoles,
      ownerName,
      ownerEmail,
      ownerPassword,
      ownerPhone,
      branchName = "Head Office",
      branchCode = "HO",
    } = req.body;

    if (!name || !gstin || !email || !phone || !ownerName || !ownerEmail || !ownerPassword) {
      return res.status(400).json({
        success: false,
        message: "Company name, GSTIN, contact details, and Owner credentials are required.",
      });
    }

    const gstCheck = validateGstinChecksum(gstin);
    if (!gstCheck.valid) {
      return res.status(400).json({
        success: false,
        message: gstCheck.error,
      });
    }

    // Check if owner email already exists
    const existingUser = await User.findOne({ email: ownerEmail.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "A user with the specified owner email already exists.",
      });
    }

    // 1. Create Company
    const companyData = {
      name,
      legalName,
      gstin,
      pan,
      email,
      phone,
      address: address || {},
      plan,
      limits: limits || { maxBranches: 2, maxUsers: 10, maxVehicles: 15 },
      status: "ACTIVE",
    };
    if (Array.isArray(enabledModules) && enabledModules.length > 0) {
      companyData.enabledModules = enabledModules;
    }
    if (Array.isArray(enabledRoles)) {
      companyData.enabledRoles = enabledRoles;
    }
    const company = await Company.create(companyData);

    // 2. Create Head Office Branch
    const branch = await Branch.create({
      companyId: company._id,
      name: branchName,
      branchCode: branchCode.toUpperCase(),
      isHeadOffice: true,
      phone: phone,
      email: email,
      address: address || {},
      gstin: gstin || "",
    });

    // 3. Create Company Admin User
    const ownerUser = await User.create({
      companyId: company._id,
      branchIds: [branch._id],
      fullName: ownerName,
      email: ownerEmail,
      password: ownerPassword,
      phone: ownerPhone || phone,
      role: "COMPANY_ADMIN",
      isActive: true,
    });

    // 4. Initialize Default Numbering Series for the Branch
    const defaultDocTypes = [
      { docType: "BOOKING", prefix: `${branchCode}/BK`, suffix: "26-27" },
      { docType: "LR", prefix: `${branchCode}/LR`, suffix: "26-27" },
      { docType: "TRIP", prefix: `${branchCode}/TRIP`, suffix: "26-27" },
      { docType: "INVOICE", prefix: `${branchCode}/INV`, suffix: "26-27" },
      { docType: "RECEIPT", prefix: `${branchCode}/RCP`, suffix: "26-27" },
      { docType: "PAYROLL", prefix: `${branchCode}/PAY`, suffix: "26-27" },
      { docType: "VOUCHER", prefix: `${branchCode}/VCH`, suffix: "26-27" },
      { docType: "EXPENSE", prefix: `${branchCode}/EXP`, suffix: "26-27" },
    ];

    await Promise.all(
      defaultDocTypes.map((item) =>
        NumberingSeries.create({
          companyId: company._id,
          branchId: branch._id,
          docType: item.docType,
          prefix: item.prefix,
          suffix: item.suffix,
          currentNumber: 0,
          paddingLength: 4,
        })
      )
    );

    await logAudit({
      user: req.user,
      action: "ONBOARD_COMPANY",
      module: "TENANT",
      details: {
        companyId: company._id,
        companyName: company.name,
        ownerEmail: ownerUser.email,
      },
      req,
    });

    res.status(201).json({
      success: true,
      message: "Transport company successfully onboarded.",
      data: {
        company,
        headOffice: branch,
        owner: {
          _id: ownerUser._id,
          fullName: ownerUser.fullName,
          email: ownerUser.email,
          role: ownerUser.role,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List all Transport Companies (Tenants)
// @route   GET /api/v1/tenants
// @access  Private (SUPER_ADMIN only)
exports.getAllCompanies = async (req, res, next) => {
  try {
    const { status, plan, search, page = 1, limit = 20 } = req.query;
    const query = {};

    if (status) query.status = status;
    if (plan) query.plan = plan;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { gstin: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Company.countDocuments(query);
    const companies = await Company.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    res.status(200).json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      companies,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Tenant Details by ID (for Super Admin)
// @route   GET /api/v1/tenants/:id
// @access  Private (SUPER_ADMIN)
exports.getTenantById = async (req, res, next) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found." });
    }

    const branches = await Branch.find({ companyId: company._id });
    const users = await User.find({ companyId: company._id }).select("-password");

    res.status(200).json({
      success: true,
      company,
      branches,
      users,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Tenant by Super Admin (Plan, Quotas, Name, Contact)
// @route   PUT /api/v1/tenants/:id
// @access  Private (SUPER_ADMIN)
exports.updateTenantBySuperAdmin = async (req, res, next) => {
  try {
    const {
      name,
      legalName,
      email,
      phone,
      plan,
      limits,
      status,
      gstin,
      pan,
      enabledModules,
      enabledRoles,
    } = req.body;

    const updates = {};
    if (name) updates.name = name;
    if (legalName !== undefined) updates.legalName = legalName;
    if (email) updates.email = email;
    if (phone) updates.phone = phone;
    if (plan) updates.plan = plan;
    if (limits) updates.limits = limits;
    if (status) updates.status = status;
    if (gstin !== undefined) updates.gstin = gstin;
    if (pan !== undefined) updates.pan = pan;
    if (Array.isArray(enabledModules)) updates.enabledModules = enabledModules;
    if (Array.isArray(enabledRoles)) updates.enabledRoles = enabledRoles;

    const company = await Company.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found." });
    }

    await logAudit({
      user: req.user,
      action: "SUPERADMIN_UPDATE_TENANT",
      module: "TENANT",
      details: { companyId: company._id, updates },
      req,
    });

    res.status(200).json({
      success: true,
      message: "Tenant details and quotas updated successfully.",
      company,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Current Company Details
// @route   GET /api/v1/tenants/profile
// @access  Private (COMPANY_ADMIN or Super Admin)
exports.getCompanyProfile = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;

    if (!companyId) {
      return res.status(400).json({
        success: false,
        message: "Company ID is missing from user context.",
      });
    }

    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found.",
      });
    }

    const branchCount = await Branch.countDocuments({ companyId: company._id });
    const userCount = await User.countDocuments({ companyId: company._id });

    res.status(200).json({
      success: true,
      company,
      usage: {
        branches: branchCount,
        users: userCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Company Profile & Settings
// @route   PUT /api/v1/tenants/profile
// @access  Private (COMPANY_ADMIN or Super Admin)
exports.updateCompanyProfile = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.body.companyId;

    const allowedUpdates = [
      "name",
      "legalName",
      "phone",
      "email",
      "address",
      "settings",
      "gstin",
      "pan",
      "logo",
      "bankDetails",
    ];

    const updates = {};
    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const existingCompany = await Company.findById(companyId).select("logo").lean();

    const company = await Company.findByIdAndUpdate(companyId, updates, {
      returnDocument: "after",
      runValidators: true,
    });

    if (updates.logo !== undefined && existingCompany?.logo?.url) {
      deleteUploadedFileIfChanged(existingCompany.logo.url, updates.logo?.url);
    }

    await logAudit({
      user: req.user,
      action: "UPDATE_COMPANY_PROFILE",
      module: "TENANT",
      details: updates,
      req,
    });

    res.status(200).json({
      success: true,
      message: "Company profile updated successfully.",
      company,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change Company Status (Activate, Suspend, Trial)
// @route   PATCH /api/v1/tenants/:id/status
// @access  Private (SUPER_ADMIN only)
exports.changeCompanyStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!["TRIAL", "ACTIVE", "SUSPENDED"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be TRIAL, ACTIVE, or SUSPENDED.",
      });
    }

    const company = await Company.findByIdAndUpdate(
      req.params.id,
      { status },
      { returnDocument: "after" }
    );

    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found." });
    }

    await logAudit({
      user: req.user,
      action: "CHANGE_COMPANY_STATUS",
      module: "TENANT",
      details: { companyId: company._id, newStatus: status },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Company status changed to ${status}.`,
      company,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current tenant's subscription, plan quotas, live usage & available plans
// @route   GET /api/v1/tenants/my-subscription
// @access  Private (Tenant Staff / Company Admin)
exports.getMySubscription = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return res.status(400).json({ success: false, message: "No company context." });
    }

    const [companyRaw, branchesUsed, usersUsed, vehiclesUsed, plansRaw] = await Promise.all([
      Company.findById(companyId),
      Branch.countDocuments({ companyId }),
      User.countDocuments({ companyId }),
      Vehicle.countDocuments({ companyId }),
      Plan.find({ isActive: true }).sort({ pricePerMonth: 1 }),
    ]);

    if (!companyRaw) {
      return res.status(404).json({ success: false, message: "Company not found." });
    }

    const isLegacyCompany =
      !Array.isArray(companyRaw.enabledModules) ||
      companyRaw.enabledModules.length === 0 ||
      (companyRaw.enabledModules.length <= 20 &&
        !companyRaw.enabledModules.includes("MASTERS_PARTIES"));

    if (companyRaw.plan === "TRIAL") {
      let dirty = false;
      if (isLegacyCompany || companyRaw.enabledModules.length < ALL_TMS_MODULES.length) {
        companyRaw.enabledModules = ALL_TMS_MODULES;
        dirty = true;
      }
      if ((companyRaw.limits?.maxBranches || 0) < 20) {
        companyRaw.limits = { maxBranches: 20, maxUsers: 100, maxVehicles: 200 };
        dirty = true;
      }
      if (!companyRaw.trialEndsAt) {
        const baseTime = companyRaw.createdAt ? new Date(companyRaw.createdAt).getTime() : Date.now();
        companyRaw.trialEndsAt = new Date(baseTime + 14 * 24 * 60 * 60 * 1000);
        dirty = true;
      }
      if (dirty) await companyRaw.save();
    } else if (isLegacyCompany && DEFAULT_PLAN_MODULES[companyRaw.plan]) {
      companyRaw.enabledModules = DEFAULT_PLAN_MODULES[companyRaw.plan];
      await companyRaw.save();
    }

    const syncedPlans = await syncDurationPlans(Plan);
    const plans = syncedPlans.map((p) => p.toObject());

    const company = companyRaw.toObject();
    const saasInvoices = await SaasInvoice.find({ companyId, status: "PAID" })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    res.status(200).json({
      success: true,
      data: {
        company,
        usage: {
          branchesUsed,
          usersUsed,
          vehiclesUsed,
        },
        availablePlans: plans,
        saasInvoices,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get live onboarding checklist completion status for current tenant
// @route   GET /api/v1/tenants/onboarding-status
// @access  Private (COMPANY_ADMIN, BRANCH_MANAGER, SUPER_ADMIN)
exports.getOnboardingStatus = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return res.status(400).json({ success: false, message: "No company context." });
    }

    const [company, partiesCount, vehiclesCount, driversCount, lrsCount, tripsCount, demoLrCount, demoVehicleCount] =
      await Promise.all([
        Company.findById(companyId)
          .select("name logo logoUrl gstin lrTermsAndConditions bankDetails")
          .lean(),
        Party.countDocuments({ companyId }),
        Vehicle.countDocuments({ companyId }),
        Driver.countDocuments({ companyId }),
        LorryReceipt.countDocuments({ companyId }),
        Trip.countDocuments({ companyId }),
        LorryReceipt.countDocuments({ companyId, lrNumber: /\/LR\/DEMO-01$/ }),
        Vehicle.countDocuments({ companyId, vehicleNumber: /^RJ14-DM-/ }),
      ]);

    const hasBranding = Boolean(
      company?.logo?.url ||
        company?.logoUrl ||
        company?.lrTermsAndConditions ||
        company?.bankDetails?.accountNumber
    );

    res.status(200).json({
      success: true,
      data: {
        hasBranding,
        partiesCount,
        vehiclesCount,
        driversCount,
        lrsCount,
        tripsCount,
        hasDemoData: demoLrCount > 0 || demoVehicleCount > 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Self-serve Plan Upgrade for Company Admin
// @route   POST /api/v1/tenants/my-subscription/upgrade
// @access  Private (COMPANY_ADMIN)
exports.upgradeMyPlan = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { planId } = req.body;
    if (!planId) {
      return res.status(400).json({ success: false, message: "Plan ID is required." });
    }

    const targetPlan = await Plan.findOne({ planId: String(planId).toUpperCase(), isActive: true });
    if (!targetPlan) {
      return res.status(404).json({ success: false, message: "Selected plan not found." });
    }

    if (req.user?.role !== "SUPER_ADMIN") {
      if (targetPlan.planId === "TRIAL") {
        return res.status(400).json({
          success: false,
          message: "Free Trial cannot be reactivated. Please choose a paid SaaS plan.",
        });
      }
      if (Number(targetPlan.pricePerMonth || 0) > 0) {
        return res.status(402).json({
          success: false,
          message: "Paid plans require Razorpay payment verification before activation.",
        });
      }
    }

    const updates = {
      plan: targetPlan.planId,
      status: targetPlan.planId === "TRIAL" ? "TRIAL" : "ACTIVE",
      trialEndsAt:
        targetPlan.planId === "TRIAL"
          ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
          : null,
      limits: targetPlan.limits,
    };
    if (Array.isArray(targetPlan.enabledModules) && targetPlan.enabledModules.length > 0) {
      updates.enabledModules = targetPlan.enabledModules;
    }

    const company = await Company.findByIdAndUpdate(companyId, updates, {
      returnDocument: "after",
    });

    await logAudit({
      user: req.user,
      action: "UPGRADE_COMPANY_PLAN",
      module: "TENANT",
      details: { companyId, newPlan: targetPlan.planId },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Upgraded to ${targetPlan.name} (${targetPlan.planId})!`,
      company,
    });
  } catch (error) {
    next(error);
  }
};

async function generateNextSaasInvoiceNumber() {
  const count = await SaasInvoice.countDocuments();
  return `TMS/SAAS/26-27/${String(count + 1).padStart(4, "0")}`;
}

// @desc    Create Razorpay Order (or Sandbox Test Order) for SaaS Plan Checkout
// @route   POST /api/v1/tenants/my-subscription/create-order
// @access  Private (COMPANY_ADMIN)
exports.createSubscriptionOrder = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { planId } = req.body;
    if (!planId) {
      return res.status(400).json({ success: false, message: "Plan ID is required." });
    }

    const targetPlan = await Plan.findOne({ planId: String(planId).toUpperCase(), isActive: true });
    if (!targetPlan) {
      return res.status(404).json({ success: false, message: "Selected plan not found." });
    }

    const baseAmount = Number(targetPlan.pricePerMonth || 0);
    const gstRate = 18;
    const gstAmount = Math.round((baseAmount * gstRate) / 100);
    const totalAmount = baseAmount + gstAmount;

    const invoiceNumber = await generateNextSaasInvoiceNumber();
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    let razorpayOrderId = `order_sandbox_${Date.now()}`;
    let sandboxMode = true;

    if (keyId && keySecret && totalAmount > 0) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: totalAmount * 100,
          currency: "INR",
          receipt: invoiceNumber,
          notes: { companyId: String(companyId), planId: targetPlan.planId },
        }),
      });
      const rzpData = await rzpRes.json();
      if (!rzpRes.ok || !rzpData.id) {
        return res.status(502).json({
          success: false,
          message: rzpData?.error?.description || "Failed to initialize Razorpay order.",
        });
      }
      razorpayOrderId = rzpData.id;
      sandboxMode = false;
    }

    const invoice = await SaasInvoice.create({
      invoiceNumber,
      companyId,
      planId: targetPlan.planId,
      planName: targetPlan.name,
      baseAmount,
      gstRate,
      gstAmount,
      totalAmount,
      razorpayOrderId,
      paymentMode: sandboxMode ? "SANDBOX_TEST" : "RAZORPAY",
      status: "PENDING",
    });

    res.status(201).json({
      success: true,
      order: {
        orderId: razorpayOrderId,
        amountPaise: totalAmount * 100,
        currency: "INR",
        keyId: sandboxMode ? null : keyId,
        sandboxMode,
        invoiceId: invoice._id,
        invoiceNumber,
        planId: targetPlan.planId,
        planName: targetPlan.name,
        baseAmount,
        gstAmount,
        totalAmount,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Razorpay Payment Signature & Activate SaaS Plan + Mark GST Invoice Paid
// @route   POST /api/v1/tenants/my-subscription/verify-payment
// @access  Private (COMPANY_ADMIN)
exports.verifySubscriptionPayment = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      invoiceId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      sandboxConfirmed,
    } = req.body;

    const invoice = await SaasInvoice.findOne({
      _id: invoiceId,
      companyId,
    });

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Subscription order not found." });
    }

    if (invoice.paymentMode === "RAZORPAY") {
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      const expected = crypto
        .createHmac("sha256", keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (expected !== razorpay_signature) {
        invoice.status = "FAILED";
        await invoice.save();
        return res.status(400).json({
          success: false,
          message: "Payment signature verification failed.",
        });
      }
      invoice.razorpayPaymentId = razorpay_payment_id;
    } else {
      if (!sandboxConfirmed) {
        return res.status(400).json({ success: false, message: "Sandbox payment not confirmed." });
      }
      invoice.razorpayPaymentId = `pay_sandbox_${Date.now()}`;
    }

    const targetPlan = await Plan.findOne({ planId: invoice.planId });
    const durationDays =
      targetPlan?.durationDays || PLAN_DURATION_DAYS[invoice.planId] || 90;

    invoice.status = "PAID";
    invoice.paidAt = new Date();
    invoice.billingPeriodStart = new Date();
    invoice.billingPeriodEnd = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
    await invoice.save();

    const existingCompany = await Company.findById(companyId).select("enabledModules limits");
    const updates = {
      plan: invoice.planId,
      status: "ACTIVE",
      trialEndsAt: null,
      subscriptionEndsAt: invoice.billingPeriodEnd,
    };
    if (targetPlan && (!existingCompany?.limits || !existingCompany.limits.maxBranches)) {
      updates.limits = targetPlan.limits;
    }
    // Preserve client-specific custom module permissions assigned by Super Admin!
    if (!Array.isArray(existingCompany?.enabledModules) || existingCompany.enabledModules.length === 0) {
      updates.enabledModules = ALL_TMS_MODULES;
    }

    const company = await Company.findByIdAndUpdate(companyId, updates, {
      returnDocument: "after",
    });

    await logAudit({
      user: req.user,
      action: "SAAS_PAYMENT_VERIFIED",
      module: "TENANT",
      details: {
        companyId,
        planId: invoice.planId,
        invoiceNumber: invoice.invoiceNumber,
        totalAmount: invoice.totalAmount,
        paymentId: invoice.razorpayPaymentId,
      },
      req,
    });

    sendSaasInvoiceEmail({
      to: company?.email || req.user?.email,
      companyName: company?.name,
      invoice,
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Payment verified! ${invoice.planName} activated & GST Invoice ${invoice.invoiceNumber} issued.`,
      company,
      invoice,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    1-Click Sample Demo Data Seeder for New Trial Tenants
// @route   POST /api/v1/tenants/seed-demo
// @access  Private (COMPANY_ADMIN)
exports.seedDemoData = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return res.status(400).json({ success: false, message: "No company context." });
    }

    const [existingLrs, existingTrips] = await Promise.all([
      LorryReceipt.countDocuments({ companyId }),
      Trip.countDocuments({ companyId }),
    ]);

    if (existingLrs > 0 || existingTrips > 0) {
      return res.status(400).json({
        success: false,
        message: "Workspace already has live LRs or Trips.",
      });
    }

    const branch = await Branch.findOne({ companyId }).sort({ isHeadOffice: -1, createdAt: 1 });
    if (!branch) {
      return res.status(400).json({ success: false, message: "No branch found for company." });
    }

    const code = branch.branchCode || "HO";

    const [consignor, consignee] = await Party.insertMany([
      {
        companyId,
        partyType: "CONSIGNOR",
        name: "Bharat Steel & Pipes Pvt Ltd",
        phone: "9829011122",
        gstin: "08AABCB1234F1Z5",
        address: { city: "Jaipur", state: "Rajasthan" },
      },
      {
        companyId,
        partyType: "CONSIGNEE",
        name: "Metro Infra Projects Ltd",
        phone: "9811022233",
        gstin: "07AABCM5678G1Z2",
        address: { city: "Delhi NCR", state: "Delhi" },
      },
    ]);

    await Route.create({
      companyId,
      originCity: branch.address?.city || "Jaipur",
      destinationCity: "Delhi NCR",
      distanceKm: 280,
      estimatedHours: 6,
    });

    const vehicle = await Vehicle.create({
      companyId,
      branchId: branch._id,
      vehicleNumber: `RJ14-DM-${String(Math.floor(1000 + Math.random() * 8999))}`,
      vehicleType: "32 Ft Multi-Axle Container",
      ownershipType: "OWNED",
      payloadCapacityKg: 15000,
    });

    const driver = await Driver.create({
      companyId,
      branchId: branch._id,
      name: "Vikram Singh (Demo)",
      phone: "9829099887",
      licenseNumber: `RJ14-2026-${Math.floor(10000 + Math.random() * 89999)}`,
    });

    const booking = await Booking.create({
      companyId,
      branchId: branch._id,
      bookingNumber: `${code}/BK/DEMO-01`,
      loadType: "FTL",
      originCity: branch.address?.city || "Jaipur",
      destinationCity: "Delhi NCR",
      consignorId: consignor._id,
      consignor: { name: consignor.name, phone: consignor.phone, gstin: consignor.gstin },
      consigneeId: consignee._id,
      consignee: { name: consignee.name, phone: consignee.phone, gstin: consignee.gstin },
      items: [
        {
          commodityName: "MS Steel Pipes (Demo)",
          packagingType: "BUNDLES",
          quantity: 24,
          actualWeightKg: 12000,
          chargedWeightKg: 12000,
        },
      ],
      totalPackages: 24,
      totalActualWeightKg: 12000,
      totalChargedWeightKg: 12000,
      charges: { basicFreight: 32000, subTotal: 32000, netTotal: 32000 },
      paymentMode: "TBB",
      status: "LR_GENERATED",
      createdBy: req.user._id,
    });

    const lr = await LorryReceipt.create({
      companyId,
      branchId: branch._id,
      bookingId: booking._id,
      bookingNumber: booking.bookingNumber,
      lrNumber: `${code}/LR/DEMO-01`,
      loadType: "FTL",
      originCity: branch.address?.city || "Jaipur",
      destinationCity: "Delhi NCR",
      consignor: { name: consignor.name, phone: consignor.phone, gstin: consignor.gstin },
      consignee: { name: consignee.name, phone: consignee.phone, gstin: consignee.gstin },
      cargoDetails: [
        {
          description: "MS Steel Pipes (Demo)",
          packagingType: "BUNDLES",
          quantity: 24,
          actualWeightKg: 12000,
          chargedWeightKg: 12000,
        },
      ],
      totalPackages: 24,
      totalActualWeightKg: 12000,
      totalChargedWeightKg: 12000,
      freightBreakup: { basicFreight: 32000, subTotal: 32000, netTotal: 32000 },
      paymentMode: "TBB",
      status: "IN_TRANSIT",
      createdBy: req.user._id,
    });

    const trip = await Trip.create({
      companyId,
      originBranchId: branch._id,
      originCity: branch.address?.city || "Jaipur",
      destinationCity: "Delhi NCR",
      tripNumber: `${code}/TRIP/DEMO-01`,
      vehicleNumber: vehicle.vehicleNumber,
      vehicleType: vehicle.vehicleType,
      driver: { name: driver.name, phone: driver.phone, licenseNumber: driver.licenseNumber },
      lrIds: [lr._id],
      totalPackages: 24,
      totalWeightKg: 12000,
      advanceToDriver: 8000,
      status: "IN_TRANSIT",
      dispatchedAt: new Date(),
      createdBy: req.user._id,
    });

    lr.tripId = trip._id;
    await lr.save();

    await logAudit({
      user: req.user,
      action: "SEED_DEMO_DATA",
      module: "TENANT",
      details: { companyId, tripNumber: trip.tripNumber, lrNumber: lr.lrNumber },
      req,
    });

    res.status(201).json({
      success: true,
      message: "Sample transport data loaded! Refreshing your dashboard...",
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove Sample Demo Data for Current Tenant (preserves real production data)
// @route   DELETE /api/v1/tenants/seed-demo
// @access  Private (COMPANY_ADMIN, SUPER_ADMIN)
exports.clearDemoData = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    if (!companyId) {
      return res.status(400).json({ success: false, message: "No company context." });
    }

    const [tripsDel, lrsDel, bookingsDel, driversDel, vehiclesDel, partiesDel, routesDel] =
      await Promise.all([
        Trip.deleteMany({ companyId, tripNumber: /\/TRIP\/DEMO-01$/ }),
        LorryReceipt.deleteMany({ companyId, lrNumber: /\/LR\/DEMO-01$/ }),
        Booking.deleteMany({ companyId, bookingNumber: /\/BK\/DEMO-01$/ }),
        Driver.deleteMany({ companyId, name: "Vikram Singh (Demo)" }),
        Vehicle.deleteMany({ companyId, vehicleNumber: /^RJ14-DM-/ }),
        Party.deleteMany({
          companyId,
          name: { $in: ["Bharat Steel & Pipes Pvt Ltd", "Metro Infra Projects Ltd"] },
        }),
        Route.deleteMany({ companyId, destinationCity: "Delhi NCR", distanceKm: 280 }),
      ]);

    const totalDeleted =
      (tripsDel.deletedCount || 0) +
      (lrsDel.deletedCount || 0) +
      (bookingsDel.deletedCount || 0) +
      (driversDel.deletedCount || 0) +
      (vehiclesDel.deletedCount || 0) +
      (partiesDel.deletedCount || 0) +
      (routesDel.deletedCount || 0);

    await logAudit({
      user: req.user,
      action: "CLEAR_DEMO_DATA",
      module: "TENANT",
      details: { companyId, totalDeleted },
      req,
    });

    res.status(200).json({
      success: true,
      message:
        totalDeleted > 0
          ? `Removed ${totalDeleted} sample demo records from your workspace!`
          : "No sample demo records found to remove.",
      totalDeleted,
    });
  } catch (error) {
    next(error);
  }
};
