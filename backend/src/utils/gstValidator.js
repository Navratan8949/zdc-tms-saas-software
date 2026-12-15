// Free Indian GSTIN Format, State Code, PAN Extraction & Mod-36 Checksum Validator

const GST_STATE_CODES = {
  "01": "Jammu and Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra",
  "28": "Andhra Pradesh",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman and Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh (New)",
  "38": "Ladakh",
  "97": "Other Territory",
  "99": "Centre Jurisdiction",
};

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const MOD36_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function computeGstinChecksumDigit(first14) {
  let factor = 2;
  let sum = 0;
  const n = MOD36_CHARS.length;

  for (let i = first14.length - 1; i >= 0; i--) {
    const codePoint = MOD36_CHARS.indexOf(first14[i]);
    if (codePoint === -1) return null;
    let addend = factor * codePoint;
    factor = factor === 2 ? 1 : 2;
    addend = Math.floor(addend / n) + (addend % n);
    sum += addend;
  }

  const remainder = sum % n;
  const checkCodePoint = (n - remainder) % n;
  return MOD36_CHARS[checkCodePoint];
}

function validateGstinChecksum(rawGstin = "") {
  const gstin = String(rawGstin).trim().toUpperCase();
  if (!gstin) {
    return { valid: false, gstin, error: "GSTIN is required." };
  }
  if (gstin.length !== 15 || !GSTIN_REGEX.test(gstin)) {
    return {
      valid: false,
      gstin,
      error: "Invalid GSTIN format. Must be 15 characters (e.g. 08ABCDE1234F1Z5).",
    };
  }

  const stateCode = gstin.slice(0, 2);
  const stateName = GST_STATE_CODES[stateCode];
  if (!stateName) {
    return {
      valid: false,
      gstin,
      error: `Invalid GST state code "${stateCode}".`,
    };
  }

  const expectedCheckDigit = computeGstinChecksumDigit(gstin.slice(0, 14));
  if (!expectedCheckDigit || expectedCheckDigit !== gstin[14]) {
    return {
      valid: false,
      gstin,
      error: "Invalid GSTIN checksum digit. Please check for typos.",
    };
  }

  return {
    valid: true,
    gstin,
    stateCode,
    stateName,
    pan: gstin.slice(2, 12),
    checksumValid: true,
  };
}

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const PAN_ENTITY_TYPES = {
  P: "Individual",
  C: "Company",
  H: "HUF (Hindu Undivided Family)",
  F: "Partnership Firm / LLP",
  A: "Association of Persons (AOP)",
  T: "Trust",
  B: "Body of Individuals (BOI)",
  L: "Local Authority",
  J: "Artificial Juridical Person",
  G: "Government",
};

function validatePanFormat(rawPan = "") {
  const pan = String(rawPan).trim().toUpperCase();
  if (!pan) {
    return { valid: false, pan, error: "PAN number is required." };
  }
  if (pan.length !== 10 || !PAN_REGEX.test(pan)) {
    return {
      valid: false,
      pan,
      error: "Invalid PAN format. Must be 10 characters (e.g. ABCDE1234F).",
    };
  }
  const entityCode = pan[3];
  const entityType = PAN_ENTITY_TYPES[entityCode] || "Taxpayer";
  return {
    valid: true,
    pan,
    entityCode,
    entityType,
    formatValid: true,
  };
}

const DL_REGEX = /^[A-Z]{2}[0-9]{2}(19|20)[0-9]{2}[0-9]{7}$/;

function validateDrivingLicenseFormat(rawDl = "") {
  const dlNumber = String(rawDl).trim().toUpperCase().replace(/[\s-]/g, "");
  if (!dlNumber) {
    return { valid: false, dlNumber, error: "Driving License number is required." };
  }
  if (!DL_REGEX.test(dlNumber)) {
    return {
      valid: false,
      dlNumber,
      error: "Invalid Driving License format. Expected 15 chars (e.g. RJ1420190001234).",
    };
  }
  return {
    valid: true,
    dlNumber,
    stateCode: dlNumber.slice(0, 2),
    rtoCode: dlNumber.slice(2, 4),
    issueYear: dlNumber.slice(4, 8),
    formatValid: true,
  };
}

const VEHICLE_REG_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/;

function validateVehicleNumberFormat(rawReg = "") {
  const vehicleNumber = String(rawReg).trim().toUpperCase().replace(/[\s-]/g, "");
  if (!vehicleNumber) {
    return { valid: false, vehicleNumber, error: "Vehicle registration number is required." };
  }
  if (!VEHICLE_REG_REGEX.test(vehicleNumber)) {
    return {
      valid: false,
      vehicleNumber,
      error: "Invalid vehicle registration format (e.g. RJ14GH1234 or HR26DA8398).",
    };
  }
  return {
    valid: true,
    vehicleNumber,
    stateCode: vehicleNumber.slice(0, 2),
    rtoCode: vehicleNumber.slice(2, 4),
    formatValid: true,
  };
}

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const BANK_CODE_NAMES = {
  SBIN: "State Bank of India",
  HDFC: "HDFC Bank",
  ICIC: "ICICI Bank",
  AXIS: "Axis Bank",
  KKBK: "Kotak Mahindra Bank",
  PUNB: "Punjab National Bank",
  BARB: "Bank of Baroda",
  CNRB: "Canara Bank",
  UBIN: "Union Bank of India",
  IDFB: "IDFC FIRST Bank",
  YESB: "Yes Bank",
  INDB: "IndusInd Bank",
  FDRL: "Federal Bank",
};

function validateBankAccountFormat(rawAccount = "", rawIfsc = "") {
  const accountNumber = String(rawAccount).trim().replace(/\s+/g, "");
  const ifsc = String(rawIfsc).trim().toUpperCase().replace(/\s+/g, "");

  if (!accountNumber || !/^[0-9]{9,18}$/.test(accountNumber)) {
    return {
      valid: false,
      accountNumber,
      ifsc,
      error: "Invalid Bank Account Number (must be 9 to 18 digits).",
    };
  }
  if (!ifsc || !IFSC_REGEX.test(ifsc)) {
    return {
      valid: false,
      accountNumber,
      ifsc,
      error: "Invalid IFSC Code format (e.g. HDFC0001234).",
    };
  }

  const bankCode = ifsc.slice(0, 4);
  return {
    valid: true,
    accountNumber,
    ifsc,
    bankCode,
    bankName: BANK_CODE_NAMES[bankCode] || `${bankCode} Bank`,
    formatValid: true,
  };
}

module.exports = {
  GST_STATE_CODES,
  validateGstinChecksum,
  validatePanFormat,
  validateDrivingLicenseFormat,
  validateVehicleNumberFormat,
  validateBankAccountFormat,
};

