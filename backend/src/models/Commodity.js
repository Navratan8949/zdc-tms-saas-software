const mongoose = require("mongoose");

const commoditySchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Commodity name is required"],
      trim: true,
    },
    category: {
      type: String,
      enum: [
        "INDUSTRIAL",
        "FMCG",
        "AGRICULTURE",
        "TEXTILES",
        "ELECTRONICS",
        "CHEMICALS",
        "PHARMACEUTICALS",
        "GENERAL",
      ],
      default: "GENERAL",
      required: true,
    },
    packagingType: {
      type: String,
      enum: [
        "BOXES",
        "BAGS",
        "DRUMS",
        "BUNDLES",
        "ROLLS",
        "PALLETS",
        "CRATES",
        "LOOSE",
        "OTHER",
      ],
      default: "BAGS",
      required: true,
    },
    unitOfMeasure: {
      type: String,
      enum: ["KG", "TON", "QUINTAL", "CBM", "PIECES"],
      default: "KG",
      required: true,
    },
    hsnCode: {
      type: String,
      trim: true,
      default: "",
    },
    isHazardous: {
      type: Boolean,
      default: false,
    },
    standardRatePerUnit: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

commoditySchema.index({ companyId: 1, name: 1 });

module.exports = mongoose.model("Commodity", commoditySchema);

