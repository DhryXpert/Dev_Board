const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const projectRoutes = require("./routes/projectRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const commentRoutes = require("./routes/commentRoutes");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");

dotenv.config();

const app = express();

// Trust Vercel / reverse-proxy headers for accurate rate-limit IP identification
app.set("trust proxy", 1);

// Security Headers
app.use(helmet());

// CORS Allowlist configured via ALLOWED_ORIGINS env var (comma-separated)
const defaultOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "https://devboardfroentend.vercel.app",
];
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
  : defaultOrigins;

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without Origin header (curl, server health checks, native apps)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error(`Origin ${origin} is not allowed by CORS policy`);
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));

// Ensure MongoDB is connected before running route handlers
app.use(async (req, res, next) => {
  if (req.path === "/") return next();
  try {
    await connectDB();
    next();
  } catch (error) {
    error.statusCode = 500;
    next(error);
  }
});

// Health Check Route
app.get("/", (req, res) => {
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  res.json({
    message: "Dev Board API is running...",
    database: states[mongoose.connection.readyState] || "unknown",
  });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/comments", commentRoutes);

// 404 & Centralized Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Server URL: http://localhost:${PORT}`);
    });
  });
}

module.exports = app;
