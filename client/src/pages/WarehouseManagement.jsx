
import { useEffect, useState } from "react";
import "../styles/WarehouseManagement.css";
const API_URL = "https://stocknest-a8s5.onrender.com/api";

const initialForm = {
  name: "",
  building_id: "",
  floor_id: "",
  rack_id: "",
   level_id: ""
};

function WarehouseManagement() {
  const [buildings, setBuildings] = useState([]);
  const [floors, setFloors] = useState([]);
  const [racks, setRacks] = useState([]);
  const [levels, setLevels] = useState([]);
  const [columns, setColumns] = useState([]);

  const [selectedType, setSelectedType] = useState("building");
  const [form, setForm] = useState(initialForm);
  const [editing, setEditing] = useState(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
const [pendingDelete, setPendingDelete] = useState(null);
const [deleting, setDeleting] = useState(false);

  // Fetch complete warehouse structure
  const fetchWarehouse = async () => {
    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/warehouse/map`, {
        credentials: "include"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load warehouse.");
      }

      setBuildings(data.buildings || []);
      setFloors(data.floors || []);
      setRacks(data.racks || []);
      setLevels(data.levels || []);
      setColumns(data.columns || []);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWarehouse();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // Reset form
  const resetForm = () => {
    setForm(initialForm);
    setEditing(null);
  };

  // Get API endpoint based on selected type
  const getEndpoint = (type) => {
    const endpoints = {
      building: "buildings",
      floor: "floors",
      rack: "racks",
      level: "levels",
      column: "columns"
    };

    return endpoints[type];
  };

  // Add or update warehouse location
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!form.name.trim()) {
      setMessage("Please enter a location name.");
      return;
    }

    if (
      selectedType === "floor" && !form.building_id ||
      selectedType === "rack" && !form.floor_id ||
      selectedType === "level" && !form.rack_id ||
      selectedType === "column" && !form.level_id
    ) {
      setMessage("Please select the required parent location.");
      return;
    }

    try {
      setSaving(true);

      const endpoint = getEndpoint(selectedType);

      const url = editing
        ? `${API_URL}/warehouse/${endpoint}/${editing.id}`
        : `${API_URL}/warehouse/${endpoint}`;

      const method = editing ? "PUT" : "POST";

      const body = {
        name: form.name.trim()
      };

      if (selectedType === "floor") {
        body.building_id = Number(form.building_id);
      }

      if (selectedType === "rack") {
        body.floor_id = Number(form.floor_id);
      }

      if (selectedType === "level") {
        body.rack_id = Number(form.rack_id);
      }

      if (selectedType === "column") {
        body.level_id = Number(form.level_id);
      }

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save location.");
      }

      setMessage(
        editing
          ? "Warehouse location updated successfully."
          : "Warehouse location created successfully."
      );

      resetForm();
      await fetchWarehouse();

    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  // Edit location
  const handleEdit = (type, item) => {
    setSelectedType(type);
    setEditing({ ...item, type });

    setForm({
      name: item.name || "",
      building_id: item.building_id || "",
      floor_id: item.floor_id || "",
      rack_id: item.rack_id || "",
      level_id: item.level_id || "",
    });

    setMessage("");
  };

  // Delete location
  // Open custom delete confirmation
const handleDelete = (type, item) => {
  setPendingDelete({ type, item });
  setShowDeleteModal(true);
};

// Confirm deletion
const confirmDelete = async () => {
  if (!pendingDelete) return;

  try {
    setDeleting(true);
    setMessage("");

    const { type, item } = pendingDelete;
    const endpoint = getEndpoint(type);

    const response = await fetch(
      `${API_URL}/warehouse/${endpoint}/${item.id}`,
      {
        method: "DELETE",
        credentials: "include"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to delete location."
      );
    }

    setMessage("Warehouse location deleted successfully.");
    setShowDeleteModal(false);
    setPendingDelete(null);

    await fetchWarehouse();

  } catch (error) {
    setMessage(error.message);
    setShowDeleteModal(false);
    setPendingDelete(null);
  } finally {
    setDeleting(false);
  }
};
  // Render location table
  const renderTable = (title, type, items, parentLabel) => (
    <section>
      <h2>{title}</h2>

      {items.length === 0 ? (
        <p>No {title.toLowerCase()} available.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              {parentLabel && <th>{parentLabel}</th>}
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.id}</td>
                <td>{item.name}</td>

                {parentLabel && (
                  <td>
                    {item.building_name ||
                     item.floor_name ||
                     item.rack_name ||
                     item.building_id ||
                     item.floor_id ||
                     item.rack_id ||
                     "—"}
                  </td>
                )}

                <td>
                  <button
                    type="button"
                    onClick={() => handleEdit(type, item)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(type, item)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );

  return (
    <main>
      <h1>Warehouse Management</h1>

      <p>
        Create and manage buildings, floors, racks, levels, and columns.
      </p>

      <button type="button" onClick={fetchWarehouse}>
        Refresh Warehouse
      </button>

      {message && <p role="status">{message}</p>}

      <section>
        <h2>
          {editing ? "Edit Warehouse Location" : "Add Warehouse Location"}
        </h2>

        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="location-type">Location Type</label>

            <select
              id="location-type"
              value={selectedType}
              disabled={Boolean(editing)}
              onChange={(e) => {
                setSelectedType(e.target.value);
                resetForm();
              }}
            >
              <option value="building">Building</option>
              <option value="floor">Floor</option>
              <option value="rack">Rack</option>
              <option value="level">Level</option>
              <option value="column">Column</option>
            </select>
          </div>

          {selectedType === "floor" && (
            <div>
              <label htmlFor="building_id">Select Building</label>

              <select
                id="building_id"
                name="building_id"
                value={form.building_id}
                onChange={handleChange}
                required
              >
                <option value="">Select Building</option>

                {buildings.map((building) => (
                  <option key={building.id} value={building.id}>
                    {building.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedType === "rack" && (
            <div>
              <label htmlFor="floor_id">Select Floor</label>

              <select
                id="floor_id"
                name="floor_id"
                value={form.floor_id}
                onChange={handleChange}
                required
              >
                <option value="">Select Floor</option>

                {floors.map((floor) => (
                  <option key={floor.id} value={floor.id}>
                    {floor.name}
                  </option>
                ))}
              </select>
            </div>
          )}

         
{selectedType === "level" && (
  <div>
    <label htmlFor="rack_id">Select Rack</label>
    <select
      id="rack_id"
      name="rack_id"
      value={form.rack_id}
      onChange={handleChange}
      required
    >
      <option value="">Select Rack</option>
      {racks.map((rack) => (
        <option key={rack.id} value={rack.id}>
          {rack.name}
        </option>
      ))}
    </select>
  </div>
)}

{selectedType === "column" && (
  <div>
    <label htmlFor="level_id">Select Level</label>
    <select
      id="level_id"
      name="level_id"
      value={form.level_id}
      onChange={handleChange}
      required
    >
      <option value="">Select Level</option>
      {levels.map((level) => (
        <option key={level.id} value={level.id}>
          Level {level.level_number ?? level.name}
        </option>
      ))}
    </select>
  </div>
)}

          <div>
            <label htmlFor="name">Location Name</label>

            <input
              id="name"
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder={`Enter ${selectedType} name`}
              required
            />
          </div>

          <button type="submit" disabled={saving}>
            {saving
              ? "Saving..."
              : editing
                ? "Update Location"
                : "Add Location"}
          </button>

          {editing && (
            <button type="button" onClick={resetForm}>
              Cancel
            </button>
          )}
        </form>
      </section>

      {loading ? (
        <p>Loading warehouse structure...</p>
      ) : (
        <>
          {renderTable("Buildings", "building", buildings)}
          {renderTable("Floors", "floor", floors, "Building")}
          {renderTable("Racks", "rack", racks, "Floor")}
          {renderTable("Levels", "level", levels, "Rack")}
          {renderTable("Columns", "column", columns, "Level")}
        </>
      )}
      {showDeleteModal && pendingDelete && (
  <div className="delete-modal-overlay">
    <div className="delete-modal">
      <h2>Confirm Deletion</h2>

      <p>
        Are you sure you want to delete{" "}
        <strong>{pendingDelete.item.name}</strong>?
      </p>

      <p className="delete-warning">
        Locations containing stock or child locations
        cannot be deleted.
      </p>

      <div className="delete-modal-actions">
        <button
          type="button"
          className="cancel-delete"
          onClick={() => {
            setShowDeleteModal(false);
            setPendingDelete(null);
          }}
          disabled={deleting}
        >
          Cancel
        </button>

        <button
          type="button"
          className="confirm-delete"
          onClick={confirmDelete}
          disabled={deleting}
        >
          {deleting ? "Deleting..." : "Yes, Delete"}
        </button>
      </div>
    </div>
  </div>
)}
    </main>
  );
}

export default WarehouseManagement;
