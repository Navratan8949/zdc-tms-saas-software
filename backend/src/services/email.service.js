const nodemailer = require("nodemailer");

let cachedTransporter = null;

function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (cachedTransporter) return cachedTransporter;

  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE === "true" || port === 465;

  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return cachedTransporter;
}

async function sendEmail({ to, subject, html, text }) {
  if (!to) return { sent: false, reason: "MISSING_RECIPIENT" };
  const transporter = getTransporter();
  if (!transporter) {
    if (process.env.NODE_ENV !== "test") {
      console.log(`[EMAIL_SKIPPED_NO_SMTP] To: ${to} | Subject: ${subject}`);
    }
    return { sent: false, reason: "SMTP_NOT_CONFIGURED" };
  }

  const from =
    process.env.SMTP_FROM || `"TMS SaaS Cloud" <${process.env.SMTP_USER}>`;

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      html,
      text,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[EMAIL_SEND_ERROR] To: ${to} | ${err.message}`);
    return { sent: false, reason: err.message };
  }
}

function wrapBrandedTemplate(title, bodyHtml) {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; padding:24px;">
      <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; overflow:hidden;">
        <div style="background:#0f172a; padding:20px 24px; color:#ffffff;">
          <div style="font-size:11px; letter-spacing:1.5px; text-transform:uppercase; color:#60a5fa; font-weight:700;">TMS SaaS Transport Cloud</div>
          <h2 style="margin:6px 0 0; font-size:18px; font-weight:800;">${title}</h2>
        </div>
        <div style="padding:24px; color:#1e293b; font-size:14px; line-height:1.6;">
          ${bodyHtml}
        </div>
        <div style="padding:14px 24px; background:#f1f5f9; color:#64748b; font-size:11px;">
          Automated email from TMS SaaS Transport Cloud. Do not share credentials or reset tokens with anyone.
        </div>
      </div>
    </div>
  `;
}

async function sendPasswordResetEmail({ to, name, resetToken, resetUrl }) {
  const html = wrapBrandedTemplate(
    "Password Reset Request",
    `
      <p>Hello <strong>${name || "User"}</strong>,</p>
      <p>We received a request to reset your TMS SaaS account password. Click the button below within <strong>15 minutes</strong>:</p>
      <p style="margin:20px 0;">
        <a href="${resetUrl}" style="display:inline-block; background:#2563eb; color:#ffffff; text-decoration:none; padding:12px 22px; border-radius:10px; font-weight:700;">Reset Password</a>
      </p>
      <p style="font-size:12px; color:#475569;">Or paste this reset token manually: <code style="background:#f1f5f9; padding:3px 6px; border-radius:4px;">${resetToken}</code></p>
    `
  );

  return sendEmail({
    to,
    subject: "Reset your TMS SaaS password (valid 15 mins)",
    html,
    text: `Hello ${name || "User"}, use this token within 15 minutes to reset your password: ${resetToken} or open ${resetUrl}`,
  });
}

async function sendWelcomeTenantEmail({ to, ownerName, companyName, planId, loginUrl }) {
  const html = wrapBrandedTemplate(
    `Welcome to TMS SaaS, ${companyName}!`,
    `
      <p>Hi <strong>${ownerName || "Partner"}</strong>,</p>
      <p>Your transport cloud workspace for <strong>${companyName}</strong> is now live on the <strong>${planId}</strong> plan.</p>
      <ul>
        <li>Head Office branch &amp; LR numbering series provisioned</li>
        <li>GST, PAN, Driver DL &amp; VAHAN RC verification ready</li>
        <li>Multi-branch bookings, billing, trips &amp; fleet dashboards active</li>
      </ul>
      <p style="margin:20px 0;">
        <a href="${loginUrl}" style="display:inline-block; background:#2563eb; color:#ffffff; text-decoration:none; padding:12px 22px; border-radius:10px; font-weight:700;">Open Transport Workspace</a>
      </p>
    `
  );

  return sendEmail({
    to,
    subject: `Welcome to TMS SaaS — ${companyName} workspace is ready`,
    html,
    text: `Welcome ${ownerName}! Your ${companyName} workspace (${planId}) is live. Sign in at ${loginUrl}`,
  });
}

async function sendSaasInvoiceEmail({ to, companyName, invoice }) {
  if (!invoice) return { sent: false, reason: "MISSING_INVOICE" };
  const html = wrapBrandedTemplate(
    `Payment Receipt & GST Invoice ${invoice.invoiceNumber}`,
    `
      <p>Hi <strong>${companyName || "Partner"}</strong>,</p>
      <p>Thank you for your SaaS subscription payment. Your <strong>${invoice.planName} (${invoice.planId})</strong> plan is now active.</p>
      <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:13px;">
        <tr><td style="padding:6px 0; color:#64748b;">Invoice Number</td><td style="padding:6px 0; font-weight:700; text-align:right;">${invoice.invoiceNumber}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Base Subscription</td><td style="padding:6px 0; text-align:right;">₹${Number(invoice.baseAmount || 0).toLocaleString("en-IN")}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">GST (18%)</td><td style="padding:6px 0; text-align:right;">₹${Number(invoice.gstAmount || 0).toLocaleString("en-IN")}</td></tr>
        <tr style="border-top:1px solid #e2e8f0;"><td style="padding:8px 0; font-weight:800;">Total Paid</td><td style="padding:8px 0; font-weight:800; text-align:right;">₹${Number(invoice.totalAmount || 0).toLocaleString("en-IN")}</td></tr>
      </table>
      <p style="font-size:12px; color:#475569;">Payment ID: <code>${invoice.razorpayPaymentId || "-"}</code> • You can download the full GST Tax Invoice PDF anytime from <strong>Plan &amp; Quotas</strong>.</p>
    `
  );

  return sendEmail({
    to,
    subject: `TMS SaaS GST Invoice ${invoice.invoiceNumber} — Payment Confirmed`,
    html,
    text: `Payment confirmed for ${companyName}. Invoice ${invoice.invoiceNumber}, Total Paid: INR ${invoice.totalAmount}.`,
  });
}

async function sendLoanEmiAlertEmail({
  to,
  companyName,
  vehicleNumber,
  bankName,
  loanNumber,
  installmentNumber,
  totalInstallments,
  emiAmount,
  dueDate,
  daysLeft,
}) {
  const isOverdue = daysLeft < 0;
  const statusLabel = isOverdue
    ? `OVERDUE by ${Math.abs(daysLeft)} day(s)`
    : daysLeft === 0
    ? "DUE TODAY"
    : `Due in ${daysLeft} day(s)`;
  const formattedDue = new Date(dueDate).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const formattedEmi = Number(emiAmount || 0).toLocaleString("en-IN");

  const html = wrapBrandedTemplate(
    `Vehicle Loan EMI ${isOverdue ? "Overdue" : "Reminder"} — ${vehicleNumber}`,
    `
      <p>Hi <strong>${companyName || "Transport Team"}</strong>,</p>
      <p>This is an automated EMI ${isOverdue ? "overdue alert" : "reminder"} for your commercial vehicle loan:</p>
      <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:13px;">
        <tr><td style="padding:6px 0; color:#64748b;">Vehicle Number</td><td style="padding:6px 0; font-weight:700; text-align:right;">${vehicleNumber}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Bank / Financier</td><td style="padding:6px 0; font-weight:700; text-align:right;">${bankName}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Loan Account #</td><td style="padding:6px 0; font-family:monospace; text-align:right;">${loanNumber || "-"}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Installment</td><td style="padding:6px 0; text-align:right;">#${installmentNumber} of ${totalInstallments}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Due Date</td><td style="padding:6px 0; font-weight:700; text-align:right;">${formattedDue} (${statusLabel})</td></tr>
        <tr style="border-top:1px solid #e2e8f0;"><td style="padding:8px 0; font-weight:800;">EMI Amount</td><td style="padding:8px 0; font-weight:800; color:${isOverdue ? "#dc2626" : "#d97706"}; text-align:right;">₹${formattedEmi}</td></tr>
      </table>
      <p style="font-size:12px; color:#475569;">Please ensure sufficient balance in the linked bank account or mark the installment as paid in <strong>Expenses &amp; Petty Cash → Loans &amp; EMIs</strong>.</p>
    `
  );

  return sendEmail({
    to,
    subject: `[${isOverdue ? "OVERDUE" : "EMI DUE"}] ${vehicleNumber} — ₹${formattedEmi} EMI (${statusLabel})`,
    html,
    text: `Vehicle ${vehicleNumber} (${bankName}) EMI #${installmentNumber}/${totalInstallments} of INR ${formattedEmi} is ${statusLabel} (Due: ${formattedDue}).`,
  });
}

module.exports = {
  isSmtpConfigured,
  sendEmail,
  sendPasswordResetEmail,
  sendWelcomeTenantEmail,
  sendSaasInvoiceEmail,
  sendLoanEmiAlertEmail,
};

