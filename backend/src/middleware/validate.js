/**
 * Reusable Zod validation middleware for Express routes.
 * Validates req.body (or target property) and returns clean 400 validation errors.
 */
const validate = (schema, target = "body") => (req, res, next) => {
  const result = schema.safeParse(req[target]);
  if (!result.success) {
    const issues = result.error.issues || [];
    const firstMsg = issues[0]?.message || "Validation failed";
    return res.status(400).json({
      success: false,
      message: firstMsg,
      errors: issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      })),
    });
  }
  req[target] = result.data;
  next();
};

module.exports = validate;

