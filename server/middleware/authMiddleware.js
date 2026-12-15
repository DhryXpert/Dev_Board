const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Middleware to verify JWT and protect routes
const protect = async (req, res, next) => {
  let token;

  // Check for "Bearer <token>" in the Authorization header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      // Extract token from header
      token = req.headers.authorization.split(" ")[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Attach user to req object (excluding password)
      req.user = await User.findById(decoded.id).select("-password");

      if (!req.user) {
        return res.status(401).json({ message: "User not found with this token" });
      }

      next();
    } catch (error) {
      return res.status(401).json({ message: "Not authorized, token failed" });
    }
  }

  if (!token) {
    return res.status(401).json({ message: "Not authorized, no token provided" });
  }
};

// Middleware to restrict write routes by user role
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    const role = req.user?.role || "developer";
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({
        message: `Role '${role}' is not permitted to perform this action`,
      });
    }
    next();
  };
};

module.exports = { protect, authorizeRoles };

