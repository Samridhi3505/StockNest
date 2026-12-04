
const express = require("express");
const router = express.Router();

const {
  getUsers,
  createUser,
  updateUser,
  deleteUser
} = require("../controllers/userController");

const {
  requireAuth,
  requirePasswordChanged
} = require("../middleware/authMiddleware");

// Only Admin can manage user accounts.
const requireAdmin = (req, res, next) => {
  if (req.session.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Only Admin can manage user accounts."
    });
  }

  next();
};

// Require login, password change and Admin role.
router.use(
  requireAuth,
  requirePasswordChanged,
  requireAdmin
);

router.get("/", getUsers);
router.post("/", createUser);
router.put("/:id", updateUser);
router.delete("/:id", deleteUser);

module.exports = router;
