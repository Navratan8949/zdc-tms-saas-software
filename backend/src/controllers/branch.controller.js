const Branch = require("../models/Branch");
const Company = require("../models/Company");
const NumberingSeries = require("../models/NumberingSeries");
const { logAudit } = require("../utils/auditLogger");

// @desc    Create a new Branch for company (with quota enforcement & auto-numbering init)
// @route   POST /api/v1/branches
// @access  Private (COMPANY_ADMIN or Super Admin)
exports.createBranch = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.body.companyId;
    const { name, branchCode, phone, email, address, gstin, isHeadOffice } =
      req.body;

    if (!name || !branchCode || !phone) {
      return res.status(400).json({
        success: false,
        message: "Branch name, code (e.g. MUM), and phone are required.",
      });
    }

    // 1. Check Plan Quota for Max Branches
    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found." });
    }

    const currentBranchCount = await Branch.countDocuments({ companyId });
    if (
      company.limits?.maxBranches &&
      currentBranchCount >= company.limits.maxBranches
    ) {
      return res.status(400).json({
        success: false,
        message: `Plan limit reached: You can create a maximum of ${company.limits.maxBranches} branches on your ${company.plan} plan. Please upgrade your subscription.`,
      });
    }

    // 2. Check duplicate branchCode in same company
    const existingBranch = await Branch.findOne({
      companyId,
      branchCode: branchCode.toUpperCase().trim(),
    });

    if (existingBranch) {
      return res.status(400).json({
        success: false,
        message: `Branch code '${branchCode}' already exists in your company.`,
      });
    }

    // 3. Create Branch
    const branch = await Branch.create({
      companyId,
      name,
      branchCode: branchCode.toUpperCase().trim(),
      phone,
      email,
      address: address || {},
      gstin: gstin || "",
      isHeadOffice: isHeadOffice || false,
    });

    // 4. Initialize numbering series for this new branch
    const defaultDocTypes = [
      { docType: "BOOKING", prefix: `${branch.branchCode}/BK`, suffix: "26-27" },
      { docType: "LR", prefix: `${branch.branchCode}/LR`, suffix: "26-27" },
      { docType: "TRIP", prefix: `${branch.branchCode}/TRIP`, suffix: "26-27" },
      { docType: "INVOICE", prefix: `${branch.branchCode}/INV`, suffix: "26-27" },
    ];

    await Promise.all(
      defaultDocTypes.map((item) =>
        NumberingSeries.create({
          companyId,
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
      action: "CREATE_BRANCH",
      module: "BRANCH",
      details: { branchId: branch._id, branchCode: branch.branchCode },
      req,
    });

    res.status(201).json({
      success: true,
      message: "Branch created successfully with numbering series initialized.",
      branch,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all branches for company
// @route   GET /api/v1/branches
// @access  Private
exports.getCompanyBranches = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { includeInactive } = req.query;

    const filter = { companyId };
    if (!includeInactive) {
      filter.isActive = true;
    }

    const branches = await Branch.find(filter).sort({
      isHeadOffice: -1,
      name: 1,
    });

    res.status(200).json({
      success: true,
      count: branches.length,
      branches,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single branch by ID with its numbering series
// @route   GET /api/v1/branches/:id
// @access  Private
exports.getBranchById = async (req, res, next) => {
  try {
    const query =
      req.user.role === "SUPER_ADMIN"
        ? { _id: req.params.id }
        : { _id: req.params.id, companyId: req.companyId };

    const branch = await Branch.findOne(query).populate("companyId", "name plan status");

    if (!branch) {
      return res.status(404).json({ success: false, message: "Branch not found." });
    }

    const series = await NumberingSeries.find({
      branchId: branch._id,
    });

    res.status(200).json({
      success: true,
      branch,
      series,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update branch details
// @route   PUT /api/v1/branches/:id
// @access  Private (COMPANY_ADMIN or Branch Manager or Super Admin)
exports.updateBranch = async (req, res, next) => {
  try {
    const { name, phone, email, address, gstin, isActive } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (email !== undefined) updates.email = email;
    if (address !== undefined) updates.address = address;
    if (gstin !== undefined) updates.gstin = gstin;
    if (isActive !== undefined) updates.isActive = isActive;

    const query =
      req.user.role === "SUPER_ADMIN"
        ? { _id: req.params.id }
        : { _id: req.params.id, companyId: req.companyId };

    const branch = await Branch.findOneAndUpdate(
      query,
      updates,
      { returnDocument: "after", runValidators: true }
    ).populate("companyId", "name plan status");

    if (!branch) {
      return res.status(404).json({ success: false, message: "Branch not found." });
    }

    await logAudit({
      user: req.user,
      action: "UPDATE_BRANCH",
      module: "BRANCH",
      details: { branchId: branch._id, updates },
      req,
    });

    res.status(200).json({
      success: true,
      message: "Branch updated successfully.",
      branch,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete/Deactivate branch
// @route   DELETE /api/v1/branches/:id
// @access  Private (COMPANY_ADMIN or Super Admin)
exports.deleteBranch = async (req, res, next) => {
  try {
    const query =
      req.user.role === "SUPER_ADMIN"
        ? { _id: req.params.id }
        : { _id: req.params.id, companyId: req.companyId };

    const branch = await Branch.findOne(query);

    if (!branch) {
      return res.status(404).json({ success: false, message: "Branch not found." });
    }

    if (branch.isHeadOffice) {
      return res.status(400).json({
        success: false,
        message: "Cannot deactivate Head Office branch. A company must maintain its primary head office.",
      });
    }

    branch.isActive = !branch.isActive; // Allow toggling or deactivating
    await branch.save();

    await logAudit({
      user: req.user,
      action: branch.isActive ? "ACTIVATE_BRANCH" : "DEACTIVATE_BRANCH",
      module: "BRANCH",
      details: { branchId: branch._id, branchCode: branch.branchCode, isActive: branch.isActive },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Branch [${branch.branchCode}] is now ${branch.isActive ? "active" : "deactivated"}.`,
      branch,
    });
  } catch (error) {
    next(error);
  }
};
