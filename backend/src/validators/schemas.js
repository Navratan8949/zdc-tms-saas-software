const { z } = require("zod");

const loginSchema = z
  .object({
    email: z.string().trim().email("Valid email address is required"),
    password: z.string().min(1, "Password is required"),
  })
  .passthrough();

const updatePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(6, "New password must be at least 6 characters long"),
  })
  .passthrough();

const transshipTripSchema = z
  .object({
    newVehicleNumber: z
      .string()
      .trim()
      .min(4, "Replacement vehicle number is required"),
    reason: z
      .enum(["BREAKDOWN", "TRANSSHIPMENT", "ACCIDENT", "OTHER"])
      .optional(),
    location: z.string().optional(),
    remarks: z.string().optional(),
    newVehicleType: z.string().optional(),
    newDriverName: z.string().optional(),
    newDriverPhone: z.string().optional(),
    newDriverLicense: z.string().optional(),
  })
  .passthrough();

const markAttendanceSchema = z
  .object({
    date: z.string().optional(),
    entries: z
      .array(
        z
          .object({
            userId: z.string().min(1, "Staff userId is required"),
            status: z
              .enum(["PRESENT", "HALF_DAY", "ABSENT", "LEAVE", "HOLIDAY"])
              .optional(),
          })
          .passthrough()
      )
      .min(1, "At least one attendance entry is required"),
  })
  .passthrough();

const applyLeaveSchema = z
  .object({
    leaveType: z.enum(["CASUAL", "SICK", "PAID", "UNPAID"]).optional(),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    reason: z.string().trim().min(2, "Leave reason is required"),
  })
  .passthrough();

module.exports = {
  loginSchema,
  updatePasswordSchema,
  transshipTripSchema,
  markAttendanceSchema,
  applyLeaveSchema,
};

