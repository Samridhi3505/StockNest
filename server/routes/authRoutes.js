
const express = require("express");
const router = express.Router();

const {
  setupAdmin,
  login,
  getMe,
  logout,
  changePassword
} = require("../controllers/authController");

const { requireAuth } = require("../middleware/authMiddleware");

// First-time Admin setup
router.post("/setup-admin", setupAdmin);

// Login
router.post("/login", login);

// Change password
router.post("/change-password", requireAuth, changePassword);

// Current logged-in user
router.get("/me", requireAuth, getMe);

// Logout
router.post("/logout", requireAuth, logout);

module.exports = router;
