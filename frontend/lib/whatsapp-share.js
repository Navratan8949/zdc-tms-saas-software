// WhatsApp & SMS Sharing Utility for TMS SaaS Platform

export const cleanPhoneForWhatsApp = (phone) => {
  if (!phone) return "";
  let cleaned = phone.replace(/[^0-9]/g, "");
  // If Indian mobile number is 10 digits without country code, add 91
  if (cleaned.length === 10) {
    cleaned = "91" + cleaned;
  }
  return cleaned;
};

export const generateBiltyWhatsAppMessage = ({
  lr,
  companyName = "Transporter Logistics",
  baseUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
}) => {
  const trackingLink = `${baseUrl}/track?lr=${encodeURIComponent(lr.lrNumber)}`;
  const packages = lr.totalPackages || lr.cargoDetails?.length || 1;
  const weight = lr.totalActualWeightKg || lr.totalChargedWeightKg || 0;
  const consignorName = lr.consignor?.name || "Consignor";
  const consigneeName = lr.consignee?.name || "Consignee";

  return `🚚 *${companyName.toUpperCase()}*
📄 *Official Goods Consignment Bilty (LR)*

Dear Customer, your goods have been booked successfully:

• *LR / Bilty #*: ${lr.lrNumber}
• *Booking Date*: ${new Date(lr.lrDate || Date.now()).toLocaleDateString("en-IN")}
• *Route*: ${lr.originCity} ➔ ${lr.destinationCity}
• *Consignor (Sender)*: ${consignorName}
• *Consignee (Receiver)*: ${consigneeName}
• *Cargo Payload*: ${packages} Pkgs • ${weight} KG
• *Payment Mode*: ${lr.paymentMode || "TBB"}

🔍 *Live Consignment Tracking & e-Bilty*:
${trackingLink}

Thank you for choosing ${companyName}! For any assistance, please reply to this number.`;
};

export const generateTripDispatchWhatsAppMessage = ({
  trip,
  companyName = "Transporter Logistics",
  baseUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
}) => {
  const trackingLink = `${baseUrl}/track?q=${encodeURIComponent(trip.vehicleNumber)}`;
  const origin = trip.originBranchId?.name || "Origin Hub";
  const driverName = trip.driver?.name || "Pilot Driver";
  const driverPhone = trip.driver?.phone || "-";

  return `🚛 *${companyName.toUpperCase()}*
🛣️ *Highway Trip Dispatch Notice*

Truck has been loaded and dispatched on highway:

• *Trip Manifest #*: ${trip.tripNumber}
• *Assigned Truck*: ${trip.vehicleNumber} (${trip.vehicleType || "Commercial Truck"})
• *Route*: ${origin} ➔ ${trip.destinationCity}
• *Pilot Driver*: ${driverName} (Ph: ${driverPhone})
• *Total Consignments*: ${trip.lrIds?.length || 0} LRs (${trip.totalWeightKg || 0} KG)

📍 *Live Highway Transit Radar*:
${trackingLink}

Have a safe delivery!`;
};

export const generateInvoiceWhatsAppMessage = ({
  invoice,
  companyName = "Transporter Logistics",
}) => {
  const balance = invoice.balanceAmount ?? invoice.totalAmount ?? 0;
  const invDate = new Date(invoice.invoiceDate || Date.now()).toLocaleDateString("en-IN");
  const partyName = invoice.partyId?.name || invoice.partyName || "Customer";

  return `🧾 *${companyName.toUpperCase()}*
💼 *Freight Tax Invoice Reminder*

Dear ${partyName},

Please find the freight invoice details for your account:
• *Invoice #*: ${invoice.invoiceNumber}
• *Invoice Date*: ${invDate}
• *Total Amount*: ₹${Number(invoice.totalAmount || 0).toLocaleString("en-IN")}
• *Balance Due*: ₹${Number(balance).toLocaleString("en-IN")}

Kindly arrange the payment settlement at your earliest convenience.

Thank you for your business!`;
};

export const generatePodWhatsAppMessage = ({
  lr,
  companyName = "Transporter Logistics",
  baseUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
}) => {
  const trackingLink = `${baseUrl}/track?lr=${encodeURIComponent(lr.lrNumber || "")}`;
  const receiverName = lr.pod?.receivedBy || lr.consignee?.name || "Consignee";
  const deliveredDate = lr.pod?.deliveredAt
    ? new Date(lr.pod.deliveredAt).toLocaleDateString("en-IN")
    : new Date().toLocaleDateString("en-IN");
  const condition = lr.pod?.condition || "Good Condition (Seal Intact)";

  return `✅ *${companyName.toUpperCase()}*
📦 *OFFICIAL DELIVERY CONFIRMATION & DIGITAL POD*

Dear Customer, your goods consignment has been successfully delivered:

• *LR / Bilty #*: ${lr.lrNumber}
• *Delivered On*: ${deliveredDate}
• *Destination*: ${lr.destinationCity}
• *Handed Over To*: ${receiverName}
• *Cargo Condition*: ${condition}
• *Status*: DELIVERED (Digital POD Recorded)

📄 *View Live Digital Delivery Receipt & Signature*:
${trackingLink}

Thank you for choosing ${companyName}! For any inquiries, please contact our support desk.`;
};

export const generateTripPodWhatsAppMessage = ({
  trip,
  companyName = "Transporter Logistics",
  baseUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
}) => {
  const trackingLink = `${baseUrl}/track?q=${encodeURIComponent(trip.vehicleNumber || "")}`;
  const origin = trip.originBranchId?.name || "Origin Hub";
  const deliveredAt = trip.deliveryAcknowledgment?.deliveredAt
    ? new Date(trip.deliveryAcknowledgment.deliveredAt).toLocaleString("en-IN")
    : new Date().toLocaleString("en-IN");
  const receivedBy = trip.deliveryAcknowledgment?.receivedBy || "Consignee Hub / Receiving Officer";
  const condition = trip.deliveryAcknowledgment?.condition || "Good Condition";
  const receiverPhone = trip.deliveryAcknowledgment?.receiverPhone || "";
  const podUrl = trip.deliveryAcknowledgment?.podUrl || "";

  return `✅ *${companyName.toUpperCase()}*
📦 *TRUCK ARRIVAL & OFFICIAL DELIVERY POD*

Highway Trip has successfully arrived and cargo delivered:

• *Trip Manifest #*: ${trip.tripNumber}
• *Vehicle #*: ${trip.vehicleNumber}
• *Route*: ${origin} ➔ ${trip.destinationCity}
• *Delivered At*: ${deliveredAt}
• *Received By*: ${receivedBy}
• *Cargo Condition*: ${condition}
• *Consignments*: ${trip.lrIds?.length || 0} LRs (${trip.totalWeightKg || 0} KG)

🔍 *Live Transit Timeline & e-POD Document*:
${trackingLink}
${podUrl ? `\n📎 *POD Document / Photo*: ${podUrl}` : ""}

Thank you for trusting ${companyName}!`;
};

export const openWhatsApp = ({ phone, message }) => {
  const cleanPhone = cleanPhoneForWhatsApp(phone);
  const encodedText = encodeURIComponent(message);
  const url = cleanPhone
    ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`
    : `https://api.whatsapp.com/send?text=${encodedText}`;

  if (typeof window !== "undefined") {
    window.open(url, "_blank", "noopener,noreferrer");
  }
};

