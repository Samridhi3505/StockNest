
const express = require("express");
const router = express.Router();

const db = require("../config/db");

const {
  requireAuth,
  requirePasswordChanged
} = require("../middleware/authMiddleware");

// Require login and password change for all history endpoints.
router.use(requireAuth);
router.use(requirePasswordChanged);

function parseSnapshot(value) {
  if (!value) return null;

  try {
    return typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    return null;
  }
}

// GET: All stock history with filters.
router.get("/", (req, res) => {
  try {
    const { search, action, date } = req.query;

    let sql = `
      SELECT
        h.id,
        h.box_id,
        h.user_id,
        h.action,
        h.before_data,
        h.after_data,
        h.changed_at,
        u.username
      FROM stock_history h
      LEFT JOIN users u ON h.user_id = u.id
      WHERE 1 = 1
    `;

    const params = [];

    if (action && action !== "all") {
      sql += " AND LOWER(h.action) LIKE LOWER(?)";
      params.push(`%${action}%`);
    }

    if (date) {
      sql += " AND DATE(h.changed_at) = DATE(?)";
      params.push(date);
    }

    if (search) {
      sql += ` AND (
        CAST(h.box_id AS TEXT) LIKE ?
        OR LOWER(h.action) LIKE LOWER(?)
        OR LOWER(u.username) LIKE LOWER(?)
        OR LOWER(h.before_data) LIKE LOWER(?)
        OR LOWER(h.after_data) LIKE LOWER(?)
      )`;

      const term = `%${search}%`;
      params.push(term, term, term, term, term);
    }

    sql += " ORDER BY h.changed_at DESC, h.id DESC";

    const history = db.prepare(sql).all(...params);

    res.json({
      success: true,
      history
    });
  } catch (error) {
    console.error("History error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch stock history."
    });
  }
});

// GET: Complete timeline for one box.
// boxId is the internal numeric box ID.
router.get("/location/:boxId", (req, res) => {
  try {
    const boxId = Number(req.params.boxId);

    if (!Number.isInteger(boxId) || boxId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid box ID."
      });
    }

    const timeline = db.prepare(`
      SELECT
        h.id,
        h.box_id,
        h.action,
        h.before_data,
        h.after_data,
        h.changed_at,
        u.username
      FROM stock_history h
      LEFT JOIN users u ON h.user_id = u.id
      WHERE h.box_id = ?
      ORDER BY h.changed_at ASC, h.id ASC
    `).all(boxId);

    res.json({
      success: true,
      box_id: boxId,
      timeline: timeline.map((record) => ({
        ...record,
        before_data: parseSnapshot(record.before_data),
        after_data: parseSnapshot(record.after_data)
      }))
    });
  } catch (error) {
    console.error("Location timeline error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch location timeline."
    });
  }
});

// GET: Reconstruct stock on a floor as of a selected date.
// Example: /api/history/floor-snapshot?floor_id=1&date=2026-12-04
router.get("/floor-snapshot", (req, res) => {
  try {
    const floorId = Number(req.query.floor_id);
    const date = String(req.query.date || "");

    if (!Number.isInteger(floorId) || floorId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid floor."
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid date."
      });
    }

    const floor = db.prepare(`
      SELECT
        f.id,
        f.name,
        f.building_id,
        b.name AS building_name
      FROM floors f
      JOIN buildings b ON b.id = f.building_id
      WHERE f.id = ?
    `).get(floorId);

    if (!floor) {
      return res.status(404).json({
        success: false,
        message: "Floor not found."
      });
    }

    // Read all changes up to the end of the selected date.
    const records = db.prepare(`
      SELECT
        id,
        box_id,
        action,
        before_data,
        after_data,
        changed_at
      FROM stock_history
      WHERE DATE(changed_at) <= DATE(?)
      ORDER BY changed_at ASC, id ASC
    `).all(date);

    // Rebuild the latest known state of every box.
    const boxes = new Map();
    const changedBoxIds = new Set();

    for (const record of records) {
      const boxKey = String(record.box_id);
      const before = parseSnapshot(record.before_data);
      const after = parseSnapshot(record.after_data);

      if (after) {
        boxes.set(boxKey, after);
      } else {
        boxes.delete(boxKey);
      }

      if (
        (before && Number(before.floor_id) === floorId) ||
        (after && Number(after.floor_id) === floorId)
      ) {
        changedBoxIds.add(boxKey);
      }
    }

    const floorBoxes = Array.from(boxes.entries())
      .filter(([, box]) => Number(box.floor_id) === floorId)
      .map(([internalId, box]) => ({
        ...box,
        internal_box_id: Number(internalId),
        changed_on_selected_date: changedBoxIds.has(internalId)
      }));

    res.json({
      success: true,
      floor,
      date,
      boxes: floorBoxes,
      total_boxes: floorBoxes.length,
      total_quantity: floorBoxes.reduce(
        (total, box) => total + Number(box.quantity || 0),
        0
      )
    });
  } catch (error) {
    console.error("Floor snapshot error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to reconstruct floor snapshot."
    });
  }
});

module.exports = router;
