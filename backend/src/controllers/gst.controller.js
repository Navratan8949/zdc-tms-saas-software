const crypto = require("crypto");
const {
  validateGstinChecksum,
  validatePanFormat,
  validateDrivingLicenseFormat,
  validateVehicleNumberFormat,
  validateBankAccountFormat,
} = require("../utils/gstValidator");

// In-memory 24-hour caches so repeated verify clicks on the same GSTIN/PAN/DL/RC/Bank cost ₹0
const gstCache = new Map();
const panCache = new Map();
const dlCache = new Map();
const rcCache = new Map();
const bankCache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function generateEkoSecretKey(authenticatorKey, timestamp) {
  const encodedKey = Buffer.from(String(authenticatorKey), "utf8").toString("base64");
  return crypto
    .createHmac("sha256", encodedKey)
    .update(String(timestamp))
    .digest("base64");
}

async function callEkoKycApi(endpointPath, payload = {}) {
  const baseUrl = (process.env.EKO_BASE_URL || "https://api.eko.in:25002/ekoicici").replace(
    /\/+$/,
    ""
  );
  const developerKey = process.env.EKO_DEVELOPER_KEY;
  const initiatorId = process.env.EKO_INITIATOR_ID;
  const authenticatorKey = process.env.EKO_AUTHENTICATOR_KEY;

  if (!developerKey || !initiatorId || !authenticatorKey) {
    return { configured: false };
  }

  const timestamp = Date.now().toString();
  const secretKey = generateEkoSecretKey(authenticatorKey, timestamp);

  const ekoResp = await fetch(`${baseUrl}${endpointPath}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      developer_key: developerKey,
      "secret-key": secretKey,
      "secret-key-timestamp": timestamp,
    },
    body: JSON.stringify({
      initiator_id: initiatorId,
      client_ref_id: `TMS${timestamp}`,
      ...payload,
    }),
  });

  const ekoJson = await ekoResp.json().catch(() => ({}));
  return {
    configured: true,
    ok: ekoResp.ok,
    status: ekoResp.status,
    json: ekoJson,
  };
}

function extractEkoGstPayload(raw = {}, fallback = {}) {
  const d = raw?.data?.data || raw?.data || raw;
  const addrObj = d?.principal_place_address || d?.pradr?.addr || d?.address || {};
  const formattedAddress =
    typeof d?.address === "string"
      ? d.address
      : [
          addrObj.bno || addrObj.building_no,
          addrObj.bnm || addrObj.building_name,
          addrObj.st || addrObj.street,
          addrObj.loc || addrObj.locality,
          addrObj.dst || addrObj.district || addrObj.city,
          addrObj.stcd || addrObj.state,
          addrObj.pncd || addrObj.pincode,
        ]
          .filter(Boolean)
          .join(", ");

  return {
    gstin: fallback.gstin,
    pan: fallback.pan,
    stateCode: fallback.stateCode,
    stateName: addrObj.stcd || addrObj.state || fallback.stateName,
    checksumValid: true,
    legalName: d?.legal_name || d?.lgnm || d?.business_name || "",
    tradeName: d?.trade_name || d?.tradeNam || d?.legal_name || d?.lgnm || "",
    status: d?.gst_status || d?.sts || d?.status || "",
    taxpayerType: d?.taxpayer_type || d?.dty || "",
    constitution: d?.constitution_of_business || d?.ctb || "",
    registrationDate: d?.registration_date || d?.rgdt || "",
    address: formattedAddress,
    city: addrObj.dst || addrObj.district || addrObj.city || addrObj.loc || "",
    state: addrObj.stcd || addrObj.state || fallback.stateName,
    pincode: addrObj.pncd || addrObj.pincode || "",
  };
}

// @desc    Verify GSTIN (Free Checksum + State + PAN, plus Live Eko EPS API lookup when configured)
// @route   POST /api/v1/gst/verify
// @access  Public (rate-limited; used on Register, Parties Master, Company Settings, Tenants)
exports.verifyGstin = async (req, res, next) => {
  try {
    const { gstin, businessName } = req.body || {};
    const check = validateGstinChecksum(gstin);

    if (!check.valid) {
      return res.status(400).json({
        success: false,
        message: check.error,
      });
    }

    const cached = gstCache.get(check.gstin);
    if (cached && cached.expiresAt > Date.now()) {
      return res.status(200).json({
        success: true,
        cached: true,
        mode: "EKO_LIVE",
        verified: true,
        message: `GSTIN verified (${cached.data.tradeName || cached.data.legalName || check.stateName}).`,
        data: cached.data,
      });
    }

    const ekoBody = { gstin: check.gstin };
    if (businessName) ekoBody.business_name = String(businessName).trim();

    const ekoResult = await callEkoKycApi("/v3/tools/kyc/gstin", ekoBody);

    if (!ekoResult.configured) {
      return res.status(200).json({
        success: true,
        mode: "CHECKSUM_ONLY",
        verified: false,
        message: `GSTIN format & checksum valid (${check.stateName} • PAN: ${check.pan}). Add Eko credentials in .env for live Govt name lookup.`,
        data: {
          gstin: check.gstin,
          pan: check.pan,
          stateCode: check.stateCode,
          stateName: check.stateName,
          state: check.stateName,
          checksumValid: true,
        },
      });
    }

    const ekoJson = ekoResult.json;
    const isEkoOk =
      ekoResult.ok &&
      (ekoJson?.status === 0 ||
        ekoJson?.response_status_id === 0 ||
        Boolean(ekoJson?.data?.legal_name || ekoJson?.data?.lgnm || ekoJson?.data?.gst_status));

    if (!isEkoOk) {
      return res.status(200).json({
        success: true,
        mode: "CHECKSUM_ONLY",
        verified: false,
        ekoError: ekoJson?.message || `Eko API returned HTTP ${ekoResult.status}`,
        message: `GSTIN checksum valid (${check.stateName}), but live Eko lookup failed: ${
          ekoJson?.message || `HTTP ${ekoResult.status}`
        }`,
        data: {
          gstin: check.gstin,
          pan: check.pan,
          stateCode: check.stateCode,
          stateName: check.stateName,
          state: check.stateName,
          checksumValid: true,
        },
      });
    }

    const normalized = extractEkoGstPayload(ekoJson, check);
    gstCache.set(check.gstin, {
      data: normalized,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      mode: "EKO_LIVE",
      verified: true,
      message: `Verified via Eko: ${normalized.tradeName || normalized.legalName || check.gstin} (${
        normalized.status || "Active"
      })`,
      data: normalized,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify PAN (Free Format + Entity Type, plus Live Eko PAN Lite API when configured)
// @route   POST /api/v1/gst/verify-pan
// @access  Public (rate-limited; used on Parties, Brokers, Company Settings)
exports.verifyPan = async (req, res, next) => {
  try {
    const { pan, name, dob } = req.body || {};
    const check = validatePanFormat(pan);

    if (!check.valid) {
      return res.status(400).json({
        success: false,
        message: check.error,
      });
    }

    const cached = panCache.get(check.pan);
    if (cached && cached.expiresAt > Date.now()) {
      return res.status(200).json({
        success: true,
        cached: true,
        mode: "EKO_LIVE",
        verified: true,
        message: `PAN verified (${cached.data.registeredName || check.entityType}).`,
        data: cached.data,
      });
    }

    const ekoBody = { pan_number: check.pan };
    if (name) ekoBody.name = String(name).trim();
    if (dob) ekoBody.dob = String(dob).trim();

    const ekoResult = await callEkoKycApi("/v3/tools/kyc/pan-lite", ekoBody);

    if (!ekoResult.configured) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        message: `PAN format valid (${check.entityType}). Add Eko credentials in .env for live NSDL/ITD PAN verification.`,
        data: {
          pan: check.pan,
          entityType: check.entityType,
          formatValid: true,
        },
      });
    }

    const ekoJson = ekoResult.json;
    const d = ekoJson?.data?.data || ekoJson?.data || {};
    const isEkoOk =
      ekoResult.ok &&
      (ekoJson?.status === 0 ||
        ekoJson?.response_status_id === 0 ||
        Boolean(d?.pan_status || d?.status || d?.name_match !== undefined || d?.full_name));

    if (!isEkoOk) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        ekoError: ekoJson?.message || `Eko API returned HTTP ${ekoResult.status}`,
        message: `PAN format valid (${check.entityType}), but live Eko PAN lookup failed: ${
          ekoJson?.message || `HTTP ${ekoResult.status}`
        }`,
        data: {
          pan: check.pan,
          entityType: check.entityType,
          formatValid: true,
        },
      });
    }

    const normalized = {
      pan: check.pan,
      entityType: d?.category || check.entityType,
      registeredName: d?.full_name || d?.registered_name || d?.name || "",
      status: d?.pan_status || d?.status || "Valid",
      nameMatch: d?.name_match,
      dobMatch: d?.dob_match,
      formatValid: true,
    };

    panCache.set(check.pan, {
      data: normalized,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      mode: "EKO_LIVE",
      verified: true,
      message: `PAN Verified via Eko: ${normalized.registeredName || check.pan} (${normalized.status})`,
      data: normalized,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Driving License (Free Format + RTO Decode, plus Live Eko DL API when configured)
// @route   POST /api/v1/gst/verify-dl
// @access  Public (rate-limited; used on Fleet Drivers onboarding & edit)
exports.verifyDrivingLicense = async (req, res, next) => {
  try {
    const { dlNumber, dob } = req.body || {};
    const check = validateDrivingLicenseFormat(dlNumber);

    if (!check.valid) {
      return res.status(400).json({
        success: false,
        message: check.error,
      });
    }

    const cleanDob = String(dob || "").trim();
    const cacheKey = `${check.dlNumber}_${cleanDob}`;
    const cached = dlCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.status(200).json({
        success: true,
        cached: true,
        mode: "EKO_LIVE",
        verified: true,
        message: `Driving License verified (${cached.data.name || check.dlNumber}).`,
        data: cached.data,
      });
    }

    if (!cleanDob) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        message: `DL format valid (State: ${check.stateCode}, RTO: ${check.rtoCode}, Year: ${check.issueYear}). Enter Driver DOB (YYYY-MM-DD) for live Sarathi/Vahan verification.`,
        data: {
          dlNumber: check.dlNumber,
          stateCode: check.stateCode,
          rtoCode: check.rtoCode,
          issueYear: check.issueYear,
          formatValid: true,
        },
      });
    }

    const ekoResult = await callEkoKycApi("/v3/tools/kyc/driving-license", {
      dl_number: check.dlNumber,
      dob: cleanDob,
    });

    if (!ekoResult.configured) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        message: `DL format valid (${check.stateCode}-${check.rtoCode}, Year ${check.issueYear}). Add Eko credentials in .env for live Sarathi DL verification.`,
        data: {
          dlNumber: check.dlNumber,
          stateCode: check.stateCode,
          rtoCode: check.rtoCode,
          issueYear: check.issueYear,
          formatValid: true,
        },
      });
    }

    const ekoJson = ekoResult.json;
    const d = ekoJson?.data?.data || ekoJson?.data || {};
    const details = d?.details_of_driving_licence || {};
    const validity = d?.dl_validity || {};
    const isEkoOk =
      ekoResult.ok &&
      (ekoJson?.status === 0 ||
        ekoJson?.response_status_id === 0 ||
        Boolean(details?.name || d?.status));

    if (!isEkoOk) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        ekoError: ekoJson?.message || `Eko API returned HTTP ${ekoResult.status}`,
        message: `DL format valid (${check.stateCode}-${check.rtoCode}), but live Eko DL lookup failed: ${
          ekoJson?.message || `HTTP ${ekoResult.status}`
        }`,
        data: {
          dlNumber: check.dlNumber,
          stateCode: check.stateCode,
          rtoCode: check.rtoCode,
          issueYear: check.issueYear,
          formatValid: true,
        },
      });
    }

    const covList = Array.isArray(details?.cov_details)
      ? details.cov_details.map((c) => c.cov).filter(Boolean)
      : [];
    const transportExpiry = validity?.transport?.to || "";
    const nonTransportExpiry = validity?.non_transport?.to || "";

    const normalized = {
      dlNumber: d?.dl_number || check.dlNumber,
      dob: d?.dob || cleanDob,
      status: d?.status || details?.status || "Active",
      name: details?.name || "",
      fatherName: details?.father_or_husband_name || "",
      rto: details?.last_transacted_at || `${check.stateCode}-${check.rtoCode}`,
      address: details?.address || "",
      covList,
      transportExpiry,
      nonTransportExpiry,
      expiryDate: transportExpiry || nonTransportExpiry || "",
      photo: details?.photo || "",
      formatValid: true,
    };

    dlCache.set(cacheKey, {
      data: normalized,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      mode: "EKO_LIVE",
      verified: true,
      message: `DL Verified via Eko: ${normalized.name || normalized.dlNumber} (${normalized.status})`,
      data: normalized,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Vehicle & RC (Free RTO Format Decode + Live Eko VAHAN API when configured)
// @route   POST /api/v1/gst/verify-rc
// @access  Public (rate-limited; used on Fleet Vehicles onboarding & compliance)
exports.verifyVehicleRc = async (req, res, next) => {
  try {
    const { vehicleNumber } = req.body || {};
    const check = validateVehicleNumberFormat(vehicleNumber);

    if (!check.valid) {
      return res.status(400).json({
        success: false,
        message: check.error,
      });
    }

    const cached = rcCache.get(check.vehicleNumber);
    if (cached && cached.expiresAt > Date.now()) {
      return res.status(200).json({
        success: true,
        cached: true,
        mode: "EKO_LIVE",
        verified: true,
        message: `RC verified (${cached.data.ownerName || cached.data.vehicleNumber}).`,
        data: cached.data,
      });
    }

    const ekoResult = await callEkoKycApi("/v3/tools/kyc/vehicle-rc", {
      vehicle_number: check.vehicleNumber,
    });

    if (!ekoResult.configured) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        message: `Vehicle number format valid (RTO: ${check.stateCode}-${check.rtoCode}). Add Eko credentials in .env for live VAHAN RC lookup.`,
        data: {
          vehicleNumber: check.vehicleNumber,
          stateCode: check.stateCode,
          rtoCode: check.rtoCode,
          formatValid: true,
        },
      });
    }

    const ekoJson = ekoResult.json;
    const d = ekoJson?.data?.data || ekoJson?.data || {};
    const isEkoOk =
      ekoResult.ok &&
      (ekoJson?.status === 0 ||
        ekoJson?.response_status_id === 0 ||
        Boolean(d?.owner || d?.rc_status || d?.chassis));

    if (!isEkoOk) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        ekoError: ekoJson?.message || `Eko API returned HTTP ${ekoResult.status}`,
        message: `Vehicle number format valid (${check.stateCode}-${check.rtoCode}), but live Eko RC lookup failed: ${
          ekoJson?.message || `HTTP ${ekoResult.status}`
        }`,
        data: {
          vehicleNumber: check.vehicleNumber,
          stateCode: check.stateCode,
          rtoCode: check.rtoCode,
          formatValid: true,
        },
      });
    }

    const makeModel = [d?.vehicle_manufacturer_name, d?.model].filter(Boolean).join(" ").trim();
    const gvwKg = Number(d?.gross_vehicle_weight || 0);
    const unladenKg = Number(d?.unladen_weight || 0);
    const payloadTons =
      gvwKg > 0 && unladenKg > 0 && gvwKg > unladenKg
        ? Number(((gvwKg - unladenKg) / 1000).toFixed(2))
        : gvwKg > 0
        ? Number((gvwKg / 1000).toFixed(2))
        : undefined;

    const normalized = {
      vehicleNumber: d?.reg_no || check.vehicleNumber,
      rcStatus: d?.rc_status || d?.status || "Active",
      ownerName: d?.owner || "",
      rto: d?.reg_authority || `${check.stateCode}-${check.rtoCode}`,
      makeModel,
      fuelType: d?.fuel_type || "",
      chassisNumber: d?.chassis || "",
      engineNumber: d?.engine || "",
      capacityTons: payloadTons,
      fitnessExpiry: d?.rc_expiry_date || "",
      insuranceCompany: d?.vehicle_insurance_company_name || "",
      insurancePolicyNumber: d?.vehicle_insurance_policy_number || "",
      insuranceExpiry: d?.vehicle_insurance_upto || "",
      pucNumber: d?.pucc_number || "",
      pucExpiry: d?.pucc_upto || "",
      permitNumber: d?.national_permit_number || d?.permit_number || "",
      permitExpiry: d?.national_permit_upto || d?.permit_valid_upto || "",
      blacklistStatus: d?.blacklist_status || "",
      financer: d?.rc_financer || "",
      formatValid: true,
    };

    rcCache.set(check.vehicleNumber, {
      data: normalized,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      mode: "EKO_LIVE",
      verified: true,
      message: `RC Verified via VAHAN: ${normalized.ownerName || normalized.vehicleNumber} (${
        normalized.rcStatus
      })`,
      data: normalized,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Bank Account & IFSC (Free IFSC Decode + Live Eko Penny Drop when configured)
// @route   POST /api/v1/gst/verify-bank
// @access  Public (rate-limited; used on Brokers & Company Settings)
exports.verifyBankAccount = async (req, res, next) => {
  try {
    const { accountNumber, ifsc } = req.body || {};
    const check = validateBankAccountFormat(accountNumber, ifsc);

    if (!check.valid) {
      return res.status(400).json({
        success: false,
        message: check.error,
      });
    }

    const cacheKey = `${check.accountNumber}_${check.ifsc}`;
    const cached = bankCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.status(200).json({
        success: true,
        cached: true,
        mode: "EKO_LIVE",
        verified: true,
        message: `Bank Account verified (${cached.data.accountHolderName || check.bankName}).`,
        data: cached.data,
      });
    }

    const ekoResult = await callEkoKycApi("/v3/tools/kyc/bank-account/sync", {
      account_number: check.accountNumber,
      ifsc: check.ifsc,
    });

    if (!ekoResult.configured) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        message: `Account & IFSC format valid (${check.bankName}). Add Eko credentials in .env for live ₹1 Penny Drop verification.`,
        data: {
          accountNumber: check.accountNumber,
          ifsc: check.ifsc,
          bankCode: check.bankCode,
          bankName: check.bankName,
          formatValid: true,
        },
      });
    }

    const ekoJson = ekoResult.json;
    const d = ekoJson?.data?.data || ekoJson?.data || {};
    const isEkoOk =
      ekoResult.ok &&
      (ekoJson?.status === 0 ||
        ekoJson?.response_status_id === 0 ||
        Boolean(d?.recipient_name || d?.account_holder_name || d?.is_valid));

    if (!isEkoOk) {
      return res.status(200).json({
        success: true,
        mode: "FORMAT_ONLY",
        verified: false,
        ekoError: ekoJson?.message || `Eko API returned HTTP ${ekoResult.status}`,
        message: `Account & IFSC format valid (${check.bankName}), but live Eko Penny Drop failed: ${
          ekoJson?.message || `HTTP ${ekoResult.status}`
        }`,
        data: {
          accountNumber: check.accountNumber,
          ifsc: check.ifsc,
          bankCode: check.bankCode,
          bankName: check.bankName,
          formatValid: true,
        },
      });
    }

    const normalized = {
      accountNumber: d?.account || check.accountNumber,
      ifsc: d?.ifsc || check.ifsc,
      bankCode: check.bankCode,
      bankName: d?.bank || check.bankName,
      branchName: d?.branch || "",
      accountHolderName: d?.recipient_name || d?.account_holder_name || "",
      status: d?.is_valid === false ? "Invalid" : "Active / Valid",
      utr: d?.bank_ref_num || d?.utr || "",
      formatValid: true,
    };

    bankCache.set(cacheKey, {
      data: normalized,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      mode: "EKO_LIVE",
      verified: true,
      message: `Bank Verified via Penny Drop: ${
        normalized.accountHolderName || normalized.bankName
      } (${normalized.status})`,
      data: normalized,
    });
  } catch (error) {
    next(error);
  }
};
