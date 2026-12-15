const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const { getJwtSecret, generateToken } = require("../src/utils/token");
const { deleteUploadedFileIfChanged } = require("../src/utils/fileCleanup");
const validate = require("../src/middleware/validate");
const { checkBranchAccess } = require("../src/middleware/tenant");
const { checkPermission } = require("../src/middleware/role");
const {
  loginSchema,
  transshipTripSchema,
  markAttendanceSchema,
  applyLeaveSchema,
} = require("../src/validators/schemas");
const { getFiscalSuffix } = require("../src/utils/documentNumber");

test("JWT Secret validation: throws in production if missing or < 32 chars", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;

  try {
    process.env.NODE_ENV = "production";
    process.env.JWT_SECRET = "";
    assert.throws(
      () => getJwtSecret(),
      /JWT_SECRET environment variable is required/,
    );

    process.env.JWT_SECRET = "too_short_secret";
    assert.throws(() => getJwtSecret(), /at least 32 characters/);

    process.env.JWT_SECRET =
      "a_strong_production_secret_with_at_least_32_characters";
    assert.equal(
      getJwtSecret(),
      "a_strong_production_secret_with_at_least_32_characters",
    );
  } finally {
    process.env.NODE_ENV = prevEnv;
    process.env.JWT_SECRET = prevSecret;
  }
});

test("generateToken signs JWT when valid secret is configured", () => {
  const prevSecret = process.env.JWT_SECRET;
  try {
    process.env.JWT_SECRET = "test_secret_at_least_32_characters_long_12345";
    const token = generateToken({ id: "user123", role: "COMPANY_ADMIN" });
    assert.equal(typeof token, "string");
    assert.equal(token.split(".").length, 3);
  } finally {
    process.env.JWT_SECRET = prevSecret;
  }
});

test("Zod validate middleware rejects invalid login payload with 400", () => {
  const req = { body: { email: "not-an-email", password: "" } };
  let statusCode = null;
  let jsonBody = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      jsonBody = payload;
    },
  };
  let nextCalled = false;
  validate(loginSchema)(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 400);
  assert.equal(jsonBody.success, false);
  assert.ok(Array.isArray(jsonBody.errors) && jsonBody.errors.length >= 1);
});

test("Zod validate middleware passes valid transshipment, attendance & leave payloads", () => {
  const cases = [
    [
      transshipTripSchema,
      { newVehicleNumber: "RJ14-GC-9988", reason: "BREAKDOWN" },
    ],
    [markAttendanceSchema, { entries: [{ userId: "u1", status: "PRESENT" }] }],
    [
      applyLeaveSchema,
      { startDate: "2026-12-01", endDate: "2026-12-02", reason: "Medical" },
    ],
  ];

  for (const [schema, body] of cases) {
    const req = { body };
    let nextCalled = false;
    const res = {
      status() {
        return this;
      },
      json() {},
    };
    validate(schema)(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
  }
});

test("Express app /api/v1/health returns 200 with rate-limit headers", async () => {
  const app = require("../src/app");
  await new Promise((resolve, reject) => {
    const srv = app.listen(0, () => {
      const { port } = srv.address();
      http.get(`http://127.0.0.1:${port}/api/v1/health`, (res) => {
        try {
          assert.equal(res.statusCode, 200);
          assert.ok(res.headers["ratelimit-limit"]);
          srv.close(resolve);
        } catch (err) {
          srv.close(() => reject(err));
        }
      });
    });
  });
});

test("deleteUploadedFileIfChanged deletes replaced local upload and blocks path traversal", () => {
  const uploadsDir = path.resolve(__dirname, "../uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });
  const testFile = path.join(uploadsDir, "test-old-avatar-cleanup.png");
  fs.writeFileSync(testFile, "dummy");

  // Same URL -> should NOT delete
  assert.equal(
    deleteUploadedFileIfChanged(
      "http://localhost:5001/uploads/test-old-avatar-cleanup.png",
      "http://localhost:5001/uploads/test-old-avatar-cleanup.png",
    ),
    false,
  );
  assert.equal(fs.existsSync(testFile), true);

  // Path traversal attempt -> blocked
  assert.equal(
    deleteUploadedFileIfChanged("/uploads/../package.json", "/uploads/new.png"),
    false,
  );

  // Replaced URL -> deletes old file
  assert.equal(
    deleteUploadedFileIfChanged(
      "http://localhost:5001/uploads/test-old-avatar-cleanup.png",
      "http://localhost:5001/uploads/new-avatar.png",
    ),
    true,
  );
  assert.equal(fs.existsSync(testFile), false);
});

test("branch access blocks staff assigned outside the requested branch", () => {
  const req = {
    user: { role: "BRANCH_MANAGER" },
    branchIds: ["branch-a"],
    params: {},
    body: { branchId: "branch-b" },
    query: {},
    headers: {},
  };
  let statusCode = null;
  let nextCalled = false;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {},
  };
  checkBranchAccess(req, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 403);
});

test("custom permissions replace defaults and reject missing pages", () => {
  const req = { user: { role: "BOOKING_OPERATOR", permissions: ["lrs"] } };
  let statusCode = null;
  let nextCalled = false;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {},
  };
  checkPermission("bookings")(req, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 403);
});

test("document numbering uses Indian financial-year suffix", () => {
  assert.equal(getFiscalSuffix(new Date("2026-03-31T12:00:00Z")), "/25-26");
  assert.equal(getFiscalSuffix(new Date("2026-04-01T12:00:00Z")), "/26-27");
  assert.equal(getFiscalSuffix(new Date("2026-12-08T12:00:00Z")), "/26-27");
});
