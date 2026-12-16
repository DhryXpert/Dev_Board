const express = require("express");
const router = express.Router();
const {
  registerUser,
  loginUser,
  getUserInfo,
} = require("../controllers/authcontroller");
const { protect } = require("../middleware/authMiddleware");
const { validateBody } = require("../middleware/validateMiddleware");
const { authRateLimiter } = require("../middleware/rateLimitMiddleware");
const { registerSchema, loginSchema } = require("../validators/schemas");

// Public routes (rate-limited & schema-validated)
router.post("/register", authRateLimiter, validateBody(registerSchema), registerUser);
router.post("/login", authRateLimiter, validateBody(loginSchema), loginUser);

// Protected routes (require valid JWT)
router.get("/me", protect, getUserInfo);

module.exports = router;

