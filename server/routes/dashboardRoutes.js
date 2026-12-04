
const express = require("express");
const router = express.Router();

const db = require("../config/db");

const {
  requireAuth,
  requirePasswordChanged
} = require("../middleware/authMiddleware");

// GET: Dashboard statistics and recent activity.
router.get(
  "/",
  requireAuth,
  requirePasswordChanged,
  (req, res, next) => {
    try {
      const stats = db.prepare(`
        SELECT
          COUNT(*) AS totalBoxes,
          COUNT(DISTINCT item_name) AS totalProducts,
          COALESCE(SUM(quantity), 0) AS totalQuantity,
          COUNT(DISTINCT column_id) AS occupiedColumns
        FROM boxes
      `).get();

      const totalBuildings = db.prepare(
        "SELECT COUNT(*) AS total FROM buildings"
      ).get().total;

      const totalFloors = db.prepare(
        "SELECT COUNT(*) AS total FROM floors"
      ).get().total;

      const totalRacks = db.prepare(
        "SELECT COUNT(*) AS total FROM racks"
      ).get().total;

      const recentActivity = db.prepare(`
        SELECT
          h.id,
          h.action,
          h.before_data,
          h.after_data,
          h.changed_at,
          u.username
        FROM stock_history h
        LEFT JOIN users u ON h.user_id = u.id
        ORDER BY h.changed_at DESC, h.id DESC
        LIMIT 5
      `).all();

      res.json({
        success: true,
        stats: {
          ...stats,
          totalBuildings,
          totalFloors,
          totalRacks
        },
        recentActivity
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
