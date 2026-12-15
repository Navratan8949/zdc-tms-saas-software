const mongoose = require("mongoose");

const quotationItemSchema = new mongoose.Schema({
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
  vehicleType: {
    type: String,
    default: "32 Ft Multi-Axle Container (14-18 Ton)",
    trim: true,
  },
  commodityName: {
    type: String,
    default: "General Cargo / Industrial Goods",
    trim: true,
  },
  billingBasis: {
    type: String,
    enum: ["PER_KG", "PER_TON", "PER_TRIP_FTL", "PER_PACKAGE", "PER_QUINTAL"],
    default: "PER_KG",
  },
  baseRate: {
    type: Number,
    required: [true, "Base rate is required"],
    min: 0,
    default: 0,
  },
  transitDaysSla: {
    type: Number,
    default: 2,
    min: 0,
  },
  freeDetentionHours: {
    type: Number,
    default: 24,
    min: 0,
  },
  detentionRatePerDay: {
    type: Number,
    default: 2000,
    min: 0,
  },
  hamaliCharges: {
    type: Number,
    default: 0,
  },
  doorDeliveryCharges: {
    type: Number,
    default: 0,
  },
  notes: {
    type: String,
    default: "",
  },
});

const quotationSchema = new mongoose.Schema(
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
    quotationNumber: {
      type: String,
      required: true,
      trim: true,
    },
    quotationDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    validUntil: {
      type: Date,
      required: true,
      index: true,
    },
    isTender: {
      type: Boolean,
      default: false,
      index: true,
    },
    tenderDetails: {
      tenderRefNumber: { type: String, default: "", trim: true },
      bidSubmissionDeadline: { type: Date, default: null },
      securityDepositEmd: { type: Number, default: 0 },
      authorityName: { type: String, default: "" },
    },
    customerDetails: {
      partyId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Party",
        default: null,
        index: true,
      },
      customerName: {
        type: String,
        required: [true, "Customer name is required"],
        trim: true,
      },
      contactPerson: { type: String, default: "", trim: true },
      phone: { type: String, default: "", trim: true },
      email: { type: String, default: "", trim: true },
      gstin: { type: String, default: "", trim: true, uppercase: true },
      address: { type: String, default: "" },
    },
    rateItems: [quotationItemSchema],
    commercialTerms: {
      paymentTerms: {
        type: String,
        enum: [
          "CREDIT_30_DAYS",
          "CREDIT_15_DAYS",
          "CREDIT_45_DAYS",
          "ADVANCE_50_BALANCE_POD",
          "IMMEDIATE_ON_SUBMISSION",
          "TO_PAY_ON_DELIVERY",
        ],
        default: "CREDIT_30_DAYS",
      },
      loadingBy: {
        type: String,
        enum: ["SHIPPER", "TRANSPORTER", "MUTUAL"],
        default: "SHIPPER",
      },
      unloadingBy: {
        type: String,
        enum: ["RECEIVER", "TRANSPORTER", "MUTUAL"],
        default: "RECEIVER",
      },
      tollChargesIncluded: {
        type: Boolean,
        default: true,
      },
      gstApplicability: {
        type: String,
        enum: ["RCM_5PCT", "FORWARD_CHARGE_12PCT", "EXEMPT"],
        default: "RCM_5PCT",
      },
      validityDays: {
        type: Number,
        default: 30,
      },
      specialTerms: {
        type: String,
        default: "Standard Road Transporters Association guidelines apply. Transit insurance to be covered by Consignor unless specifically agreed in writing.",
      },
    },
    status: {
      type: String,
      enum: ["DRAFT", "SENT_TO_CLIENT", "APPROVED_ACCEPTED", "REJECTED", "EXPIRED", "CONVERTED"],
      default: "DRAFT",
      index: true,
    },
    revisionNumber: {
      type: Number,
      default: 0,
    },
    convertedToContractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RateContract",
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

quotationSchema.index({ companyId: 1, quotationNumber: 1 }, { unique: true });
quotationSchema.index({ companyId: 1, status: 1 });
quotationSchema.index({ companyId: 1, "customerDetails.customerName": 1 });

module.exports = mongoose.model("Quotation", quotationSchema);

