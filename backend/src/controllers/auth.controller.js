const crypto = require("crypto");
const User = require("../models/User");
const Company = require("../models/Company");
const Branch = require("../models/Branch");
const Plan = require("../models/Plan");
const NumberingSeries = require("../models/NumberingSeries");
const { sendTokenResponse } = require("../utils/token");
const { logAudit } = require("../utils/auditLogger");
const { deleteUploadedFileIfChanged } = require("../utils/fileCleanup");
const { ALL_TMS_MODULES, DEFAULT_PLAN_MODULES } = require("../constants/tmsModules");
const { validateGstinChecksum } = require("../utils/gstValidator");
const {
  sendPasswordResetEmail,
  sendWelcomeTenantEmail,
} = require("../services/email.service");

// @desc    Setup the first Platform Super Admin
// @route   POST /api/v1/auth/setup-super-admin
// @access  Public (only when no super admin exists)
exports.setupSuperAdmin = async (req, res, next) => {
  try {
    const existingSuperAdmin = await User.findOne({ role: "SUPER_ADMIN" });
    if (existingSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: "Platform Super Admin already exists. Please use standard login.",
      });
    }

    const { fullName, email, password, phone } = req.body;
    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, and password are required.",
      });
    }

    const user = await User.create({
      fullName,
      email,
      password,
      phone,
      role: "SUPER_ADMIN",
      companyId: null,
      branchIds: [],
    });

    await logAudit({
      user,
      action: "SETUP_SUPER_ADMIN",
      module: "AUTH",
      details: { email: user.email },
      req,
    });

    sendTokenResponse(user, 201, res, "Platform Super Admin created successfully.");
  } catch (error) {
    next(error);
  }
};

// @desc    Universal Login (Super Admin, Company Admin, Branch Staff, Drivers)
// @route   POST /api/v1/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password.",
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select("+password")
      .populate("companyId", "name status plan enabledModules enabledRoles limits trialEndsAt subscriptionEndsAt")
      .populate("branchIds", "name branchCode isHeadOffice isActive");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is deactivated. Please contact your company administrator.",
      });
    }

    if (user.companyId && user.companyId.status === "SUSPENDED") {
      return res.status(403).json({
        success: false,
        message: "Your company subscription is suspended. Please contact platform support.",
      });
    }

    const { ALL_STAFF_ROLES } = require("../constants/tmsModules");
    if (
      user.companyId &&
      ALL_STAFF_ROLES.includes(user.role) &&
      Array.isArray(user.companyId.enabledRoles) &&
      !user.companyId.enabledRoles.includes(user.role)
    ) {
      return res.status(403).json({
        success: false,
        message: `Role '${user.role}' is disabled for your company. Contact your Company Admin or Super Admin.`,
        code: "ROLE_DISABLED",
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    await logAudit({
      user,
      action: "LOGIN",
      module: "AUTH",
      details: { role: user.role, email: user.email },
      req,
    });

    sendTokenResponse(user, 200, res, "Logged in successfully.");
  } catch (error) {
    next(error);
  }
};

// @desc    Get Current Logged-in User Profile
// @route   GET /api/v1/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate("companyId")
      .populate("branchIds");

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Current User Profile (fullName, phone, avatar)
// @route   PUT /api/v1/auth/me
// @access  Private
exports.updateMe = async (req, res, next) => {
  try {
    const { fullName, phone, avatar } = req.body;
    const oldAvatarUrl = req.user?.avatar?.url;
    const updates = {};
    if (fullName) updates.fullName = fullName;
    if (phone !== undefined) updates.phone = phone;
    if (avatar !== undefined) updates.avatar = avatar;

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      returnDocument: "after",
      runValidators: true,
    })
      .populate("companyId")
      .populate("branchIds");

    if (avatar !== undefined) {
      deleteUploadedFileIfChanged(oldAvatarUrl, avatar?.url);
    }

    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Password
// @route   PUT /api/v1/auth/password
// @access  Private
exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Please provide both current and new password.",
      });
    }

    const user = await User.findById(req.user._id).select("+password");

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password does not match.",
      });
    }

    user.password = newPassword;
    await user.save();

    await logAudit({
      user,
      action: "UPDATE_PASSWORD",
      module: "AUTH",
      req,
    });

    sendTokenResponse(user, 200, res, "Password updated successfully.");
  } catch (error) {
    next(error);
  }
};

// @desc    Logout User / Clear Cookie
// @route   GET /api/v1/auth/logout
// @access  Private
exports.logout = async (req, res, next) => {
  try {
    await logAudit({
      user: req.user,
      action: "LOGOUT",
      module: "AUTH",
      req,
    });

    res.cookie("token", "none", {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
    });

    res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Self-Serve Transporter SaaS Sign Up (14-Day Free Trial / Plan)
// @route   POST /api/v1/auth/register-tenant
// @access  Public
exports.registerTenant = async (req, res, next) => {
  try {
    const {
      companyName,
      gstin,
      phone,
      city,
      branchCode = "HO",
      fullName,
      email,
      password,
      planId = "TRIAL",
    } = req.body;

    if (!companyName || !gstin || !phone || !fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Company name, GSTIN, phone, owner name, email, and password are required.",
      });
    }

    const gstCheck = validateGstinChecksum(gstin);
    if (!gstCheck.valid) {
      return res.status(400).json({
        success: false,
        message: gstCheck.error,
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "An account with this email already exists. Please sign in.",
      });
    }

    const requestedPlanId = String(planId || "TRIAL").toUpperCase().trim();
    const planDoc = await Plan.findOne({ planId: requestedPlanId, isActive: true });

    const defaultLimits = { maxBranches: 20, maxUsers: 100, maxVehicles: 200 };

    const defaultTrialModules = ALL_TMS_MODULES;

    const company = await Company.create({
      name: companyName.trim(),
      legalName: companyName.trim(),
      gstin: gstCheck.gstin,
      pan: gstCheck.pan,
      email: cleanEmail,
      phone: phone.trim(),
      address: { city: (city || "").trim() },
      plan: requestedPlanId,
      status: requestedPlanId === "TRIAL" ? "TRIAL" : "ACTIVE",
      trialEndsAt:
        requestedPlanId === "TRIAL"
          ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
          : null,
      limits: planDoc?.limits || defaultLimits,
      enabledModules:
        requestedPlanId === "TRIAL"
          ? defaultTrialModules
          : Array.isArray(planDoc?.enabledModules) && planDoc.enabledModules.length > 0
          ? planDoc.enabledModules
          : DEFAULT_PLAN_MODULES[requestedPlanId] || defaultTrialModules,
    });

    const cleanCode = (branchCode || "HO").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5) || "HO";
    const branch = await Branch.create({
      companyId: company._id,
      name: city ? `${city.trim()} Head Office` : "Head Office",
      branchCode: cleanCode,
      isHeadOffice: true,
      phone: phone.trim(),
      email: cleanEmail,
      address: { city: (city || "").trim() },
      gstin: (gstin || "").trim().toUpperCase(),
    });

    const owner = await User.create({
      companyId: company._id,
      branchIds: [branch._id],
      fullName: fullName.trim(),
      email: cleanEmail,
      password,
      phone: phone.trim(),
      role: "COMPANY_ADMIN",
      isActive: true,
    });

    const defaultDocTypes = [
      { docType: "BOOKING", prefix: `${cleanCode}/BK`, suffix: "26-27" },
      { docType: "LR", prefix: `${cleanCode}/LR`, suffix: "26-27" },
      { docType: "TRIP", prefix: `${cleanCode}/TRIP`, suffix: "26-27" },
      { docType: "INVOICE", prefix: `${cleanCode}/INV`, suffix: "26-27" },
      { docType: "RECEIPT", prefix: `${cleanCode}/REC`, suffix: "26-27" },
    ];
    await NumberingSeries.insertMany(
      defaultDocTypes.map((dt) => ({
        companyId: company._id,
        branchId: branch._id,
        ...dt,
        currentNumber: 0,
        paddingLength: 4,
      }))
    );

    const populatedOwner = await User.findById(owner._id)
      .populate("companyId", "name status plan enabledModules enabledRoles limits trialEndsAt subscriptionEndsAt")
      .populate("branchIds", "name branchCode isHeadOffice isActive");

    await logAudit({
      user: populatedOwner,
      action: "SELF_SERVE_REGISTER_TENANT",
      module: "AUTH",
      details: { companyId: company._id, plan: company.plan },
      req,
    });

    const clientOrigin = process.env.CLIENT_URL || "http://localhost:3000";
    sendWelcomeTenantEmail({
      to: cleanEmail,
      ownerName: fullName.trim(),
      companyName: company.name,
      planId: company.plan,
      loginUrl: `${clientOrigin}/login`,
    }).catch(() => {});

    sendTokenResponse(
      populatedOwner,
      201,
      res,
      "Workspace created! Welcome to your 14-day TMS SaaS trial."
    );
  } catch (error) {
    next(error);
  }
};

// @desc    Request Password Reset Token
// @route   POST /api/v1/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res, next) => {
  try {
    const email = (req.body.email || "").toLowerCase().trim();
    if (!email) {
      return res.status(400).json({ success: false, message: "Email is required." });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json({
        success: true,
        message: "If an account exists for that email, reset instructions have been generated.",
      });
    }

    const rawToken = crypto.randomBytes(16).toString("hex");
    user.resetPasswordToken = crypto.createHash("sha256").update(rawToken).digest("hex");
    user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    await logAudit({
      user,
      action: "FORGOT_PASSWORD_REQUEST",
      module: "AUTH",
      details: { email },
      req,
    });

    const clientOrigin = process.env.CLIENT_URL || "http://localhost:3000";
    const mailRes = await sendPasswordResetEmail({
      to: email,
      name: user.fullName,
      resetToken: rawToken,
      resetUrl: `${clientOrigin}/forgot-password?token=${rawToken}`,
    });

    const payload = {
      success: true,
      emailSent: mailRes.sent,
      message: mailRes.sent
        ? "Password reset email sent! Check your inbox (valid for 15 minutes)."
        : "Password reset token generated (valid for 15 minutes).",
    };
    if (process.env.NODE_ENV !== "production") {
      payload.devResetToken = rawToken;
    }
    res.status(200).json(payload);
  } catch (error) {
    next(error);
  }
};

// @desc    Reset Password using Token
// @route   POST /api/v1/auth/reset-password
// @access  Public
exports.resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Valid reset token and new password (min 6 chars) are required.",
      });
    }

    const hashedToken = crypto.createHash("sha256").update(String(token).trim()).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    })
      .select("+resetPasswordToken +resetPasswordExpire")
      .populate("companyId", "name status plan enabledModules enabledRoles limits trialEndsAt subscriptionEndsAt")
      .populate("branchIds", "name branchCode isHeadOffice isActive");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Reset token is invalid or has expired.",
      });
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    await logAudit({
      user,
      action: "RESET_PASSWORD_SUCCESS",
      module: "AUTH",
      details: { email: user.email },
      req,
    });

    sendTokenResponse(user, 200, res, "Password reset successful! Signing you in...");
  } catch (error) {
    next(error);
  }
};

