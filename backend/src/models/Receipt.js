const mongoose = require("mongoose");

const receiptInvoiceAllocationSchema = new mongoose.Schema({
  invoiceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Invoice",
    required: true,
  },
  invoiceNumber: { type: String, required: true },
  allocatedAmount: { type: Number, required: true, default: 0 },
  tdsAllocated: { type: Number, default: 0 },
});

const receiptSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      required: true,
      index: true,
    },
    receiptNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    receiptDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Party",
      required: true,
      index: true,
    },
    customerSnapshot: {
      name: { type: String, required: true },
      phone: { type: String, default: "" },
      gstin: { type: String, default: "" },
    },
    paymentMode: {
      type: String,
      enum: ["NEFT", "RTGS", "IMPS", "CHEQUE", "CASH", "UPI"],
      default: "NEFT",
      required: true,
    },
    transactionReference: {
      type: String,
      trim: true,
      default: "", // UTR #, Cheque #, or UPI Ref
    },
    bankName: {
      type: String,
      trim: true,
      default: "",
    },
    chequeDate: {
      type: Date,
      default: null,
    },
    clearingDate: {
      type: Date,
      default: null,
    },
    amountReceived: {
      type: Number,
      required: true,
      min: 0,
    },
    tdsAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    tdsSection: {
      type: String,
      default: "194C",
    },
    totalSettledAmount: {
      type: Number,
      required: true,
      default: 0, // amountReceived + tdsAmount
    },
    allocatedInvoices: [receiptInvoiceAllocationSchema],
    unallocatedBalance: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "CANCELLED"],
      default: "ACTIVE",
      index: true,
    },
    cancellationReason: {
      type: String,
      default: "",
    },
    remarks: {
      type: String,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

receiptSchema.index({ companyId: 1, branchId: 1, receiptDate: -1 });
receiptSchema.index({ companyId: 1, receiptNumber: 1 }, { unique: true });
receiptSchema.index({ companyId: 1, customerId: 1 });

module.exports = mongoose.model("Receipt", receiptSchema);

