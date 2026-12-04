
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const session = require("express-session");

const db = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const stockRoutes = require("./routes/stockRoutes");
const warehouseRoutes = require("./routes/warehouseRoutes");
const historyRoutes = require("./routes/historyRoutes");

const {
  notFound,
  errorHandler
} = require("./middleware/errorMiddleware");

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 5000;

// =====================================
// 1. DATABASE CONNECTION
// =====================================

try {
  db.prepare("SELECT 1 AS ok").get();
  console.log("SQLite database connected successfully!");
} catch (error) {
  console.error("Database connection failed:", error);
  process.exit(1);
}

// =====================================
// 2. SESSION SECRET VALIDATION
// =====================================

if (
  process.env.NODE_ENV === "production" &&
  !process.env.SESSION_SECRET
) {
  console.error("SESSION_SECRET must be configured in production.");
  process.exit(1);
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || "development-secret-change-this";

if (!process.env.SESSION_SECRET) {
  console.warn(
    "WARNING: Using development session secret. Configure SESSION_SECRET in .env."
  );
}

// =====================================
// 3. MIDDLEWARE
// =====================================

const allowedOrigins = [
  "http://localhost:5173",
  "https://stocknest-1-hy7d.onrender.com"
];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// =====================================
// 4. SESSION CONFIGURATION
// =====================================

app.use(session({
  name: "warehouse.sid",
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
 cookie: {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 15 * 60 * 1000
}
}));

// =====================================
// 5. BASIC ROUTES
// =====================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Warehouse Stock Locator API is running!"
  });
});

app.get("/api/health", (req, res) => {
  try {
    const result = db.prepare("SELECT 1 AS ok").get();

    res.json({
      success: true,
      server: "healthy",
      database: result.ok === 1 ? "connected" : "unavailable"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      server: "healthy",
      database: "unavailable",
      message: "Database health check failed."
    });
  }
});


// =====================================
// 6. API ROUTES
// =====================================

// DEBUG: Check whether authentication requests reach this server
app.use("/api/auth", (req, res, next) => {
  console.log("AUTH REQUEST RECEIVED:", req.method, req.originalUrl);
  next();
});

app.use("/api/auth", authRoutes);

app.use("/api/users", userRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/stock", stockRoutes);
app.use("/api/warehouse", warehouseRoutes);
app.use("/api/history", historyRoutes);

// =====================================
// 7. ERROR HANDLING
// =====================================

app.use(notFound);
app.use(errorHandler);

// =====================================
// 8. START SERVER
// =====================================

app.listen(PORT, () => {
  console.log("------------------------------------");
  console.log("Warehouse Stock Locator Backend");
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/api/health`);
  console.log("------------------------------------");
});
