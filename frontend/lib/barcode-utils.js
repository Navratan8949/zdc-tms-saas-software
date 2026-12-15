import JsBarcode from "jsbarcode";

// Standard Transport City Codes across Indian logistics corridors
const CITY_CODES = {
  jaipur: "JPR",
  mumbai: "BOM",
  bombay: "BOM",
  delhi: "DEL",
  "new delhi": "DEL",
  gurugram: "GGN",
  gurgaon: "GGN",
  noida: "NOI",
  faridabad: "FBD",
  ahmedabad: "AMD",
  surat: "ST",
  vadodara: "BDQ",
  rajkot: "RAJ",
  bengaluru: "BLR",
  bangalore: "BLR",
  hyderabad: "HYD",
  secunderabad: "SC",
  chennai: "MAA",
  madras: "MAA",
  kolkata: "CCU",
  calcutta: "CCU",
  pune: "PNQ",
  nagpur: "NAG",
  indore: "IDR",
  bhopal: "BPL",
  gwalior: "GWL",
  lucknow: "LKO",
  kanpur: "KNP",
  varanasi: "VNS",
  agra: "AGR",
  ludhiana: "LUH",
  amritsar: "ASR",
  chandigarh: "IXC",
  jalandhar: "JUC",
  patna: "PAT",
  ranchi: "IXR",
  raipur: "RPR",
  jodhpur: "JDH",
  bikaner: "BKB",
  kota: "KOTA",
  udaipur: "UDR",
  ajmer: "AII",
  alwar: "AWR",
  guwahati: "GAU",
  kochi: "COK",
  coimbatore: "CJB",
  visakhapatnam: "VTZ",
  vijayawada: "BZA",
};

/**
 * Returns a 3-letter high-visibility routing code for a city.
 */
export function getCityRoutingCode(cityName) {
  if (!cityName) return "HUB";
  const clean = cityName.trim().toLowerCase();
  if (CITY_CODES[clean]) return CITY_CODES[clean];
  for (const [key, code] of Object.entries(CITY_CODES)) {
    if (clean.includes(key) || key.includes(clean)) return code;
  }
  return cityName.replace(/[^a-zA-Z]/g, "").slice(0, 3).toUpperCase() || "CARGO";
}

/**
 * Returns formatted Carton Barcode String
 * e.g. "JPR/LR000426-27-P01"
 */
export function formatCartonBarcode(lrNumber, pkgIndex) {
  const cleanLr = (lrNumber || "LR-0001").trim();
  const padIndex = String(pkgIndex).padStart(2, "0");
  return `${cleanLr}-P${padIndex}`;
}

/**
 * Encodes structured QR tracking payload
 */
export function formatQrPayload(lr, pkgIndex, totalPackages) {
  return JSON.stringify({
    lr: lr.lrNumber,
    pkg: pkgIndex,
    tot: totalPackages,
    orig: getCityRoutingCode(lr.originCity),
    dest: getCityRoutingCode(lr.destinationCity),
    cnee: (lr.consignee?.name || "").slice(0, 24),
    dt: lr.lrDate ? new Date(lr.lrDate).toISOString().split("T")[0] : "",
  });
}

/**
 * Renders Code128 Barcode into an SVG element
 */
export function renderBarcodeSvg(element, text, options = {}) {
  if (!element || !text) return;
  try {
    JsBarcode(element, text, {
      format: "CODE128",
      width: options.width || 1.8,
      height: options.height || 45,
      displayValue: options.displayValue !== undefined ? options.displayValue : true,
      fontSize: options.fontSize || 11,
      font: "monospace",
      textAlign: "center",
      textPosition: "bottom",
      textMargin: 3,
      background: "#ffffff",
      lineColor: "#000000",
      margin: options.margin !== undefined ? options.margin : 2,
    });
  } catch (err) {
    console.error("Barcode rendering error:", err);
  }
}

