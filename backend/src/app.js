const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const path = require("path");
const errorHandler = require("./middleware/error");
const { apiLimiter } = require("./middleware/rateLimiter");

const app = express();

// Trust reverse proxy (Nginx) for accurate client IP in rate limiters
app.set("trust proxy", 1);

// Allowed CORS origins (supports comma-separated CLIENT_URL)
const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

// Security & Core Middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / curl requests with no Origin header
      if (!origin) return callback(null, true);
      if (process.env.NODE_ENV !== "production") {
        if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
      } else if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS policy: Origin ${origin} is not allowed`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));
app.use(cookieParser());
app.use(compression());
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

// Global API rate limiter
app.use("/api/v1", apiLimiter);

// Static file serving for uploaded logos, avatars, documents (with 7d cache)
app.use("/uploads", express.static(path.join(__dirname, "../uploads"), { maxAge: "7d" }));

// Health Check Endpoint
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "TMS SaaS Platform API",
    phase: "Phase 1: SaaS Foundation & Phase 2: Core Transport Operations",
    timestamp: new Date().toISOString(),
  });
});

// Mount Routes (Phase 1 & Phase 2)
app.use("/api/v1/auth", require("./routes/auth.routes"));
app.use("/api/v1/super-admin", require("./routes/superadmin.routes"));
app.use("/api/v1/tenants", require("./routes/tenant.routes"));
app.use("/api/v1/branches", require("./routes/branch.routes"));
app.use("/api/v1/users", require("./routes/user.routes"));
app.use("/api/v1/upload", require("./routes/upload.routes"));

// Transport Masters & Operations (Phase 2 & Fleet)
app.use("/api/v1/parties", require("./routes/party.routes"));
app.use("/api/v1/brokers", require("./routes/broker.routes"));
app.use("/api/v1/rate-contracts", require("./routes/rateContract.routes"));
app.use("/api/v1/quotations", require("./routes/quotation.routes"));
app.use("/api/v1/commodities", require("./routes/commodity.routes"));
app.use("/api/v1/routes", require("./routes/route.routes"));
app.use("/api/v1/vehicles", require("./routes/vehicle.routes"));
app.use("/api/v1/drivers", require("./routes/driver.routes"));
app.use("/api/v1/bookings", require("./routes/booking.routes"));
app.use("/api/v1/lrs", require("./routes/lr.routes"));
app.use("/api/v1/trips", require("./routes/trip.routes"));

// Finance, Invoicing & Settlements (Phase 3)
app.use("/api/v1/invoices", require("./routes/invoice.routes"));
app.use("/api/v1/receipts", require("./routes/receipt.routes"));
app.use("/api/v1/settlements", require("./routes/tripSettlement.routes"));
app.use("/api/v1/claims", require("./routes/claim.routes"));
app.use("/api/v1/driver-payroll", require("./routes/driverPayroll.routes"));
app.use("/api/v1/staff-hr", require("./routes/staffHr.routes"));

// Fleet Intelligence, Fuel & Maintenance (Phase 4 & Phase 6)
app.use("/api/v1/fuel", require("./routes/fuel.routes"));
app.use("/api/v1/maintenance", require("./routes/maintenance.routes"));
app.use("/api/v1/tires", require("./routes/tire.routes"));
app.use("/api/v1/inventory", require("./routes/inventory.routes"));

// Expenses & Petty Cash (Trip & Office)
app.use("/api/v1/expenses", require("./routes/officeExpense.routes"));
app.use("/api/v1/loans", require("./routes/loan.routes"));

// Public Consignment Tracking
app.use("/api/v1/tracking", require("./routes/tracking.routes"));

// Mobile Driver Highway Portal
app.use("/api/v1/driver-portal", require("./routes/driverPortal.routes"));

// Financial Reports & CA Tax Export
app.use("/api/v1/reports", require("./routes/report.routes"));

// Operational Alerts & Notification Radar
app.use("/api/v1/notifications", require("./routes/notification.routes"));

// Smart Global Search (Cmd+K)
app.use("/api/v1/search", require("./routes/search.routes"));

// Labour & Hamal Workers (Non-Login Daily/Monthly Wage Staff)
app.use("/api/v1/labour", require("./routes/labour.routes"));

// E-Way Bill Validity & Part-B Radar
app.use("/api/v1/eway-bills", require("./routes/ewayBill.routes"));

// Detention / Halting & Demurrage Tracker
app.use("/api/v1/detention", require("./routes/detention.routes"));

// GST Credit & Debit Notes
app.use("/api/v1/notes", require("./routes/creditDebitNote.routes"));

// Branch Daily Cashbook (Galla / Cash-in-Hand)
app.use("/api/v1/cashbook", require("./routes/cashbook.routes"));

// GST Credit & Debit Notes
app.use("/api/v1/notes", require("./routes/creditDebitNote.routes"));

// Branch Daily Cashbook (Galla / Cash-in-Hand)
app.use("/api/v1/cashbook", require("./routes/cashbook.routes"));

// GPS Telematics & FASTag Electronic Toll Engine
app.use("/api/v1/telematics", require("./routes/telematics.routes"));
app.use("/api/v1/fastag", require("./routes/fastag.routes"));

// Corporate Client Self-Service Portal
app.use("/api/v1/client-portal", require("./routes/clientPortal.routes"));

// Market Truck Supplier / Vendor Self-Service Portal
app.use("/api/v1/vendor-portal", require("./routes/vendorPortal.routes"));

// GSTIN Verification (Free Checksum + State + Live Eko EPS API)
app.use("/api/v1/gst", require("./routes/gst.routes"));

// 404 Not Found Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API Route not found: ${req.originalUrl}`,
  });
});

// Centralized Error Handler Middleware
app.use(errorHandler);

module.exports = app;
