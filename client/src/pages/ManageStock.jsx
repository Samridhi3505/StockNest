
import { useEffect, useState } from "react";
import "../styles/ManagesStock.css";
const API_URL = "https://stocknest-a8s5.onrender.com/api";

const initialForm = {
  item_name: "",
  size: "",
  colour: "",
  box_id: "",
  quantity: 0,
  building_id: "",
  floor_id: "",
  rack_id: "",
  level_id: "",
  column_id: ""
};

function ManageStock() {
  const [boxes, setBoxes] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [showActionModal, setShowActionModal] = useState(false);
const [pendingAction, setPendingAction] = useState(null);
const [processingAction, setProcessingAction] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState([]);

  // Fetch inventory
  const fetchBoxes = async () => {
    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/stock`, {
        credentials: "include"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load inventory.");
      }

      setBoxes(data.boxes || []);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoxes();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: name === "quantity" ? value : value
    }));
  };

  // Reset form
  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
  };

  // Save stock after validation and any duplicate warning
  const saveStock = async () => {
    try {
      setSaving(true);
      setMessage("");

      const url = editingId
        ? `${API_URL}/stock/${editingId}`
        : `${API_URL}/stock`;

      const method = editingId ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...form,
          item_name: form.item_name.trim(),
          size: form.size.trim(),
          colour: form.colour.trim(),
          box_id: form.box_id.trim(),
          quantity: Number(form.quantity)
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to save stock.");
      }

      setMessage(editingId ? "Stock updated successfully." : "Stock added successfully.");
      resetForm();
      await fetchBoxes();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  // Add or update stock
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (
      !form.item_name.trim() ||
      !form.box_id.trim() ||
      form.quantity === "" ||
      !Number.isInteger(Number(form.quantity)) ||
      Number(form.quantity) < 0
    ) {
      setMessage("Enter valid item details and a non-negative whole quantity.");
      return;
    }

    const normalize = (value) => (value || "").trim().toLowerCase();

    const matches = boxes.filter((box) =>
      String(box.id) !== String(editingId) &&
      normalize(box.item_name) === normalize(form.item_name) &&
      normalize(box.size) === normalize(form.size) &&
      normalize(box.colour) === normalize(form.colour)
    );

    if (matches.length > 0) {
      setDuplicateMatches(matches);
      setShowDuplicateModal(true);
      return;
    }

    await saveStock();
  };

  const continueDuplicateSave = async () => {
    setShowDuplicateModal(false);
    await saveStock();
    setDuplicateMatches([]);
  };

  // Edit box
  const handleEdit = (box) => {
    setEditingId(box.id);

    setForm({
      item_name: box.item_name || "",
      size: box.size || "",
      colour: box.colour || "",
      box_id: box.box_id || "",
      quantity: box.quantity ?? 0,
      building_id: box.building_id ?? "",
      floor_id: box.floor_id ?? "",
      rack_id: box.rack_id ?? "",
      level_id: box.level_id ?? "",
      column_id: box.column_id ?? ""
    });

    setMessage("");
  };

  
 
// Open clear stock confirmation
const handleClear = (box) => {
  setPendingAction({ type: "clear", box });
  setShowActionModal(true);
};

// Open delete confirmation
const handleDelete = (box) => {
  setPendingAction({ type: "delete", box });
  setShowActionModal(true);
};

// Confirm stock action
const confirmStockAction = async () => {
  if (!pendingAction) return;

  const { type, box } = pendingAction;

  try {
    setProcessingAction(true);
    setMessage("");

    const isClear = type === "clear";

    const response = await fetch(
      isClear
        ? `${API_URL}/stock/${box.id}/clear`
        : `${API_URL}/stock/${box.id}`,
      {
        method: isClear ? "PATCH" : "DELETE",
        credentials: "include"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message ||
        (isClear
          ? "Unable to clear stock."
          : "Unable to delete box.")
      );
    }

    setMessage(
      isClear
        ? `${box.box_id} stock quantity cleared successfully.`
        : `${box.box_id} deleted successfully.`
    );

    setShowActionModal(false);
    setPendingAction(null);

    await fetchBoxes();

  } catch (error) {
    setMessage(error.message);
    setShowActionModal(false);
    setPendingAction(null);
  } finally {
    setProcessingAction(false);
  }
};
  

  return (
    <main>
      <h1>Manage Stock</h1>

      <p>
        Add, edit, update, clear, and manage warehouse inventory.
      </p>

      <button type="button" onClick={fetchBoxes}>
        Refresh Inventory
      </button>

      {message && <p role="status">{message}</p>}

      <section>
        <h2>{editingId ? "Edit Stock Box" : "Add New Stock Box"}</h2>

        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="item_name">Item Name</label>
            <input
              id="item_name"
              name="item_name"
              value={form.item_name}
              onChange={handleChange}
              placeholder="Enter item name"
              required
            />
          </div>

          <div>
            <label htmlFor="size">Size</label>
            <input
              id="size"
              name="size"
              value={form.size}
              onChange={handleChange}
              placeholder="Enter size"
            />
          </div>

          <div>
            <label htmlFor="colour">Colour</label>
            <input
              id="colour"
              name="colour"
              value={form.colour}
              onChange={handleChange}
              placeholder="Enter colour"
            />
          </div>

          <div>
            <label htmlFor="box_id">Box ID</label>
            <input
              id="box_id"
              name="box_id"
              value={form.box_id}
              onChange={handleChange}
              placeholder="Enter unique box ID"
              required
            />
          </div>

          <div>
            <label htmlFor="quantity">Quantity</label>
            <input
              id="quantity"
              name="quantity"
              type="number"
              min="0"
              step="1"
              value={form.quantity}
              onChange={handleChange}
              required
            />
          </div>

          <h3>Warehouse Location</h3>

          <div>
            <label htmlFor="building_id">Building ID</label>
            <input
              id="building_id"
              name="building_id"
              value={form.building_id}
              onChange={handleChange}
              placeholder="Building ID"
            />
          </div>

          <div>
            <label htmlFor="floor_id">Floor ID</label>
            <input
              id="floor_id"
              name="floor_id"
              value={form.floor_id}
              onChange={handleChange}
              placeholder="Floor ID"
            />
          </div>

          <div>
            <label htmlFor="rack_id">Rack ID</label>
            <input
              id="rack_id"
              name="rack_id"
              value={form.rack_id}
              onChange={handleChange}
              placeholder="Rack ID"
            />
          </div>

          <div>
            <label htmlFor="level_id">Level ID</label>
            <input
              id="level_id"
              name="level_id"
              value={form.level_id}
              onChange={handleChange}
              placeholder="Level ID"
            />
          </div>

          <div>
            <label htmlFor="column_id">Column ID</label>
            <input
              id="column_id"
              name="column_id"
              value={form.column_id}
              onChange={handleChange}
              placeholder="Column ID"
            />
          </div>

          <button type="submit" disabled={saving}>
            {saving
              ? "Saving..."
              : editingId
                ? "Update Stock"
                : "Add Stock"}
          </button>

          {editingId && (
            <button type="button" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </form>
      </section>

      <section>
        <h2>Current Inventory</h2>

        {loading ? (
          <p>Loading inventory...</p>
        ) : boxes.length === 0 ? (
          <p>No stock boxes available.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Size</th>
                <th>Colour</th>
                <th>Box ID</th>
                <th>Quantity</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {boxes.map((box) => (
                <tr key={box.id}>
                  <td>{box.item_name}</td>
                  <td>{box.size || "—"}</td>
                  <td>{box.colour || "—"}</td>
                  <td>{box.box_id}</td>
                  <td>{box.quantity}</td>

                  <td>
                    <button
                      type="button"
                      onClick={() => handleEdit(box)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleClear(box)}
                    >
                      Clear Stock
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(box)}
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
      {showDuplicateModal && (
        <div className="delete-modal-overlay">
          <div className="delete-modal" role="dialog" aria-modal="true" aria-labelledby="duplicate-warning-title">
            <h2 id="duplicate-warning-title">Duplicate Part Found</h2>
            <p>The same item name, size, and colour already exist in another box:</p>
            <ul>
              {duplicateMatches.map((box) => (
                <li key={box.id}>
                  {box.box_id} — {box.item_name}, {box.size || "No size"}, {box.colour || "No colour"} (Quantity: {box.quantity})
                </li>
              ))}
            </ul>
            <p className="delete-warning">
              Cancel to review the existing stock, or continue to add this part to a separate box.
            </p>
            <div className="delete-modal-actions">
              <button
                type="button"
                className="cancel-delete"
                disabled={saving}
                onClick={() => {
                  setShowDuplicateModal(false);
                  setDuplicateMatches([]);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="confirm-delete"
                disabled={saving}
                onClick={continueDuplicateSave}
              >
                {saving ? "Saving..." : "Continue Anyway"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showActionModal && pendingAction && (
  <div className="delete-modal-overlay">
    <div className="delete-modal">
      <h2>
        {pendingAction.type === "clear"
          ? "Confirm Clear Stock"
          : "Confirm Delete Box"}
      </h2>

      <p>
        {pendingAction.type === "clear"
          ? `Are you sure you want to clear the quantity in ${pendingAction.box.box_id}?`
          : `Are you sure you want to delete ${pendingAction.box.box_id}?`}
      </p>

      <p className="delete-warning">
        {pendingAction.type === "clear"
          ? "The stock quantity will become zero. The box will remain in the warehouse."
          : "This action will permanently remove this stock box."}
      </p>

      <div className="delete-modal-actions">
        <button
          type="button"
          className="cancel-delete"
          disabled={processingAction}
          onClick={() => {
            setShowActionModal(false);
            setPendingAction(null);
          }}
        >
          Cancel
        </button>

        <button
          type="button"
          className="confirm-delete"
          disabled={processingAction}
          onClick={confirmStockAction}
        >
          {processingAction
            ? "Processing..."
            : pendingAction.type === "clear"
              ? "Yes, Clear Stock"
              : "Yes, Delete"}
        </button>
      </div>
    </div>
  </div>
)}
    </main>
  );
}

export default ManageStock;
