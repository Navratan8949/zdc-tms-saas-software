"use client";

/**
 * Universal Client-Side PDF Downloader for TMS Documents (LR, Invoices, Manifests, Ledgers)
 * Converts any DOM element into an A4 PDF and triggers direct download.
 */
export async function downloadElementAsPdf(elementOrId, filename = "document.pdf") {
  if (typeof window === "undefined") return;

  const element =
    typeof elementOrId === "string"
      ? document.getElementById(elementOrId)
      : elementOrId;

  if (!element) {
    console.error("PDF generation target element not found:", elementOrId);
    throw new Error("Target document element not found for PDF generation.");
  }

  try {
    // Dynamic import to prevent any SSR window/document reference errors
    const html2pdfModule = await import("html2pdf.js");
    const html2pdf = html2pdfModule.default || html2pdfModule;

    const sanitizedFilename = filename.endsWith(".pdf")
      ? filename
      : `${filename}.pdf`;

    const opt = {
      margin: [8, 8, 8, 8], // 8mm margins for professional fit
      filename: sanitizedFilename,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2, // High resolution crisp rendering
        useCORS: true,
        letterRendering: true,
        logging: false,
        scrollY: 0,
      },
      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      },
    };

    await html2pdf().set(opt).from(element).save();
    return true;
  } catch (error) {
    console.error("Error generating PDF:", error);
    throw error;
  }
}

