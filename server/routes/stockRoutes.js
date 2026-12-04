
const express = require("express");
const router = express.Router();
const db = require("../config/db");

const {
  requireAuth,
  requirePasswordChanged
} = require("../middleware/authMiddleware");

// Add missing columns without deleting existing inventory.
function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();

  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn("boxes", "box_id", "TEXT");
ensureColumn("boxes", "colour", "TEXT DEFAULT ''");

db.exec(`
  UPDATE boxes
  SET box_id = 'BOX-' || id
  WHERE box_id IS NULL OR box_id = '';

  CREATE UNIQUE INDEX IF NOT EXISTS idx_boxes_box_id
  ON boxes(box_id);
`);

function requireStockManager(req, res, next) {
  if (!["admin", "floor_manager"].includes(req.session.user.role)) {
    return res.status(403).json({
      success: false,
      message: "You do not have permission to modify stock."
    });
  }

  next();
}

function recordHistory(boxId, userId, action, before, after) {
  db.prepare(`
    INSERT INTO stock_history
      (box_id, user_id, action, before_data, after_data)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    boxId,
    userId,
    action,
    before ? JSON.stringify(before) : null,
    after ? JSON.stringify(after) : null
  );
}

function getBox(id) {
  return db.prepare(`
    SELECT
      b.*,
      c.id AS column_id,
      l.id AS level_id,
      r.id AS rack_id,
      f.id AS floor_id,
      bu.id AS building_id
    FROM boxes b
    JOIN columns_data c ON b.column_id = c.id
    JOIN levels l ON c.level_id = l.id
    JOIN racks r ON l.rack_id = r.id
    JOIN floors f ON r.floor_id = f.id
    JOIN buildings bu ON f.building_id = bu.id
    WHERE b.id = ?
  `).get(id);
}

function validateLocation(body) {
  const columnId = Number(body.column_id);

  if (!Number.isInteger(columnId) || columnId <= 0) {
    throw new Error(
      "Enter a valid Column ID. A stock box must belong to a warehouse column."
    );
  }

  const location = db.prepare(`
    SELECT
      c.id AS column_id,
      l.id AS level_id,
      r.id AS rack_id,
      f.id AS floor_id,
      bu.id AS building_id
    FROM columns_data c
    JOIN levels l ON c.level_id = l.id
    JOIN racks r ON l.rack_id = r.id
    JOIN floors f ON r.floor_id = f.id
    JOIN buildings bu ON f.building_id = bu.id
    WHERE c.id = ?
  `).get(columnId);

  if (!location) {
    throw new Error("The selected Column ID does not exist.");
  }

  for (const field of [
    "building_id",
    "floor_id",
    "rack_id",
    "level_id"
  ]) {
    if (body[field] && Number(body[field]) !== location[field]) {
      throw new Error(
        `The ${field.replace("_id", "")} does not match the selected column.`
      );
    }
  }

  return location;
}

// Calculate spelling distance, including swapped adjacent letters.
function spellingDistance(a, b) {
  a = a.toLowerCase();
  b = b.toLowerCase();

  const dp = Array.from(
    { length: a.length + 1 },
    () => Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) {
    dp[i][0] = i;
  }

  for (let j = 0; j <= b.length; j++) {
    dp[0][j] = j;
  }

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );

      // Handle swapped adjacent letters.
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dp[i][j] = Math.min(
          dp[i][j],
          dp[i - 2][j - 2] + 1
        );
      }
    }
  }

  return dp[a.length][b.length];
}

// Match every search word against the stock details.
function matchesSearch(query, values) {
  const queryWords = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const textWords = values
    .filter(
      (value) =>
        value !== null &&
        value !== undefined &&
        String(value).trim() !== ""
    )
    .join(" ")
    .toLowerCase()
    .split(/[\s-]+/)
    .filter(Boolean);

  if (queryWords.length === 0) {
    return false;
  }

  return queryWords.every((queryWord) => {
    const maxDistance =
      queryWord.length >= 7 ? 2 :
      queryWord.length >= 4 ? 1 : 0;

    return textWords.some((word) =>
      word.includes(queryWord) ||
      queryWord.includes(word) ||
      spellingDistance(queryWord, word) <= maxDistance
    );
  });
}

function validateStock(body) {
  const itemName = String(body.item_name || "").trim();
  const boxId = String(body.box_id || "").trim();
  const quantity = Number(body.quantity);

  if (!itemName || !boxId) {
    throw new Error("Item Name and Box ID are required.");
  }

  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new Error("Quantity must be a non-negative whole number.");
  }

  return {
    item_name: itemName,
    size: String(body.size || "").trim(),
    colour: String(body.colour || "").trim(),
    box_id: boxId,
    quantity
  };
}

// GET: List all stock boxes.
router.get(
  "/",
  requireAuth,
  requirePasswordChanged,
  (req, res, next) => {
    try {
      const boxes = db.prepare(`
        SELECT
          b.*,
          c.id AS column_id,
          l.id AS level_id,
          r.id AS rack_id,
          f.id AS floor_id,
          bu.id AS building_id
        FROM boxes b
        JOIN columns_data c ON b.column_id = c.id
        JOIN levels l ON c.level_id = l.id
        JOIN racks r ON l.rack_id = r.id
        JOIN floors f ON r.floor_id = f.id
        JOIN buildings bu ON f.building_id = bu.id
        ORDER BY b.id DESC
      `).all();

      res.json({
        success: true,
        boxes
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET: Search stock with typo tolerance.
router.get(
  "/search",
  requireAuth,
  requirePasswordChanged,
  (req, res, next) => {
    try {
      const query = String(req.query.q || "").trim();

      if (!query) {
        return res.json({
          success: true,
          boxes: []
        });
      }

      const boxes = db.prepare(`
        SELECT
          b.*,
          c.id AS column_id,
          c.column_code,
          l.id AS level_id,
          l.level_number,
          r.id AS rack_id,
          r.name AS rack_name,
          f.id AS floor_id,
          f.name AS floor_name,
          bu.id AS building_id,
          bu.name AS building_name
        FROM boxes b
        JOIN columns_data c ON b.column_id = c.id
        JOIN levels l ON c.level_id = l.id
        JOIN racks r ON l.rack_id = r.id
        JOIN floors f ON r.floor_id = f.id
        JOIN buildings bu ON f.building_id = bu.id
        ORDER BY b.item_name
      `).all();

      const matchingBoxes = boxes.filter((box) =>
        matchesSearch(query, [
          box.item_name,
          box.size,
          box.colour,
          box.box_id
        ])
      );

      res.json({
        success: true,
        boxes: matchingBoxes
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET: Autocomplete suggestions after two characters.
router.get(
  "/suggestions",
  requireAuth,
  requirePasswordChanged,
  (req, res, next) => {
    try {
      const query = String(req.query.q || "").trim();

      if (query.length < 2) {
        return res.json({
          success: true,
          suggestions: []
        });
      }

      const boxes = db.prepare(`
        SELECT
          id,
          item_name,
          box_id,
          size,
          colour
        FROM boxes
        ORDER BY item_name
      `).all();

      const suggestions = boxes
        .filter((box) =>
          matchesSearch(query, [
            box.item_name,
            box.box_id,
            box.size,
            box.colour
          ])
        )
        .slice(0, 10);

      res.json({
        success: true,
        suggestions
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST: Add a stock box.
router.post(
  "/",
  requireAuth,
  requirePasswordChanged,
  requireStockManager,
  (req, res, next) => {
    try {
      const stock = validateStock(req.body);
      const location = validateLocation(req.body);

      const result = db.prepare(`
        INSERT INTO boxes
          (column_id, item_name, size, colour, box_id, quantity, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        location.column_id,
        stock.item_name,
        stock.size,
        stock.colour,
        stock.box_id,
        stock.quantity
      );

      const box = getBox(Number(result.lastInsertRowid));

      recordHistory(
        box.id,
        req.session.user.id,
        "STOCK_ADDED",
        null,
        box
      );

      res.status(201).json({
        success: true,
        message: "Stock added successfully.",
        box
      });
    } catch (error) {
      if (error.message.includes("UNIQUE")) {
        return res.status(409).json({
          success: false,
          message: "This Box ID already exists. Please use a unique Box ID."
        });
      }

      if (
        error.message.includes("valid") ||
        error.message.includes("exist") ||
        error.message.includes("match") ||
        error.message.includes("required") ||
        error.message.includes("Quantity")
      ) {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }

      next(error);
    }
  }
);

// PUT: Edit an existing box.
router.put(
  "/:id",
  requireAuth,
  requirePasswordChanged,
  requireStockManager,
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const before = getBox(id);

      if (!before) {
        return res.status(404).json({
          success: false,
          message: "Stock box not found."
        });
      }

      const stock = validateStock(req.body);
      const location = validateLocation(req.body);

      db.prepare(`
        UPDATE boxes
        SET column_id = ?,
            item_name = ?,
            size = ?,
            colour = ?,
            box_id = ?,
            quantity = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        location.column_id,
        stock.item_name,
        stock.size,
        stock.colour,
        stock.box_id,
        stock.quantity,
        id
      );

      const after = getBox(id);

      recordHistory(
        id,
        req.session.user.id,
        "STOCK_UPDATED",
        before,
        after
      );

      res.json({
        success: true,
        message: "Stock updated successfully.",
        box: after
      });
    } catch (error) {
      if (error.message.includes("UNIQUE")) {
        return res.status(409).json({
          success: false,
          message: "This Box ID already exists."
        });
      }

      if (
        error.message.includes("valid") ||
        error.message.includes("exist") ||
        error.message.includes("match") ||
        error.message.includes("required") ||
        error.message.includes("Quantity")
      ) {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }

      next(error);
    }
  }
);

// PATCH: Clear a box's quantity.
router.patch(
  "/:id/clear",
  requireAuth,
  requirePasswordChanged,
  requireStockManager,
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const before = getBox(id);

      if (!before) {
        return res.status(404).json({
          success: false,
          message: "Stock box not found."
        });
      }

      db.prepare(`
        UPDATE boxes
        SET quantity = 0, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(id);

      const after = getBox(id);

      recordHistory(
        id,
        req.session.user.id,
        "STOCK_CLEARED",
        before,
        after
      );

      res.json({
        success: true,
        message: "Box quantity cleared successfully.",
        box: after
      });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE: Delete a stock box.
router.delete(
  "/:id",
  requireAuth,
  requirePasswordChanged,
  requireStockManager,
  (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const before = getBox(id);

      if (!before) {
        return res.status(404).json({
          success: false,
          message: "Stock box not found."
        });
      }

      recordHistory(
        id,
        req.session.user.id,
        "STOCK_DELETED",
        before,
        null
      );

      db.prepare("DELETE FROM boxes WHERE id = ?").run(id);

      res.json({
        success: true,
        message: "Stock box deleted successfully."
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
