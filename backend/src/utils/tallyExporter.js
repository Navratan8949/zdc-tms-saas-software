/**
 * Tally Prime & Marg ERP XML Exporter
 * Generates Tally-compliant XML envelopes and Marg ERP XML for:
 * 1. Freight Sales Invoices (with Halting Demurrage & RCM support)
 * 2. Customer Payment Receipts (with Section 194C TDS & Bank ledgers)
 * 3. Driver Trip Expense & Broker Hire Vouchers
 */

function escapeXml(unsafe) {
  if (unsafe === null || unsafe === undefined) return "";
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatTallyDate(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}${mm}${dd}`;
}

function formatDisplayDate(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/**
 * 1. Generate Tally XML for Sales Invoices (Freight Transport Invoices)
 */
function generateTallySalesXml({ companyName, invoices }) {
  const compName = escapeXml(companyName || "Jaipur Golden Logistics Ltd");

  let vouchersXml = "";

  for (const inv of invoices) {
    const tallyDate = formatTallyDate(inv.invoiceDate || inv.createdAt);
    const voucherNo = escapeXml(inv.invoiceNumber);
    const partyName = escapeXml(inv.billedToParty?.name || inv.partyName || "Sundry Debtors");
    const totalAmount = Number(inv.totalAmount || 0).toFixed(2);
    const taxableAmount = Number(inv.taxableAmount || inv.subTotal || 0);
    const haltingAmount = Number(inv.haltingCharges || 0);
    const basicFreight = Math.max(0, taxableAmount - haltingAmount).toFixed(2);
    const cgstAmount = Number(inv.cgstAmount || 0).toFixed(2);
    const sgstAmount = Number(inv.sgstAmount || 0).toFixed(2);
    const igstAmount = Number(inv.igstAmount || 0).toFixed(2);
    const isRcm = Boolean(inv.isRcm);

    // Build LR list for narration
    const lrList = (inv.lrDetails || inv.lrs || [])
      .map((lr) => lr.lrNumber || lr)
      .filter(Boolean)
      .join(", ");

    const narration = escapeXml(
      `Freight Charges for Consignment Bilty: ${lrList || "N/A"}. GST SAC: 9965 (Goods Transport Agency). ${
        haltingAmount > 0 ? `Includes Halting/Demurrage: ₹${haltingAmount.toFixed(2)}. ` : ""
      }${isRcm ? "Tax payable under Reverse Charge (RCM)." : "Forward Charge 12%."} ${inv.remarks || ""}`.trim()
    );

    vouchersXml += `
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Sales" ACTION="Create" OBJVIEW="Invoice View">
          <DATE>${tallyDate}</DATE>
          <GUID>TMS-INV-${escapeXml(inv._id)}</GUID>
          <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${voucherNo}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${partyName}</PARTYLEDGERNAME>
          <NARRATION>${narration}</NARRATION>
          <ISINVOICE>Yes</ISINVOICE>
          <ISREVERSECHARGEAPPLICABLE>${isRcm ? "Yes" : "No"}</ISREVERSECHARGEAPPLICABLE>

          <!-- DEBIT: Party Ledger (Sundry Debtor) -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${partyName}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <LEDGERFROMITEM>No</LEDGERFROMITEM>
            <REMOVEZEROENTRIES>No</REMOVEZEROENTRIES>
            <ISPARTYLEDGER>Yes</ISPARTYLEDGER>
            <AMOUNT>-${totalAmount}</AMOUNT>
            <BILLALLOCATIONS.LIST>
              <NAME>${voucherNo}</NAME>
              <BILLTYPE>New Ref</BILLTYPE>
              <AMOUNT>-${totalAmount}</AMOUNT>
            </BILLALLOCATIONS.LIST>
          </ALLLEDGERENTRIES.LIST>

          <!-- CREDIT: Freight Revenue / Basic Transportation Charges -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Freight &amp; Transportation Income</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <LEDGERFROMITEM>No</LEDGERFROMITEM>
            <REMOVEZEROENTRIES>No</REMOVEZEROENTRIES>
            <ISPARTYLEDGER>No</ISPARTYLEDGER>
            <AMOUNT>${basicFreight}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;

    // CREDIT: Halting & Demurrage Charges (if applicable)
    if (haltingAmount > 0) {
      vouchersXml += `
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Halting &amp; Demurrage Charges</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${haltingAmount.toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
    }

    // Intra-State GST
    if (Number(cgstAmount) > 0) {
      vouchersXml += `
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Output CGST</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${cgstAmount}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
    }

    if (Number(sgstAmount) > 0) {
      vouchersXml += `
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Output SGST</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${sgstAmount}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
    }

    // Inter-State GST
    if (Number(igstAmount) > 0) {
      vouchersXml += `
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Output IGST</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${igstAmount}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
    }

    vouchersXml += `
        </VOUCHER>
      </TALLYMESSAGE>
`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${compName}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${vouchersXml}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

/**
 * 2. Generate Tally XML for Payment Receipts (Customer Receipts & Bank Clearance)
 */
function generateTallyReceiptsXml({ companyName, receipts }) {
  const compName = escapeXml(companyName || "Jaipur Golden Logistics Ltd");

  let vouchersXml = "";

  for (const rec of receipts) {
    const tallyDate = formatTallyDate(rec.receiptDate || rec.createdAt);
    const voucherNo = escapeXml(rec.receiptNumber);
    const partyName = escapeXml(rec.partyId?.name || rec.partyName || "Sundry Debtors");
    const netReceived = Number(rec.amountReceived || rec.amount || 0).toFixed(2);
    const tdsAmount = Number(rec.tdsDeducted || rec.tdsAmount || 0).toFixed(2);
    const totalCredit = (Number(netReceived) + Number(tdsAmount)).toFixed(2);

    const bankLedger = escapeXml(
      rec.paymentMode === "CASH"
        ? "Cash-in-Hand"
        : rec.bankName || "HDFC Bank Ltd - Transport Operational A/c"
    );

    const narration = escapeXml(
      `Received from ${partyName} via ${rec.paymentMode || "NEFT"} Ref: ${
        rec.transactionRef || rec.chequeNumber || "UTR/Direct"
      }. TDS u/s 194C: ₹${tdsAmount}. ${rec.remarks || ""}`.trim()
    );

    vouchersXml += `
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Receipt" ACTION="Create" OBJVIEW="Accounting Voucher View">
          <DATE>${tallyDate}</DATE>
          <GUID>TMS-REC-${escapeXml(rec._id)}</GUID>
          <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${voucherNo}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${partyName}</PARTYLEDGERNAME>
          <NARRATION>${narration}</NARRATION>

          <!-- CREDIT: Party Ledger -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${partyName}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <ISPARTYLEDGER>Yes</ISPARTYLEDGER>
            <AMOUNT>${totalCredit}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>

          <!-- DEBIT: Bank or Cash Account -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${bankLedger}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <ISPARTYLEDGER>No</ISPARTYLEDGER>
            <AMOUNT>-${netReceived}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;

    // DEBIT: TDS Receivable u/s 194C
    if (Number(tdsAmount) > 0) {
      vouchersXml += `
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>TDS Receivable (u/s 194C)</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <ISPARTYLEDGER>No</ISPARTYLEDGER>
            <AMOUNT>-${tdsAmount}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
    }

    vouchersXml += `
        </VOUCHER>
      </TALLYMESSAGE>
`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${compName}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${vouchersXml}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

/**
 * 3. Generate Tally XML for Trip Sheet Settlements (Driver Expenses & Market Truck Broker Vouchers)
 */
function generateTallySettlementsXml({ companyName, settlements }) {
  const compName = escapeXml(companyName || "Jaipur Golden Logistics Ltd");
  let vouchersXml = "";

  for (const st of settlements) {
    const tallyDate = formatTallyDate(st.settlementDate || st.createdAt);
    const voucherNo = escapeXml(st.settlementNumber);
    const isBroker = st.settlementType === "BROKER_HIRE";

    if (isBroker) {
      // Market Truck Broker Settlement (Journal Voucher)
      const brokerName = escapeXml(st.brokerDetails?.brokerName || "Market Truck Broker");
      const agreedFreight = Number(st.brokerDetails?.agreedFreight || 0).toFixed(2);
      const advanceDeducted = Number(st.brokerDetails?.advanceDeducted || 0).toFixed(2);
      const dieselDeducted = Number(st.brokerDetails?.dieselDeducted || 0).toFixed(2);
      const tollDeducted = Number(st.brokerDetails?.tollOrOtherDeducted || 0).toFixed(2);
      const claimDeducted = Number(st.brokerDetails?.shortageClaimDeducted || 0).toFixed(2);
      const tdsDeducted = Number(st.brokerDetails?.tdsDeducted || 0).toFixed(2);
      const netPayable = Number(st.brokerDetails?.netPayableToBroker || 0).toFixed(2);

      const narration = escapeXml(
        `Market Truck Hire Settlement for Trip #${st.tripNumber || "N/A"}. Broker: ${brokerName}, PAN: ${
          st.brokerDetails?.brokerPan || "N/A"
        }. Agreed: ₹${agreedFreight}, Less Adv: ₹${advanceDeducted}, Less TDS: ₹${tdsDeducted}, Net: ₹${netPayable}. ${st.remarks || ""}`.trim()
      );

      vouchersXml += `
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Journal" ACTION="Create" OBJVIEW="Accounting Voucher View">
          <DATE>${tallyDate}</DATE>
          <GUID>TMS-SET-${escapeXml(st._id)}</GUID>
          <VOUCHERTYPENAME>Journal</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${voucherNo}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>${brokerName}</PARTYLEDGERNAME>
          <NARRATION>${narration}</NARRATION>

          <!-- DEBIT: Lorry Hire & Brokerage Expense -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Market Lorry Hire &amp; Brokerage Expense</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${agreedFreight}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>

          <!-- CREDIT: Broker Ledger (Net Payable) -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>${brokerName}</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <ISPARTYLEDGER>Yes</ISPARTYLEDGER>
            <AMOUNT>${netPayable}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      if (Number(advanceDeducted) > 0) {
        vouchersXml += `
          <!-- CREDIT: Market Truck Advance -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Market Truck Advance Account</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${advanceDeducted}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(tdsDeducted) > 0) {
        vouchersXml += `
          <!-- CREDIT: TDS Payable u/s 194C -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>TDS Payable (u/s 194C - Subcontractors)</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${tdsDeducted}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(dieselDeducted) > 0) {
        vouchersXml += `
          <!-- CREDIT: Fuel Issued Recovery -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Vehicle Diesel &amp; Fuel Expense</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${dieselDeducted}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(claimDeducted) > 0) {
        vouchersXml += `
          <!-- CREDIT: Shortage / Damage Claim Recovery -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Shortage &amp; Damage Claim Recovery</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${claimDeducted}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      vouchersXml += `
        </VOUCHER>
      </TALLYMESSAGE>
`;
    } else {
      // Driver En-Route Expense Settlement (Payment Voucher)
      const driverName = escapeXml(st.driverName || "Commercial Pilot Driver");
      const vehNo = escapeXml(st.vehicleNumber || "Fleet Truck");
      const diesel = Number(st.totalDiesel || 0).toFixed(2);
      const tolls = Number(st.tollExpenses || 0).toFixed(2);
      const batta = Number(st.driverBatta || 0).toFixed(2);
      const hamali = Number(st.loadingUnloading || 0).toFixed(2);
      const other = Number(st.otherExpenses || 0).toFixed(2);
      const advance = Number(st.driverAdvanceGiven || 0).toFixed(2);
      const netPayable = Number(st.netPayableToDriver || 0).toFixed(2);

      const narration = escapeXml(
        `Driver En-Route Trip Settlement for Trip #${st.tripNumber || "N/A"}, Vehicle: ${vehNo}, Driver: ${driverName}. Total Incurred: ₹${
          Number(st.totalTripExpense || 0).toFixed(2)
        }, Advance Given: ₹${advance}. ${st.remarks || ""}`.trim()
      );

      vouchersXml += `
      <TALLYMESSAGE xmlns:UDF="TallyUDF">
        <VOUCHER VCHTYPE="Payment" ACTION="Create" OBJVIEW="Accounting Voucher View">
          <DATE>${tallyDate}</DATE>
          <GUID>TMS-SET-DRV-${escapeXml(st._id)}</GUID>
          <VOUCHERTYPENAME>Payment</VOUCHERTYPENAME>
          <VOUCHERNUMBER>${voucherNo}</VOUCHERNUMBER>
          <PARTYLEDGERNAME>Driver Advance &amp; Imprest Ledger</PARTYLEDGERNAME>
          <NARRATION>${narration}</NARRATION>
`;
      if (Number(diesel) > 0) {
        vouchersXml += `
          <!-- DEBIT: Diesel / Fuel Expense -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Vehicle Diesel &amp; Fuel Expense</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${diesel}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(tolls) > 0) {
        vouchersXml += `
          <!-- DEBIT: Highway Toll / Fastag Expense -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Toll &amp; Highway Taxes Expense</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${tolls}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(batta) > 0) {
        vouchersXml += `
          <!-- DEBIT: Driver Daily Batta & Food Allowance -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Driver Trip Batta &amp; Food Allowance</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${batta}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(hamali) > 0) {
        vouchersXml += `
          <!-- DEBIT: Hamali & Loading Charges -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Hamali &amp; Loading Charges</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${hamali}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(other) > 0) {
        vouchersXml += `
          <!-- DEBIT: Vehicle Repairs & En-Route Sundry Expenses -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Vehicle Repairs &amp; Highway Sundry Expenses</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${other}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(advance) > 0) {
        vouchersXml += `
          <!-- CREDIT: Driver Advance Settlement -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Driver Advance &amp; Imprest Ledger</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${advance}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }
      if (Number(netPayable) > 0) {
        vouchersXml += `
          <!-- DEBIT: Cash Refund from Driver to Branch Cash -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Cash-in-Hand</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-${Number(netPayable).toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      } else if (Number(netPayable) < 0) {
        vouchersXml += `
          <!-- CREDIT: Cash Reimbursed to Driver from Branch Cash -->
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Cash-in-Hand</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>${Math.abs(Number(netPayable)).toFixed(2)}</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
`;
      }

      vouchersXml += `
        </VOUCHER>
      </TALLYMESSAGE>
`;
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${compName}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${vouchersXml}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

/**
 * 4. Generate Marg ERP XML for Sales Invoices
 */
function generateMargSalesXml({ companyName, invoices }) {
  const compName = escapeXml(companyName || "Jaipur Golden Logistics Ltd");
  let itemsXml = "";

  for (const inv of invoices) {
    const dStr = formatDisplayDate(inv.invoiceDate || inv.createdAt);
    const voucherNo = escapeXml(inv.invoiceNumber);
    const partyName = escapeXml(inv.billedToParty?.name || inv.partyName || "Sundry Debtors");
    const gstin = escapeXml(inv.billedToParty?.gstin || "");
    const taxable = Number(inv.taxableAmount || 0).toFixed(2);
    const halting = Number(inv.haltingCharges || 0).toFixed(2);
    const cgst = Number(inv.cgstAmount || 0).toFixed(2);
    const sgst = Number(inv.sgstAmount || 0).toFixed(2);
    const igst = Number(inv.igstAmount || 0).toFixed(2);
    const total = Number(inv.totalAmount || 0).toFixed(2);
    const isRcm = Boolean(inv.isRcm);

    itemsXml += `
    <INVOICE>
      <INVOICE_NO>${voucherNo}</INVOICE_NO>
      <DATE>${dStr}</DATE>
      <PARTY_NAME>${partyName}</PARTY_NAME>
      <PARTY_GSTIN>${gstin}</PARTY_GSTIN>
      <SAC_CODE>996511</SAC_CODE>
      <TAXABLE_FREIGHT>${taxable}</TAXABLE_FREIGHT>
      <HALTING_DEMURRAGE>${halting}</HALTING_DEMURRAGE>
      <CGST>${cgst}</CGST>
      <SGST>${sgst}</SGST>
      <IGST>${igst}</IGST>
      <TOTAL_AMOUNT>${total}</TOTAL_AMOUNT>
      <REVERSE_CHARGE>${isRcm ? "Y" : "N"}</REVERSE_CHARGE>
      <REMARKS>${escapeXml(inv.remarks || "")}</REMARKS>
    </INVOICE>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<MARG_ERP_IMPORT VERSION="2.0">
  <HEADER>
    <COMPANY_NAME>${compName}</COMPANY_NAME>
    <VOUCHER_TYPE>FREIGHT_SALES_INVOICE</VOUCHER_TYPE>
    <EXPORT_DATE>${formatDisplayDate(new Date())}</EXPORT_DATE>
  </HEADER>
  <TRANSACTIONS>
${itemsXml}
  </TRANSACTIONS>
</MARG_ERP_IMPORT>`;
}

/**
 * 5. Generate Marg ERP XML for Payment Receipts
 */
function generateMargReceiptsXml({ companyName, receipts }) {
  const compName = escapeXml(companyName || "Jaipur Golden Logistics Ltd");
  let itemsXml = "";

  for (const rec of receipts) {
    const dStr = formatDisplayDate(rec.receiptDate || rec.createdAt);
    const voucherNo = escapeXml(rec.receiptNumber);
    const partyName = escapeXml(rec.partyId?.name || rec.partyName || "Sundry Debtors");
    const netReceived = Number(rec.amountReceived || rec.amount || 0).toFixed(2);
    const tds = Number(rec.tdsDeducted || rec.tdsAmount || 0).toFixed(2);
    const total = (Number(netReceived) + Number(tds)).toFixed(2);
    const mode = escapeXml(rec.paymentMode || "NEFT");
    const ref = escapeXml(rec.transactionRef || rec.chequeNumber || "");

    itemsXml += `
    <RECEIPT>
      <RECEIPT_NO>${voucherNo}</RECEIPT_NO>
      <DATE>${dStr}</DATE>
      <PARTY_NAME>${partyName}</PARTY_NAME>
      <PAYMENT_MODE>${mode}</PAYMENT_MODE>
      <REFERENCE_NO>${ref}</REFERENCE_NO>
      <BANK_ACCOUNT>${escapeXml(rec.bankName || "Operational A/c")}</BANK_ACCOUNT>
      <AMOUNT_RECEIVED>${netReceived}</AMOUNT_RECEIVED>
      <TDS_194C>${tds}</TDS_194C>
      <TOTAL_SETTLED>${total}</TOTAL_SETTLED>
    </RECEIPT>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<MARG_ERP_IMPORT VERSION="2.0">
  <HEADER>
    <COMPANY_NAME>${compName}</COMPANY_NAME>
    <VOUCHER_TYPE>CUSTOMER_PAYMENT_RECEIPTS</VOUCHER_TYPE>
    <EXPORT_DATE>${formatDisplayDate(new Date())}</EXPORT_DATE>
  </HEADER>
  <TRANSACTIONS>
${itemsXml}
  </TRANSACTIONS>
</MARG_ERP_IMPORT>`;
}

/**
 * 6. Generate Marg ERP XML for Trip Settlements
 */
function generateMargSettlementsXml({ companyName, settlements }) {
  const compName = escapeXml(companyName || "Jaipur Golden Logistics Ltd");
  let itemsXml = "";

  for (const st of settlements) {
    const dStr = formatDisplayDate(st.settlementDate || st.createdAt);
    const voucherNo = escapeXml(st.settlementNumber);
    const tripNo = escapeXml(st.tripNumber || "");
    const vehNo = escapeXml(st.vehicleNumber || "");
    const isBroker = st.settlementType === "BROKER_HIRE";

    if (isBroker) {
      itemsXml += `
    <SETTLEMENT TYPE="BROKER_HIRE">
      <VOUCHER_NO>${voucherNo}</VOUCHER_NO>
      <DATE>${dStr}</DATE>
      <TRIP_NO>${tripNo}</TRIP_NO>
      <BROKER_NAME>${escapeXml(st.brokerDetails?.brokerName || "")}</BROKER_NAME>
      <BROKER_PAN>${escapeXml(st.brokerDetails?.brokerPan || "")}</BROKER_PAN>
      <AGREED_FREIGHT>${Number(st.brokerDetails?.agreedFreight || 0).toFixed(2)}</AGREED_FREIGHT>
      <ADVANCE_DEDUCTED>${Number(st.brokerDetails?.advanceDeducted || 0).toFixed(2)}</ADVANCE_DEDUCTED>
      <DIESEL_DEDUCTED>${Number(st.brokerDetails?.dieselDeducted || 0).toFixed(2)}</DIESEL_DEDUCTED>
      <TDS_DEDUCTED>${Number(st.brokerDetails?.tdsDeducted || 0).toFixed(2)}</TDS_DEDUCTED>
      <NET_PAYABLE>${Number(st.brokerDetails?.netPayableToBroker || 0).toFixed(2)}</NET_PAYABLE>
    </SETTLEMENT>`;
    } else {
      itemsXml += `
    <SETTLEMENT TYPE="DRIVER_EXPENSE">
      <VOUCHER_NO>${voucherNo}</VOUCHER_NO>
      <DATE>${dStr}</DATE>
      <TRIP_NO>${tripNo}</TRIP_NO>
      <VEHICLE_NO>${vehNo}</VEHICLE_NO>
      <DRIVER_NAME>${escapeXml(st.driverName || "")}</DRIVER_NAME>
      <DIESEL_EXPENSE>${Number(st.totalDiesel || 0).toFixed(2)}</DIESEL_EXPENSE>
      <TOLL_EXPENSE>${Number(st.tollExpenses || 0).toFixed(2)}</TOLL_EXPENSE>
      <BATTA_EXPENSE>${Number(st.driverBatta || 0).toFixed(2)}</BATTA_EXPENSE>
      <TOTAL_EXPENSE>${Number(st.totalTripExpense || 0).toFixed(2)}</TOTAL_EXPENSE>
      <ADVANCE_GIVEN>${Number(st.driverAdvanceGiven || 0).toFixed(2)}</ADVANCE_GIVEN>
      <NET_REFUND_OR_DUE>${Number(st.netPayableToDriver || 0).toFixed(2)}</NET_REFUND_OR_DUE>
    </SETTLEMENT>`;
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<MARG_ERP_IMPORT VERSION="2.0">
  <HEADER>
    <COMPANY_NAME>${compName}</COMPANY_NAME>
    <VOUCHER_TYPE>TRIP_EXPENSE_SETTLEMENTS</VOUCHER_TYPE>
    <EXPORT_DATE>${formatDisplayDate(new Date())}</EXPORT_DATE>
  </HEADER>
  <TRANSACTIONS>
${itemsXml}
  </TRANSACTIONS>
</MARG_ERP_IMPORT>`;
}

module.exports = {
  formatTallyDate,
  formatDisplayDate,
  generateTallySalesXml,
  generateTallyReceiptsXml,
  generateTallySettlementsXml,
  generateMargSalesXml,
  generateMargReceiptsXml,
  generateMargSettlementsXml,
};
