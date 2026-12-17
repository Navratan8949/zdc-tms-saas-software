const Company = require("../models/Company");
const Branch = require("../models/Branch");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const NumberingSeries = require("../models/NumberingSeries");
const Plan = require("../models/Plan");
const Announcement = require("../models/Announcement");
const mongoose = require("mongoose");
const { logAudit } = require("../utils/auditLogger");
const { generateToken } = require("../utils/token");
const {
  ALL_TMS_MODULES,
  DEFAULT_PLAN_MODULES,
  syncDurationPlans,
} = require("../constants/tmsModules");

// @desc    Get Platform Super Admin Dashboard Stats & Health
// @route   GET /api/v1/super-admin/stats
// @access  Private (SUPER_ADMIN only)
exports.getPlatformStats = async (req, res, next) => {
  try {
    const [
      totalTenants,
      activeTenants,
      suspendedTenants,
      trialTenants,
      totalBranches,
      totalUsers,
      planBreakdown,
      recentAuditLogs,
      recentTenants,
    ] = await Promise.all([
      Company.countDocuments(),
      Company.countDocuments({ status: "ACTIVE" }),
      Company.countDocuments({ status: "SUSPENDED" }),
      Company.countDocuments({ status: "TRIAL" }),
      Branch.countDocuments(),
      User.countDocuments({ role: { $ne: "SUPER_ADMIN" } }),
      Company.aggregate([
        { $group: { _id: "$plan", count: { $sum: 1 } } },
      ]),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("companyId", "name"),
      Company.find().sort({ createdAt: -1 }).limit(5),
    ]);

    res.status(200).json({
      success: true,
      data: {
        tenants: {
          total: totalTenants,
          active: activeTenants,
          suspended: suspendedTenants,
          trial: trialTenants,
        },
        platform: {
          totalBranches,
          totalUsers,
          dbStatus: "CONNECTED",
          uptime: process.uptime(),
        },
        plans: planBreakdown.reduce((acc, curr) => {
          acc[curr._id] = curr.count;
          return acc;
        }, {}),
        recentActivity: recentAuditLogs,
        recentTenants,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Global Audit Logs
// @route   GET /api/v1/super-admin/audit-logs
// @access  Private (SUPER_ADMIN only)
exports.getGlobalAuditLogs = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, module, action } = req.query;
    const query = {};

    if (module) query.module = module;
    if (action) query.action = action;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await AuditLog.countDocuments(query);
    const logs = await AuditLog.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate("companyId", "name");

    res.status(200).json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      logs,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Standard SaaS Subscription Plans Definition (Dynamic from DB)
// @route   GET /api/v1/super-admin/plans
// @access  Private

exports.getPlatformPlans = async (req, res, next) => {
  try {
    const plans = await syncDurationPlans(Plan);

    res.status(200).json({
      success: true,
      count: plans.length,
      plans,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create New Custom SaaS Plan
// @route   POST /api/v1/super-admin/plans
// @access  Private (SUPER_ADMIN)
exports.createPlatformPlan = async (req, res, next) => {
  try {
    const {
      planId,
      name,
      description,
      pricePerMonth,
      billingCycle,
      limits,
      features,
      enabledModules,
      enabledRoles,
      isPopular,
      isActive,
    } = req.body;

    if (!planId || !name || pricePerMonth === undefined) {
      return res.status(400).json({
        success: false,
        message: "Plan ID, Name, and Price are required.",
      });
    }

    const existing = await Plan.findOne({ planId: planId.toUpperCase().trim() });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Plan with ID '${planId}' already exists.`,
      });
    }

    const plan = await Plan.create({
      planId: planId.toUpperCase().trim(),
      name,
      description: description || "",
      pricePerMonth: Number(pricePerMonth),
      billingCycle: billingCycle || "MONTHLY",
      limits: limits || { maxBranches: 2, maxUsers: 10, maxVehicles: 15 },
      features: features || [],
      enabledModules: Array.isArray(enabledModules) ? enabledModules : DEFAULT_PLAN_MODULES.BASIC,
      ...(Array.isArray(enabledRoles) ? { enabledRoles } : {}),
      isPopular: !!isPopular,
      isActive: isActive !== false,
    });

    await logAudit({
      user: req.user,
      action: "CREATE_PLAN",
      module: "SUPERADMIN",
      details: { planId: plan.planId, name: plan.name, price: plan.pricePerMonth },
      req,
    });

    res.status(201).json({
      success: true,
      message: `Plan '${plan.name}' created successfully.`,
      plan,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Existing SaaS Plan
// @route   PUT /api/v1/super-admin/plans/:id
// @access  Private (SUPER_ADMIN)
exports.updatePlatformPlan = async (req, res, next) => {
  try {
    const {
      name,
      description,
      pricePerMonth,
      billingCycle,
      limits,
      features,
      enabledModules,
      enabledRoles,
      isPopular,
      isActive,
    } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (pricePerMonth !== undefined) updates.pricePerMonth = Number(pricePerMonth);
    if (billingCycle !== undefined) updates.billingCycle = billingCycle;
    if (limits !== undefined) updates.limits = limits;
    if (features !== undefined) updates.features = features;
    if (Array.isArray(enabledModules)) updates.enabledModules = enabledModules;
    if (Array.isArray(enabledRoles)) updates.enabledRoles = enabledRoles;
    if (isPopular !== undefined) updates.isPopular = isPopular;
    if (isActive !== undefined) updates.isActive = isActive;

    const plan = await Plan.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!plan) {
      return res.status(404).json({ success: false, message: "Plan not found." });
    }

    await logAudit({
      user: req.user,
      action: "UPDATE_PLAN",
      module: "SUPERADMIN",
      details: { planId: plan.planId, updates },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Plan '${plan.name}' updated successfully.`,
      plan,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete/Deactivate SaaS Plan
// @route   DELETE /api/v1/super-admin/plans/:id
// @access  Private (SUPER_ADMIN)
exports.deletePlatformPlan = async (req, res, next) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ success: false, message: "Plan not found." });
    }

    // Default core plans can't be deleted, only deactivated
    const corePlans = ["TRIAL", "3_MONTHS", "6_MONTHS", "12_MONTHS"];
    if (corePlans.includes(plan.planId)) {
      plan.isActive = !plan.isActive;
      await plan.save();

      return res.status(200).json({
        success: true,
        message: `Core plan '${plan.name}' status changed to ${plan.isActive ? "Active" : "Inactive"}.`,
        plan,
      });
    }

    await Plan.findByIdAndDelete(req.params.id);

    await logAudit({
      user: req.user,
      action: "DELETE_PLAN",
      module: "SUPERADMIN",
      details: { planId: plan.planId, name: plan.name },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Plan '${plan.name}' deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get All Platform Branches across all tenants
// @route   GET /api/v1/super-admin/branches
// @access  Private (SUPER_ADMIN)
exports.getAllPlatformBranches = async (req, res, next) => {
  try {
    const { search } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { branchCode: { $regex: search, $options: "i" } },
        { city: { $regex: search, $options: "i" } },
      ];
    }

    const branches = await Branch.find(query)
      .populate("companyId", "name email plan status")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: branches.length,
      branches,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get All Platform Users across all tenants
// @route   GET /api/v1/super-admin/users
// @access  Private (SUPER_ADMIN)
exports.getAllPlatformUsers = async (req, res, next) => {
  try {
    const { search, role } = req.query;
    const query = {};
    if (role) query.role = role;
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }

    const users = await User.find(query)
      .populate("companyId", "name plan status")
      .populate("branchIds", "name branchCode")
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Subscriptions & Financial Overview
// @route   GET /api/v1/super-admin/subscriptions
// @access  Private (SUPER_ADMIN)
exports.getPlatformSubscriptions = async (req, res, next) => {
  try {
    const companies = await Company.find().sort({ createdAt: -1 });

    const subscriptions = await Promise.all(
      companies.map(async (company) => {
        const branchCount = await Branch.countDocuments({ companyId: company._id });
        const userCount = await User.countDocuments({ companyId: company._id });
        
        let mrr = 0;
        if (company.plan === "3_MONTHS") mrr = 3000;
        else if (company.plan === "6_MONTHS") mrr = 2667;
        else if (company.plan === "12_MONTHS") mrr = 2417;
        else if (company.plan === "BASIC") mrr = 2999;
        else if (company.plan === "PROFESSIONAL") mrr = 6999;
        else if (company.plan === "ENTERPRISE") mrr = 14999;

        return {
          _id: company._id,
          name: company.name,
          email: company.email,
          phone: company.phone,
          plan: company.plan,
          status: company.status,
          mrr,
          branchUsage: {
            current: branchCount,
            max: company.limits?.maxBranches || 2,
          },
          userUsage: {
            current: userCount,
            max: company.limits?.maxUsers || 10,
          },
          createdAt: company.createdAt,
        };
      })
    );

    const totalMRR = subscriptions.reduce((sum, s) => sum + s.mrr, 0);

    res.status(200).json({
      success: true,
      totalMRR,
      count: subscriptions.length,
      subscriptions,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get System Health & Database Metrics
// @route   GET /api/v1/super-admin/system
// @access  Private (SUPER_ADMIN)
exports.getSystemHealth = async (req, res, next) => {
  try {
    const [companyCount, branchCount, userCount, seriesCount, auditCount] =
      await Promise.all([
        Company.countDocuments(),
        Branch.countDocuments(),
        User.countDocuments(),
        NumberingSeries.countDocuments(),
        AuditLog.countDocuments(),
      ]);

    const memoryUsage = process.memoryUsage();

    res.status(200).json({
      success: true,
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        uptimeSeconds: Math.floor(process.uptime()),
        memory: {
          heapUsedMB: Math.round(memoryUsage.heapUsed / 1024 / 1024),
          heapTotalMB: Math.round(memoryUsage.heapTotal / 1024 / 1024),
          rssMB: Math.round(memoryUsage.rss / 1024 / 1024),
        },
        database: {
          status: mongoose.connection.readyState === 1 ? "CONNECTED" : "DISCONNECTED",
          host: mongoose.connection.host || "Atlas Cluster",
          name: mongoose.connection.name,
          collections: {
            companies: companyCount,
            branches: branchCount,
            users: userCount,
            numberingSeries: seriesCount,
            auditLogs: auditCount,
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    1-Click Tenant Impersonation (Support Login as Tenant Admin)
// @route   POST /api/v1/super-admin/impersonate/:companyId
// @access  Private (SUPER_ADMIN only)
exports.impersonateTenant = async (req, res, next) => {
  try {
    const { companyId } = req.params;
    const targetUser =
      (await User.findOne({ companyId, role: "COMPANY_ADMIN", isActive: true })
        .populate("companyId", "name status plan enabledModules enabledRoles limits")
        .populate("branchIds", "name branchCode isHeadOffice isActive")) ||
      (await User.findOne({ companyId, isActive: true })
        .populate("companyId", "name status plan enabledModules enabledRoles limits")
        .populate("branchIds", "name branchCode isHeadOffice isActive"));

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "No active user found for this tenant company.",
      });
    }

    const token = generateToken(targetUser._id);

    await logAudit({
      user: req.user,
      action: "IMPERSONATE_TENANT",
      module: "SUPERADMIN",
      details: {
        companyId,
        targetUserEmail: targetUser.email,
        targetRole: targetUser.role,
      },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Switched into ${targetUser.companyId?.name || "Tenant"} workspace`,
      token,
      user: targetUser,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Active Platform Announcement (Super Admin)
// @route   GET /api/v1/super-admin/announcements
// @access  Private (SUPER_ADMIN)
exports.getPlatformAnnouncements = async (req, res, next) => {
  try {
    const announcements = await Announcement.find().sort({ createdAt: -1 }).limit(5).lean();
    res.status(200).json({ success: true, announcements });
  } catch (error) {
    next(error);
  }
};

// @desc    Publish Global Platform Announcement Banner
// @route   POST /api/v1/super-admin/announcements
// @access  Private (SUPER_ADMIN)
exports.publishAnnouncement = async (req, res, next) => {
  try {
    const { title, message, severity = "INFO" } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: "Title and message are required." });
    }

    // Deactivate previous active banners so only one clean banner shows
    await Announcement.updateMany({ isActive: true }, { isActive: false });

    const announcement = await Announcement.create({
      title: title.trim(),
      message: message.trim(),
      severity,
      isActive: true,
      createdBy: req.user._id,
    });

    await logAudit({
      user: req.user,
      action: "PUBLISH_ANNOUNCEMENT",
      module: "SUPERADMIN",
      details: { title: announcement.title, severity },
      req,
    });

    res.status(201).json({
      success: true,
      message: "Global announcement published to all tenants!",
      announcement,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Clear / Deactivate Active Announcements
// @route   DELETE /api/v1/super-admin/announcements
// @access  Private (SUPER_ADMIN)
exports.clearAnnouncements = async (req, res, next) => {
  try {
    await Announcement.updateMany({ isActive: true }, { isActive: false });
    res.status(200).json({ success: true, message: "Active announcement cleared." });
  } catch (error) {
    next(error);
  }
};
