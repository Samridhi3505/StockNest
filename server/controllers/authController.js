
const db = require("../config/db");
const bcrypt = require("bcryptjs");

// ==========================================
// FIRST-TIME ADMIN REGISTRATION
// ==========================================
exports.setupAdmin = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required."
      });
    }

    if (username.trim().length < 3 || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Username must have at least 3 characters and password at least 8 characters."
      });
    }

    const existingUsers = db.prepare(
      "SELECT COUNT(*) AS count FROM users"
    ).get();

    if (existingUsers.count > 0) {
      return res.status(403).json({
        success: false,
        message: "Admin setup has already been completed."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = db.prepare(`
      INSERT INTO users (
        username,
        password_hash,
        role,
        must_change_password
      )
      VALUES (?, ?, 'admin', 0)
    `).run(username.trim(), passwordHash);

    req.session.user = {
      id: Number(result.lastInsertRowid),
      username: username.trim(),
      role: "admin",
      mustChangePassword: false
    };

    req.session.lastActivity = Date.now();

    req.session.save((error) => {
      if (error) return next(error);

      res.status(201).json({
        success: true,
        message: "Admin account created successfully.",
        user: req.session.user
      });
    });

  } catch (error) {
    next(error);
  }
};


// ==========================================
// LOGIN
// ==========================================
exports.login = async (req, res, next) => {
    console.log("LOGIN ROUTE HIT:", req.method, req.originalUrl);
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required."
      });
    }

    const user = db.prepare(
      "SELECT * FROM users WHERE username = ?"
    ).get(username.trim());

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password."
      });
    }

    // Check account lock
    if (user.locked_until && Date.now() < user.locked_until) {
      return res.status(423).json({
        success: false,
        message: "Account locked. Try again after one minute."
      });
    }

    // Reset expired lock
    if (user.locked_until && Date.now() >= user.locked_until) {
      db.prepare(`
        UPDATE users
        SET failed_login_attempts = 0,
            locked_until = NULL
        WHERE id = ?
      `).run(user.id);

      user.failed_login_attempts = 0;
    }

    // Verify password
    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatches) {
      const attempts = (user.failed_login_attempts || 0) + 1;

      const lockedUntil =
        attempts >= 5
          ? Date.now() + 60 * 1000
          : null;

      db.prepare(`
        UPDATE users
        SET failed_login_attempts = ?,
            locked_until = ?
        WHERE id = ?
      `).run(attempts, lockedUntil, user.id);

      return res.status(401).json({
        success: false,
        message: attempts >= 5
          ? "Five incorrect attempts. Account locked for one minute."
          : `Invalid username or password. ${5 - attempts} attempts remaining.`
      });
    }

    // Reset failed attempts after successful login
    db.prepare(`
      UPDATE users
      SET failed_login_attempts = 0,
          locked_until = NULL
      WHERE id = ?
    `).run(user.id);

    // Create session
    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password)
    };

    req.session.lastActivity = Date.now();

    // Save session before responding
    req.session.save((error) => {
      if (error) return next(error);

      res.json({
        success: true,
        message: "Login successful.",
        user: req.session.user
      });
    });

  } catch (error) {
    next(error);
  }
};


// ==========================================
// GET CURRENT LOGGED-IN USER
// ==========================================
exports.getMe = (req, res) => {
  res.json({
    success: true,
    user: req.session.user
  });
};


// ==========================================
// CHANGE PASSWORD
// ==========================================
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required."
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must contain at least 8 characters."
      });
    }

    const user = db.prepare(
      "SELECT * FROM users WHERE id = ?"
    ).get(req.session.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    // Verify current password
    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update database
    db.prepare(`
      UPDATE users
      SET password_hash = ?,
          must_change_password = 0
      WHERE id = ?
    `).run(passwordHash, user.id);

    // Update session
    req.session.user.mustChangePassword = false;
    req.session.lastActivity = Date.now();

    req.session.save((error) => {
      if (error) return next(error);

      res.json({
        success: true,
        message: "Password changed successfully."
      });
    });

  } catch (error) {
    next(error);
  }
};


// ==========================================
// LOGOUT
// ==========================================
exports.logout = (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);

    res.clearCookie("warehouse.sid", {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax"
});
    res.json({
      success: true,
      message: "Logged out successfully."
    });
  });
};
