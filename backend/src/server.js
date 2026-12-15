require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");
const { startCronJobs } = require("./utils/cronJobs");
const { getJwtSecret } = require("./utils/token");

// Validate critical security configuration before starting the server
try {
  getJwtSecret();
} catch (err) {
  console.error(`❌ ${err.message}`);
  process.exit(1);
}

const PORT = process.env.PORT || 5001;

connectDB().then(() => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`===============================================`);
    console.log(`🚀 TMS SaaS Backend Server Running on Port ${PORT}`);
    console.log(`🌐 Health Check: http://localhost:${PORT}/api/v1/health`);
    console.log(`===============================================`);
  });

  // Start daily cron jobs after DB connects
  startCronJobs();
});
