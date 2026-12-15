const mongoose = require("mongoose");

const rateLineSchema = new mongoose.Schema({
  originCity: {
    type: String,
    required: [true, "Origin city is required"],
    trim: true,
    uppercase: true,
  },
  destinationCity: {
    type: String,
    required: [true, "Destination city is required"],
    trim: true,
    uppercase: true,
  },
  commodityId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Commodity",
    default: null,
  },
  commodityName: {
    type: String,
    default: "All Commodities / General",
    trim: true,
  },
  rateBasis: {
    type: String,
    enum: ["PER_KG", "PER_QUINTAL", "PER_TON", "PER_PACKAGE", "FTL_FIXED"],
    default: "PER_KG",
    required: true,
  },
  baseRate: {
    type: Number,
    required: [true, "Base rate is required"],
    min: 0,
    default: 0,
  },
  minChargeWeightKg: {
    type: Number,
    default: 0,
    min: 0,
  },
  minFreightAmount: {
    type: Number,
    default: 0,
    min: 0,
  },
  hamaliPerPkg: {
    type: Number,
    default: 0,
    min: 0,
  },
  doorDeliveryFixed: {
    type: Number,
    default: 0,
    min: 0,
  },
  transitDaysSla: {
    type: Number,
    default: 2,
    min: 1,
  },
  notes: {
    type: String,
    default: "",
    trim: true,
  },
});

const rateContractSchema = new mongoose.Schema(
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
      default: null,
      index: true,
    },
    contractNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    partyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Party",
      required: [true, "Billing client / Party is required"],
      index: true,
    },
    contractTitle: {
      type: String,
      required: [true, "Contract title is required"],
      trim: true,
    },
    validFrom: {
      type: Date,
      required: [true, "Effective start date is required"],
      index: true,
    },
    validTo: {
      type: Date,
      required: [true, "Contract expiration date is required"],
      index: true,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "EXPIRED", "DRAFT", "TERMINATED"],
      default: "ACTIVE",
      index: true,
    },
    defaultPaymentMode: {
      type: String,
      enum: ["PAID", "TO-PAY", "TBB"],
      default: "TBB",
    },
    fuelSurchargePercent: {
      type: Number,
      default: 0,
      min: 0,
    },
    stationaryCharge: {
      type: Number,
      default: 50,
      min: 0,
    },
    rates: [rateLineSchema],
    termsAndConditions: {
      type: String,
      default:
        "1. Rates are inclusive of all highway tolls unless specified otherwise.\n2. Standard payment terms as per agreed credit days from invoice date.\n3. Free loading and unloading time: 6 hours for PTL, 24 hours for FTL.\n4. Carriage strictly subject to Carriage by Road Act 2007 conditions.",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

rateContractSchema.index({ companyId: 1, partyId: 1, status: 1 });
rateContractSchema.index({ companyId: 1, contractNumber: 1 });

module.exports = mongoose.model("RateContract", rateContractSchema);

