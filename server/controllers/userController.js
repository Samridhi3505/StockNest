
const db = require("../config/db");
const bcrypt = require("bcryptjs");

const validRoles = ["admin", "floor_manager", "viewer"];

// GET ALL USERS
const getUsers = (req, res) => {
  try {
    const users = db.prepare(`
      SELECT id, username, role, must_change_password, created_at
      FROM users
      ORDER BY id DESC
    `).all();

    res.json({ success: true, users });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({ success: false, message: "Could not fetch users." });
  }
};

// CREATE USER
const createUser = async (req, res) => {
  try {
    const { username, password, role } = req.body;

    if (!username || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Username, password and role are required."
      });
    }

    if (username.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: "Username must contain at least 3 characters."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    if (!["floor_manager", "viewer"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Admin accounts can only be created through the initial setup."
      });
    }

    const existingUser = db.prepare(
      "SELECT id FROM users WHERE username = ?"
    ).get(username.trim());

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This username is already taken."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = db.prepare(`
      INSERT INTO users (
        username,
        password_hash,
        role,
        must_change_password,
        failed_login_attempts
      )
      VALUES (?, ?, ?, 1, 0)
    `).run(username.trim(), passwordHash, role);

    res.status(201).json({
      success: true,
      message: "User created successfully. They must change their password after login.",
      user: {
        id: Number(result.lastInsertRowid),
        username: username.trim(),
        role,
        must_change_password: 1
      }
    });
  } catch (error) {
    console.error("Create user error:", error);
    res.status(500).json({
      success: false,
      message: "Could not create user."
    });
  }
};

// UPDATE USER
const updateUser = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { username, role, password } = req.body;

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    const user = db.prepare(
      "SELECT * FROM users WHERE id = ?"
    ).get(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (username !== undefined && username.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: "Username must contain at least 3 characters."
      });
    }

    if (role !== undefined && !validRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user role."
      });
    }

    if (password !== undefined && password !== "" && password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    // Prevent an Admin from removing their own Admin role.
    if (
      userId === req.session.user.id &&
      role !== undefined &&
      role !== "admin"
    ) {
      return res.status(400).json({
        success: false,
        message: "You cannot remove your own Admin role."
      });
    }

    // Prevent removing or demoting the last Admin.
    if (user.role === "admin" && role && role !== "admin") {
      const adminCount = db.prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"
      ).get().count;

      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: "The last Admin account cannot be demoted."
        });
      }
    }

    const newUsername =
      username !== undefined ? username.trim() : user.username;

    const newRole = role !== undefined ? role : user.role;

    const duplicate = db.prepare(
      "SELECT id FROM users WHERE username = ? AND id != ?"
    ).get(newUsername, userId);

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "This username is already taken."
      });
    }

    if (password && password.trim() !== "") {
      const passwordHash = await bcrypt.hash(password, 12);

      db.prepare(`
        UPDATE users
        SET username = ?,
            role = ?,
            password_hash = ?,
            must_change_password = 1,
            failed_login_attempts = 0,
            locked_until = NULL
        WHERE id = ?
      `).run(newUsername, newRole, passwordHash, userId);
    } else {
      db.prepare(`
        UPDATE users
        SET username = ?, role = ?
        WHERE id = ?
      `).run(newUsername, newRole, userId);
    }

    res.json({
      success: true,
      message: "User updated successfully."
    });
  } catch (error) {
    console.error("Update user error:", error);
    res.status(500).json({
      success: false,
      message: "Could not update user."
    });
  }
};

// DELETE USER
const deleteUser = (req, res) => {
  try {
    const userId = Number(req.params.id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    if (userId === req.session.user.id) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account."
      });
    }

    const user = db.prepare(
      "SELECT id, role FROM users WHERE id = ?"
    ).get(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (user.role === "admin") {
      const adminCount = db.prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"
      ).get().count;

      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: "The last Admin account cannot be deleted."
        });
      }
    }

    db.prepare("DELETE FROM users WHERE id = ?").run(userId);

    res.json({
      success: true,
      message: "User deleted successfully."
    });
  } catch (error) {
    console.error("Delete user error:", error);
    res.status(500).json({
      success: false,
      message: "Could not delete user."
    });
  }
};

module.exports = {
  getUsers,
  createUser,
  updateUser,
  deleteUser
};
