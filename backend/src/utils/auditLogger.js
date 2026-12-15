const AuditLog = require("../models/AuditLog");

/**
 * Safely writes an audit record in the background without blocking or failing the main transaction.
 */
const logAudit = async ({
  companyId = null,
  branchId = null,
  user,
  action,
  module,
  details = {},
  req = null,
}) => {
  try {
    const ipAddress =
      req?.headers["x-forwarded-for"] || req?.socket?.remoteAddress || "";
    const userAgent = req?.headers["user-agent"] || "";

    await AuditLog.create({
      companyId: companyId || user?.companyId || null,
      branchId: branchId || null,
      userId: user?._id || user?.id,
      userName: user?.fullName || "",
      userRole: user?.role || "",
      action,
      module,
      details,
      ipAddress,
      userAgent,
    });
  } catch (err) {
    console.error("Audit log write error:", err.message);
  }
};

module.exports = { logAudit };

