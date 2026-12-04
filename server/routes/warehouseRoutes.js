
const express = require("express");
const router = express.Router();
const db = require("../config/db");

const {
  requireAuth,
  requirePasswordChanged
} = require("../middleware/authMiddleware");

// All warehouse routes require login and a changed password.
router.use(requireAuth);
router.use(requirePasswordChanged);

function requireManager(req, res, next) {
  if (!["admin", "floor_manager"].includes(req.session.user.role)) {
    return res.status(403).json({
      success: false,
      message: "You do not have permission to manage warehouse locations."
    });
  }

  next();
}

function getName(body) {
  const name = String(body.name || "").trim();

  if (!name) {
    throw new Error("Location name is required.");
  }

  return name;
}

function getParentId(value, label) {
  const id = Number(value);

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`Please select a valid ${label}.`);
  }

  return id;
}

function ensureParent(table, id, label) {
  const found = db.prepare(
    `SELECT id FROM ${table} WHERE id = ?`
  ).get(id);

  if (!found) {
    throw new Error(`${label} not found.`);
  }
}

// GET /api/warehouse/map
// Admin, Floor Manager and Viewer can view the warehouse map.
router.get("/map", (req, res, next) => {
  try {
    const buildings = db.prepare(`
      SELECT id, name
      FROM buildings
      ORDER BY id
    `).all();

    const floors = db.prepare(`
      SELECT
        f.id,
        f.name,
        f.building_id,
        b.name AS building_name
      FROM floors f
      JOIN buildings b ON f.building_id = b.id
      ORDER BY f.id
    `).all();

    const racks = db.prepare(`
      SELECT
        r.id,
        r.name,
        r.floor_id,
        f.name AS floor_name
      FROM racks r
      JOIN floors f ON r.floor_id = f.id
      ORDER BY r.id
    `).all();

    const levels = db.prepare(`
      SELECT
        l.id,
        l.level_number,
        l.level_number AS name,
        l.rack_id,
        r.name AS rack_name
      FROM levels l
      JOIN racks r ON l.rack_id = r.id
      ORDER BY l.id
    `).all();

    const columns = db.prepare(`
      SELECT
        c.id,
        c.column_code,
        c.column_code AS name,
        c.level_id,
        l.rack_id,
        r.name AS rack_name,
        l.level_number AS level_name
      FROM columns_data c
      JOIN levels l ON c.level_id = l.id
      JOIN racks r ON l.rack_id = r.id
      ORDER BY c.id
    `).all();

    const boxes = db.prepare(`
      SELECT
        b.id,
        b.box_id,
        b.item_name,
        b.size,
        b.colour,
        b.quantity,
        b.column_id,
        c.column_code,
        c.level_id,
        l.level_number,
        l.rack_id,
        r.name AS rack_name,
        r.floor_id,
        f.building_id
      FROM boxes b
      JOIN columns_data c ON b.column_id = c.id
      JOIN levels l ON c.level_id = l.id
      JOIN racks r ON l.rack_id = r.id
      JOIN floors f ON r.floor_id = f.id
      ORDER BY b.id
    `).all();

    res.json({
      success: true,
      buildings,
      floors,
      racks,
      levels,
      columns,
      boxes
    });
  } catch (error) {
    next(error);
  }
});

// Only Admin and Floor Manager can modify warehouse layout.
router.use(requireManager);

// BUILDINGS

router.post("/buildings", (req, res, next) => {
  try {
    const name = getName(req.body);

    const result = db.prepare(
      "INSERT INTO buildings (name) VALUES (?)"
    ).run(name);

    res.status(201).json({
      success: true,
      message: "Building created successfully.",
      id: Number(result.lastInsertRowid)
    });
  } catch (error) {
    if (error.message.includes("UNIQUE")) {
      return res.status(409).json({
        success: false,
        message: "A building with this name already exists."
      });
    }

    if (error.message.includes("required")) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.put("/buildings/:id", (req, res, next) => {
  try {
    const name = getName(req.body);

    const result = db.prepare(
      "UPDATE buildings SET name = ? WHERE id = ?"
    ).run(name, Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        success: false,
        message: "Building not found."
      });
    }

    res.json({
      success: true,
      message: "Building updated successfully."
    });
  } catch (error) {
    if (error.message.includes("UNIQUE")) {
      return res.status(409).json({
        success: false,
        message: "A building with this name already exists."
      });
    }

    next(error);
  }
});

router.delete("/buildings/:id", (req, res, next) => {
  try {
    const result = db.prepare(
      "DELETE FROM buildings WHERE id = ?"
    ).run(Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        success: false,
        message: "Building not found."
      });
    }

    res.json({
      success: true,
      message: "Building deleted successfully."
    });
  } catch (error) {
    if (error.message.includes("FOREIGN KEY")) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete a building that still contains floors."
      });
    }

    next(error);
  }
});

// FLOORS

router.post("/floors", (req, res, next) => {
  try {
    const name = getName(req.body);
    const buildingId = getParentId(req.body.building_id, "building");

    ensureParent("buildings", buildingId, "Building");

    const result = db.prepare(
      "INSERT INTO floors (building_id, name) VALUES (?, ?)"
    ).run(buildingId, name);

    res.status(201).json({
      success: true,
      message: "Floor created successfully.",
      id: Number(result.lastInsertRowid)
    });
  } catch (error) {
    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("not found")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.put("/floors/:id", (req, res, next) => {
  try {
    const name = getName(req.body);
    const buildingId = getParentId(req.body.building_id, "building");

    ensureParent("buildings", buildingId, "Building");

    const result = db.prepare(`
      UPDATE floors
      SET building_id = ?, name = ?
      WHERE id = ?
    `).run(buildingId, name, Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        success: false,
        message: "Floor not found."
      });
    }

    res.json({
      success: true,
      message: "Floor updated successfully."
    });
  } catch (error) {
    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("not found")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.delete("/floors/:id", (req, res, next) => {
  try {
    const result = db.prepare(
      "DELETE FROM floors WHERE id = ?"
    ).run(Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        success: false,
        message: "Floor not found."
      });
    }

    res.json({
      success: true,
      message: "Floor deleted successfully."
    });
  } catch (error) {
    if (error.message.includes("FOREIGN KEY")) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete a floor that still contains racks."
      });
    }

    next(error);
  }
});

// RACKS

router.post("/racks", (req, res, next) => {
  try {
    const name = getName(req.body);
    const floorId = getParentId(req.body.floor_id, "floor");

    ensureParent("floors", floorId, "Floor");

    const result = db.prepare(
      "INSERT INTO racks (floor_id, name) VALUES (?, ?)"
    ).run(floorId, name);

    res.status(201).json({
      success: true,
      message: "Rack created successfully.",
      id: Number(result.lastInsertRowid)
    });
  } catch (error) {
    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("not found")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.put("/racks/:id", (req, res, next) => {
  try {
    const name = getName(req.body);
    const floorId = getParentId(req.body.floor_id, "floor");

    ensureParent("floors", floorId, "Floor");

    const result = db.prepare(`
      UPDATE racks
      SET floor_id = ?, name = ?
      WHERE id = ?
    `).run(floorId, name, Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        success: false,
        message: "Rack not found."
      });
    }

    res.json({
      success: true,
      message: "Rack updated successfully."
    });
  } catch (error) {
    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("not found")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.delete("/racks/:id", (req, res, next) => {
  try {
    const result = db.prepare(
      "DELETE FROM racks WHERE id = ?"
    ).run(Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        success: false,
        message: "Rack not found."
      });
    }

    res.json({
      success: true,
      message: "Rack deleted successfully."
    });
  } catch (error) {
    if (error.message.includes("FOREIGN KEY")) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete a rack that still contains levels."
      });
    }

    next(error);
  }
});

// LEVELS

router.post("/levels", (req, res, next) => {
  try {
    const rackId = getParentId(req.body.rack_id, "rack");

    ensureParent("racks", rackId, "Rack");

    const supplied = String(req.body.name || "").trim();
    const match = supplied.match(/\d+/);

    const levelNumber = match
      ? Number(match[0])
      : db.prepare(`
          SELECT COALESCE(MAX(level_number), 0) + 1 AS next
          FROM levels
          WHERE rack_id = ?
        `).get(rackId).next;

    const result = db.prepare(
      "INSERT INTO levels (rack_id, level_number) VALUES (?, ?)"
    ).run(rackId, levelNumber);

    res.status(201).json({
      success: true,
      message: "Level created successfully.",
      id: Number(result.lastInsertRowid)
    });
  } catch (error) {
    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("not found")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.put("/levels/:id", (req, res, next) => {
  try {
    const id = Number(req.params.id);

    const existing = db.prepare(
      "SELECT * FROM levels WHERE id = ?"
    ).get(id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Level not found."
      });
    }

    const rackId = getParentId(
      req.body.rack_id ?? existing.rack_id,
      "rack"
    );

    ensureParent("racks", rackId, "Rack");

    const supplied = String(req.body.name || "").trim();
    const match = supplied.match(/\d+/);

    if (!match) {
      return res.status(400).json({
        success: false,
        message: "Enter a level name containing a number, such as Level 1."
      });
    }

    db.prepare(`
      UPDATE levels
      SET rack_id = ?, level_number = ?
      WHERE id = ?
    `).run(rackId, Number(match[0]), id);

    res.json({
      success: true,
      message: "Level updated successfully."
    });
  } catch (error) {
    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("not found")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.delete("/levels/:id", (req, res, next) => {
  try {
    const result = db.prepare(
      "DELETE FROM levels WHERE id = ?"
    ).run(Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        success: false,
        message: "Level not found."
      });
    }

    res.json({
      success: true,
      message: "Level deleted successfully."
    });
  } catch (error) {
    if (error.message.includes("FOREIGN KEY")) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete a level that still contains columns."
      });
    }

    next(error);
  }
});

// COLUMNS

router.post("/columns", (req, res, next) => {
  try {
    const name = getName(req.body);
    const levelId = getParentId(req.body.level_id, "level");

    ensureParent("levels", levelId, "Level");

    const result = db.prepare(
      "INSERT INTO columns_data (level_id, column_code) VALUES (?, ?)"
    ).run(levelId, name);

    res.status(201).json({
      success: true,
      message: "Column created successfully.",
      id: Number(result.lastInsertRowid)
    });
  } catch (error) {
    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("not found")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.put("/columns/:id", (req, res, next) => {
  try {
    const name = getName(req.body);
    const id = Number(req.params.id);

    const existing = db.prepare(
      "SELECT * FROM columns_data WHERE id = ?"
    ).get(id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Column not found."
      });
    }

    const levelId = getParentId(
      req.body.level_id ?? existing.level_id,
      "level"
    );

    ensureParent("levels", levelId, "Level");

    db.prepare(`
      UPDATE columns_data
      SET level_id = ?, column_code = ?
      WHERE id = ?
    `).run(levelId, name, id);

    res.json({
      success: true,
      message: "Column updated successfully."
    });
  } catch (error) {
    if (
      error.message.includes("required") ||
      error.message.includes("valid") ||
      error.message.includes("not found")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
});

router.delete("/columns/:id", (req, res, next) => {
  try {
    const result = db.prepare(
      "DELETE FROM columns_data WHERE id = ?"
    ).run(Number(req.params.id));

    if (!result.changes) {
      return res.status(404).json({
        success: false,
        message: "Column not found."
      });
    }

    res.json({
      success: true,
      message: "Column deleted successfully."
    });
  } catch (error) {
    if (error.message.includes("FOREIGN KEY")) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete a column that still contains stock boxes."
      });
    }

    next(error);
  }
});

module.exports = router;
