// Professional WhatsApp & SMS Message Template Engine for Indian Goods Transport Logistics

function cleanPhone(phone) {
  if (!phone) return "";
  let digits = phone.replace(/[^0-9]/g, "");
  if (digits.length === 10) {
    digits = "91" + digits;
  }
  return digits;
}

function formatCurrency(num) {
  return "₹" + Number(num || 0).toLocaleString("en-IN");
}

function formatDate(date) {
  if (!date) return new Date().toLocaleDateString("en-IN");
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * 1. LR Consignment Booking Alert
 */
function formatLrBookingMessage({ lr, companyName = "Jaipur Golden Logistics Ltd", baseUrl = "http://localhost:3000" }) {
  const trackRef = lr.trackingId || lr.lrNumber || "";
  const trackingLink = `${baseUrl}/track?lr=${encodeURIComponent(trackRef)}`;
  const pkgs = lr.totalPackages || lr.cargoDetails?.length || 1;
  const weight = lr.totalActualWeightKg || lr.totalChargedWeightKg || 0;
  const consignor = lr.consignor?.name || lr.consignorSnapshot?.name || "Consignor";
  const consignee = lr.consignee?.name || lr.consigneeSnapshot?.name || "Consignee";

  return `🚚 *${companyName.toUpperCase()}*
📄 *OFFICIAL GOODS CONSIGNMENT BILTY (LR)*

Dear Customer, your freight consignment has been successfully registered:

• *Tracking ID*: ${lr.trackingId || lr.lrNumber}
• *LR / Bilty #*: ${lr.lrNumber}
• *Booking Date*: ${formatDate(lr.lrDate || lr.createdAt)}
• *Route*: ${lr.originCity || "Origin"} ➔ ${lr.destinationCity || "Destination"}
• *Consignor (Sender)*: ${consignor}
• *Consignee (Receiver)*: ${consignee}
• *Cargo Payload*: ${pkgs} Packages • ${weight} KG
• *Billing Type*: ${lr.paymentMode || "TBB (To Be Billed)"}

🔍 *Live Consignment Tracking & e-Bilty*:
${trackingLink}

Thank you for choosing ${companyName}! 
_Safe • Reliable • On-Time Goods Transit_`;
}

/**
 * 2. Highway Trip Dispatch Alert
 */
function formatTripDispatchMessage({ trip, companyName = "Jaipur Golden Logistics Ltd", baseUrl = "http://localhost:3000" }) {
  const trackingLink = `${baseUrl}/track?q=${encodeURIComponent(trip.vehicleNumber || "")}`;
  const driverName = trip.driverSnapshot?.name || trip.driver?.name || "Pilot Driver";
  const driverPhone = trip.driverSnapshot?.phone || trip.driver?.phone || "-";
  const vehicleNum = trip.vehicleNumber || "Commercial Truck";
  const origin = trip.originBranchId?.name || "Origin Hub";
  const lrCount = trip.lrIds?.length || 0;

  return `🚛 *${companyName.toUpperCase()}*
🛣️ *HIGHWAY TRIP DISPATCH NOTICE*

Consignment load has been dispatched on the national highway:

• *Trip Manifest #*: ${trip.tripNumber}
• *Assigned Truck*: ${vehicleNum} (${trip.vehicleType || "32ft Container"})
• *Origin ➔ Destination*: ${origin} ➔ ${trip.destinationCity || "Destination Hub"}
• *Pilot Driver*: ${driverName} (Ph: ${driverPhone})
• *Consignments Loaded*: ${lrCount} LRs (${trip.totalWeightKg || 0} KG)
• *Dispatch Date*: ${formatDate(trip.tripDate || trip.createdAt)}

📍 *Live Highway Transit Radar*:
${trackingLink}

_In case of any route inquiries, please reach out to our 24x7 control room._`;
}

/**
 * 3. Delivery & Verified e-POD Alert
 */
function formatDeliveryEpodMessage({ lr, companyName = "Jaipur Golden Logistics Ltd", baseUrl = "http://localhost:3000" }) {
  const trackRef = lr.trackingId || lr.lrNumber || "";
  const trackingLink = `${baseUrl}/track?lr=${encodeURIComponent(trackRef)}`;
  const receivedBy = lr.pod?.receivedBy || lr.consignee?.name || "Consignee Representative";
  const deliveryDate = formatDate(lr.pod?.deliveredAt || lr.updatedAt);
  const condition = lr.pod?.hasDamageOrShortage ? "⚠️ Verified with Remarks/Shortage" : "✅ Received in Good Condition (Zero Shortage)";

  return `📦 *${companyName.toUpperCase()}*
✅ *DELIVERY & e-POD CONFIRMATION*

Consignment has been safely delivered at destination:

• *Tracking ID*: ${lr.trackingId || lr.lrNumber}
• *LR / Bilty #*: ${lr.lrNumber}
• *Delivery Date*: ${deliveryDate}
• *Received By*: ${receivedBy}
• *Delivery Status*: ${condition}
• *Destination*: ${lr.destinationCity || "Hub"}

📄 *Verified Digital e-POD Slip*:
${trackingLink}

_Thank you for partnering with ${companyName}!_`;
}

/**
 * 4. Freight Tax Invoice & Payment Reminder
 */
function formatInvoiceBillingMessage({ invoice, companyName = "Jaipur Golden Logistics Ltd" }) {
  const invDate = formatDate(invoice.invoiceDate || invoice.createdAt);
  const total = formatCurrency(invoice.totalAmount || invoice.grossAmount);
  const balance = formatCurrency(invoice.balanceDue !== undefined ? invoice.balanceDue : invoice.totalAmount);
  const partyName = invoice.customerSnapshot?.name || invoice.partyName || "Respected Client";
  const halting = invoice.haltingCharges?.chargeAmount ? ` (incl. Halting Demurrage: ${formatCurrency(invoice.haltingCharges.chargeAmount)})` : "";

  return `🧾 *${companyName.toUpperCase()}*
💼 *FREIGHT TAX INVOICE NOTICE*

Dear ${partyName},

Please find the details for your freight billing statement:

• *Tax Invoice #*: ${invoice.invoiceNumber}
• *Invoice Date*: ${invDate}
• *Total Billed Amount*: ${total}${halting}
• *Outstanding Balance Due*: *${balance}*
• *Payment Terms*: Net 15 Days

Kindly arrange the payment settlement via NEFT/RTGS at your earliest convenience.

_For account reconciliation queries, please contact our Accounts Department._`;
}

/**
 * 5. Payment Inward & Money Receipt Confirmation
 */
function formatPaymentReceiptMessage({ receipt, companyName = "Jaipur Golden Logistics Ltd" }) {
  const receiptDate = formatDate(receipt.receiptDate || receipt.createdAt);
  const amount = formatCurrency(receipt.amountReceived);
  const tds = receipt.tdsAmount ? ` + TDS: ${formatCurrency(receipt.tdsAmount)}` : "";
  const mode = receipt.paymentMode?.replace("_", " ") || "BANK TRANSFER";
  const ref = receipt.referenceNumber ? ` (Ref/UTR: ${receipt.referenceNumber})` : "";
  const partyName = receipt.partySnapshot?.name || "Customer";

  return `💳 *${companyName.toUpperCase()}*
💰 *PAYMENT RECEIPT ACKNOWLEDGMENT*

Dear ${partyName},

We acknowledge with thanks the receipt of your payment:

• *Receipt Voucher #*: ${receipt.receiptNumber}
• *Receipt Date*: ${receiptDate}
• *Amount Received*: *${amount}*${tds}
• *Payment Mode*: ${mode}${ref}
• *Status*: Fully Credited into Company Accounts

_Thank you for your prompt business partnership!_`;
}

/**
 * 6. Driver Monthly Salary Slip & Net Payout Voucher
 */
function formatDriverPayrollMessage({ payroll, companyName = "Jaipur Golden Logistics Ltd" }) {
  const driverName = payroll.driverSnapshot?.name || "Commercial Pilot Driver";
  const net = formatCurrency(payroll.netSalary);
  const month = payroll.payrollMonth || "Current Month";
  const pres = payroll.attendance?.presentDays || 0;
  const trips = payroll.attendance?.tripsCompleted || 0;
  const mode = payroll.paymentDetails?.paymentMode?.replace("_", " ") || "BANK TRANSFER";

  return `💵 *${companyName.toUpperCase()}*
🚚 *DRIVER SALARY & DISBURSEMENT VOUCHER*

Namaste ${driverName} ji,

Aapka mahine ka salary hisaab voucher generate ho gaya hai:

• *Salary Voucher #*: ${payroll.payrollNumber}
• *Month*: ${month}
• *Attendance*: ${pres} Days Present • ${trips} Trips Completed
• *Gross Earnings*: ${formatCurrency(payroll.earnings?.grossEarnings)}
• *Deductions (Advance/Shortage)*: -${formatCurrency(payroll.deductions?.totalDeductions)}
• *Net Take-Home Salary*: *${net}*
• *Disbursement Status*: ${payroll.paymentStatus === "PAID" ? "DISBURSED / CREDITED" : "APPROVED FOR PAYOUT"} (${mode})

_Safe driving bonus aur batta voucher me shamil hai. Jaipur Golden Logistics._`;
}

module.exports = {
  cleanPhone,
  formatCurrency,
  formatDate,
  formatLrBookingMessage,
  formatTripDispatchMessage,
  formatDeliveryEpodMessage,
  formatInvoiceBillingMessage,
  formatPaymentReceiptMessage,
  formatDriverPayrollMessage,
};

