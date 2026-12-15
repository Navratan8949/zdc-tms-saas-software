const mongoose = require("mongoose");

const dieselExpenseItemSchema = new mongoose.Schema({
  slipNumber: { type: String, default: "" },
  fuelStation: { type: String, default: "" },
  liters: { type: Number, default: 0 },
  ratePerLiter: { type: Number, default: 0 },
  amount: { type: Number, required: true, default: 0 },
  paymentMode: {
    type: String,
    enum: ["CASH", "PETRO_CARD", "COMPANY_CREDIT"],
    default: "CASH",
  },
});

const tripSettlementSchema = new mongoose.Schema(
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
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      required: true,
      index: true,
    },
    tripNumber: {
      type: String,
      required: true,
    },
    settlementNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    settlementDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    settlementType: {
      type: String,
      enum: ["DRIVER_EXPENSE", "BROKER_HIRE"],
      default: "DRIVER_EXPENSE",
    },
    vehicleNumber: {
      type: String,
      default: "",
    },
    driverName: {
      type: String,
      default: "",
    },
    brokerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Broker",
      default: null,
      index: true,
    },
    brokerDetails: {
      brokerName: { type: String, default: "" },
      brokerPhone: { type: String, default: "" },
      brokerPan: { type: String, default: "" },
      agreedFreight: { type: Number, default: 0 },
      advanceDeducted: { type: Number, default: 0 },
      dieselDeducted: { type: Number, default: 0 },
      tollOrOtherDeducted: { type: Number, default: 0 },
      shortageClaimDeducted: { type: Number, default: 0 },
      lateDeliveryPenaltyDeducted: { type: Number, default: 0 },
      tdsRate: { type: Number, default: 0 },
      tdsDeducted: { type: Number, default: 0 },
      netPayableToBroker: { type: Number, default: 0 },
      paymentMode: {
        type: String,
        enum: ["NEFT_RTGS", "CHEQUE", "CASH", "UPI"],
        default: "NEFT_RTGS",
      },
      paymentReference: { type: String, default: "" },
    },
    driverAdvanceGiven: {
      type: Number,
      default: 0,
    },
    dieselExpenses: [dieselExpenseItemSchema],
    totalDiesel: {
      type: Number,
      default: 0,
    },
    tollExpenses: {
      type: Number,
      default: 0,
    },
    driverBatta: {
      type: Number,
      default: 0,
    },
    loadingUnloading: {
      type: Number,
      default: 0,
    },
    otherExpenses: {
      type: Number,
      default: 0,
    },
    totalTripExpense: {
      type: Number,
      required: true,
      default: 0,
    },
    netPayableToDriver: {
      type: Number,
      required: true,
      default: 0, // driverAdvanceGiven - totalTripExpense (negative means driver pays back, positive means company owes driver)
    },
    settlementStatus: {
      type: String,
      enum: ["DRAFT", "SETTLED", "CANCELLED"],
      default: "SETTLED",
      index: true,
    },
    remarks: {
      type: String,
      default: "",
    },
    cancellationReason: {
      type: String,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

tripSettlementSchema.index({ companyId: 1, branchId: 1, settlementDate: -1 });
tripSettlementSchema.index(
  { companyId: 1, settlementNumber: 1 },
  { unique: true },
);
tripSettlementSchema.index(
  { companyId: 1, tripId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      settlementStatus: { $in: ["DRAFT", "SETTLED"] },
    },
  },
);
tripSettlementSchema.index({ companyId: 1, brokerId: 1, settlementDate: -1 });

module.exports = mongoose.model("TripSettlement", tripSettlementSchema);
