const jwt = require("jsonwebtoken");

let warnedMissingSecret = false;

/**
 * Retrieve and validate JWT_SECRET from environment variables.
 * - Development: logs a clear warning if missing (no hardcoded fallback).
 * - Production: throws an error if missing or shorter than 32 characters.
 */
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === "production";

  if (!secret || !secret.trim()) {
    if (isProduction) {
      throw new Error(
        "FATAL: JWT_SECRET environment variable is required in production."
      );
    }
    if (!warnedMissingSecret) {
      console.warn(
        "⚠️ WARNING: JWT_SECRET is missing in environment variables. Set JWT_SECRET in backend/.env."
      );
      warnedMissingSecret = true;
    }
    return undefined;
  }

  if (isProduction && secret.length < 32) {
    throw new Error(
      "FATAL: JWT_SECRET must be at least 32 characters long in production."
    );
  }

  return secret;
};

const generateToken = (payload) => {
  const secret = getJwtSecret();
  if (!secret) {
    throw new Error("Cannot sign JWT: JWT_SECRET is not configured.");
  }
  return jwt.sign(payload, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

const sendTokenResponse = (user, statusCode, res, message = "Success") => {
  const tokenPayload = {
    id: user._id,
    role: user.role,
    companyId: user.companyId,
  };

  const token = generateToken(tokenPayload);

  const cookieOptions = {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  };

  // Exclude password from output
  const userData = {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    companyId: user.companyId,
    branchIds: user.branchIds,
    permissions: user.permissions,
  };

  res
    .status(statusCode)
    .cookie("token", token, cookieOptions)
    .json({
      success: true,
      message,
      token,
      user: userData,
    });
};

module.exports = { getJwtSecret, generateToken, sendTokenResponse };
