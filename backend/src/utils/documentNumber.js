const mongoose = require("mongoose");
const Branch = require("../models/Branch");
const NumberingSeries = require("../models/NumberingSeries");

function getFiscalSuffix(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  return `/${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
}

async function getNextDocumentNumber({
  companyId,
  branchId,
  docType,
  prefixLabel,
  session,
}) {
  const branch = await Branch.findOne({ _id: branchId, companyId })
    .session(session || null)
    .select("branchCode");
  const prefix = `${branch?.branchCode || "BR"}/${prefixLabel || docType}/`;
  const suffix = getFiscalSuffix();

  const series = await NumberingSeries.findOneAndUpdate(
    { companyId, branchId, docType },
    {
      $setOnInsert: {
        companyId,
        branchId,
        docType,
        prefix,
        suffix,
        paddingLength: 4,
        currentNumber: 0,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
      setDefaultsOnInsert: true,
      session,
    },
  );

  const updated = await NumberingSeries.findOneAndUpdate(
    { _id: series._id, companyId, branchId, docType },
    { $inc: { currentNumber: 1 }, $set: { prefix, suffix } },
    { returnDocument: "after", session },
  );

  const number = String(updated.currentNumber).padStart(
    updated.paddingLength || 4,
    "0",
  );
  return `${updated.prefix}${number}${updated.suffix || ""}`;
}

async function withTransaction(work) {
  if (!mongoose.connection?.client) {
    throw Object.assign(
      new Error("MongoDB transaction client is unavailable."),
      { statusCode: 503 },
    );
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { getFiscalSuffix, getNextDocumentNumber, withTransaction };
