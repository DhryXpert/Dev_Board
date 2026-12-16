const mongoose = require("mongoose");

/**
 * Validates that every specified route parameter is a valid MongoDB ObjectId.
 */
const validateObjectIds = (...paramNames) => {
  return (req, res, next) => {
    for (const param of paramNames) {
      const value = req.params[param];
      if (!value || !mongoose.Types.ObjectId.isValid(value)) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${param} format`,
        });
      }
    }
    next();
  };
};

const formatZodIssues = (issues) =>
  issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));

/**
 * Validates req.body against a Zod schema and replaces req.body with parsed output.
 */
const validateBody = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const errors = formatZodIssues(result.error.issues);
      return res.status(400).json({
        success: false,
        message: errors[0]?.message || "Validation failed",
        errors,
      });
    }
    req.body = result.data;
    next();
  };
};

/**
 * Validates req.query against a Zod schema.
 */
const validateQuery = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse(req.query ?? {});
    if (!result.success) {
      const errors = formatZodIssues(result.error.issues);
      return res.status(400).json({
        success: false,
        message: errors[0]?.message || "Invalid query parameters",
        errors,
      });
    }
    req.validatedQuery = result.data;
    next();
  };
};

module.exports = {
  validateObjectIds,
  validateBody,
  validateQuery,
};
