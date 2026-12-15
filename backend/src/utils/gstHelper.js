// Indian GST & Accounting Helpers

const STATE_GST_CODES = {
  "01": "JAMMU AND KASHMIR",
  "02": "HIMACHAL PRADESH",
  "03": "PUNJAB",
  "04": "CHANDIGARH",
  "05": "UTTARAKHAND",
  "06": "HARYANA",
  "07": "DELHI",
  "08": "RAJASTHAN",
  "09": "UTTAR PRADESH",
  "10": "BIHAR",
  "11": "SIKKIM",
  "12": "ARUNACHAL PRADESH",
  "13": "NAGALAND",
  "14": "MANIPUR",
  "15": "MIZORAM",
  "16": "TRIPURA",
  "17": "MEGHALAYA",
  "18": "ASSAM",
  "19": "WEST BENGAL",
  "20": "JHARKHAND",
  "21": "ODISHA",
  "22": "CHHATTISGARH",
  "23": "MADHYA PRADESH",
  "24": "GUJARAT",
  "25": "DAMAN AND DIU",
  "26": "DADRA AND NAGAR HAVELI",
  "27": "MAHARASHTRA",
  "28": "ANDHRA PRADESH",
  "29": "KARNATAKA",
  "30": "GOA",
  "31": "LAKSHADWEEP",
  "32": "KERALA",
  "33": "TAMIL NADU",
  "34": "PUDUCHERRY",
  "35": "ANDAMAN AND NICOBAR ISLANDS",
  "36": "TELANGANA",
  "37": "ANDHRA PRADESH (NEW)",
  "38": "LADAKH",
};

/**
 * Extract 2-digit GST state code from 15-character GSTIN
 */
function getStateCodeFromGstin(gstin) {
  if (!gstin || typeof gstin !== "string") return "";
  const cleaned = gstin.trim().toUpperCase();
  if (cleaned.length >= 2 && !isNaN(cleaned.slice(0, 2))) {
    return cleaned.slice(0, 2);
  }
  return "";
}

/**
 * Convert number to Indian Rupee Words
 */
function numberToWordsINR(amount) {
  if (amount === 0 || !amount) return "Zero Rupees Only";
  
  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  function convertTwoDigits(num) {
    if (num < 20) return ones[num];
    const unit = num % 10;
    const ten = Math.floor(num / 10);
    return tens[ten] + (unit ? " " + ones[unit] : "");
  }

  function convertThreeDigits(num) {
    const hundred = Math.floor(num / 100);
    const rest = num % 100;
    let res = "";
    if (hundred > 0) {
      res += ones[hundred] + " Hundred";
    }
    if (rest > 0) {
      res += (hundred > 0 ? " and " : "") + convertTwoDigits(rest);
    }
    return res;
  }

  const rounded = Math.round(Math.abs(amount));
  let n = rounded;

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundredAndRest = n;

  let words = "";
  if (crore > 0) {
    words += convertTwoDigits(crore) + " Crore ";
  }
  if (lakh > 0) {
    words += convertTwoDigits(lakh) + " Lakh ";
  }
  if (thousand > 0) {
    words += convertTwoDigits(thousand) + " Thousand ";
  }
  if (hundredAndRest > 0) {
    words += convertThreeDigits(hundredAndRest);
  }

  return (words.trim() || "Zero") + " Rupees Only";
}

module.exports = {
  STATE_GST_CODES,
  getStateCodeFromGstin,
  numberToWordsINR,
};

