
import { useEffect, useState } from "react";
import "../styles/History.css";

const API_URL = "https://stocknest-a8s5.onrender.com/api";

function History() {
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [boxId, setBoxId] = useState("");
  const [timeline, setTimeline] = useState([]);
  const [timelineMessage, setTimelineMessage] = useState("");

  const [warehouse, setWarehouse] = useState([]);
  const [floorId, setFloorId] = useState("");
  const [snapshotDate, setSnapshotDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [snapshot, setSnapshot] = useState(null);
  const [snapshotMessage, setSnapshotMessage] = useState("");

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch(`${API_URL}/history`, {
        credentials: "include"
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.message);

      setHistory(data.history || []);
    } catch (error) {
      setMessage(error.message || "Unable to load history.");
    } finally {
      setLoading(false);
    }
  };

  const fetchWarehouse = async () => {
    try {
      const response = await fetch(`${API_URL}/warehouse/map`, {
        credentials: "include"
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.message);

      setWarehouse(data.floors || []);
    } catch (error) {
      setMessage(error.message || "Unable to load floors.");
    }
  };

  useEffect(() => {
    fetchHistory();
    fetchWarehouse();
  }, []);

  const parseSnapshot = (value) => {
    if (!value) return {};

    try {
      return typeof value === "string" ? JSON.parse(value) : value;
    } catch {
      return {};
    }
  };

  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString();
  };

  const filteredHistory = history.filter((record) => {
    const before = parseSnapshot(record.before_data);
    const after = parseSnapshot(record.after_data);

    const itemName = after.item_name || before.item_name || "";
    const box = after.box_id || before.box_id || "";
    const action = (record.action || "").toLowerCase();

    const matchesSearch = [
      itemName,
      box,
      record.username || "",
      action
    ].some((value) =>
      String(value).toLowerCase().includes(search.toLowerCase())
    );

    const matchesAction =
      actionFilter === "all" ||
      action.includes(actionFilter);

    const recordDate = record.changed_at
      ? String(record.changed_at).slice(0, 10)
      : "";

    return matchesSearch &&
      matchesAction &&
      (!dateFilter || recordDate === dateFilter);
  });

  const fetchTimeline = async () => {
    if (!boxId.trim()) {
      setTimelineMessage("Enter a box database ID.");
      return;
    }

    try {
      setTimelineMessage("");
      setTimeline([]);

      const response = await fetch(
        `${API_URL}/history/location/${encodeURIComponent(boxId.trim())}`,
        { credentials: "include" }
      );

      const data = await response.json();

      if (!response.ok) throw new Error(data.message);

      setTimeline(data.timeline || []);

      if (!data.timeline?.length) {
        setTimelineMessage("No history found for this box.");
      }
    } catch (error) {
      setTimelineMessage(error.message || "Unable to load timeline.");
    }
  };

  const fetchSnapshot = async () => {
    if (!floorId || !snapshotDate) {
      setSnapshotMessage("Select a floor and date.");
      return;
    }

    try {
      setSnapshotMessage("");
      setSnapshot(null);

      const params = new URLSearchParams({
        floor_id: floorId,
        date: snapshotDate
      });

      const response = await fetch(
        `${API_URL}/history/floor-snapshot?${params}`,
        { credentials: "include" }
      );

      const data = await response.json();

      if (!response.ok) throw new Error(data.message);

      setSnapshot(data);
    } catch (error) {
      setSnapshotMessage(error.message || "Unable to load snapshot.");
    }
  };

  return (
    <main className="history-page">
      <h1>Stock History</h1>

      <p>
        View stock changes, location timelines and historical floor snapshots.
      </p>

      <button type="button" onClick={fetchHistory}>
        Refresh History
      </button>

      {message && <p role="alert">{message}</p>}

      <section>
        <h2>Location Timeline</h2>

        <p>
          Enter the internal numeric database ID of a box to view its complete history.
        </p>

        <input
          type="number"
          min="1"
          placeholder="Enter box database ID"
          value={boxId}
          onChange={(e) => setBoxId(e.target.value)}
        />

        <button type="button" onClick={fetchTimeline}>
          View Timeline
        </button>

        {timelineMessage && <p>{timelineMessage}</p>}

        {timeline.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>User</th>
                <th>Action</th>
                <th>Previous Quantity</th>
                <th>New Quantity</th>
                <th>Previous Box</th>
                <th>Current Box</th>
              </tr>
            </thead>

            <tbody>
              {timeline.map((record) => {
                const before = record.before_data || {};
                const after = record.after_data || {};

                return (
                  <tr key={record.id}>
                    <td>{formatDate(record.changed_at)}</td>
                    <td>{record.username || "—"}</td>
                    <td>{record.action}</td>
                    <td>{before.quantity ?? "—"}</td>
                    <td>{after.quantity ?? "—"}</td>
                    <td>{before.box_id || "—"}</td>
                    <td>{after.box_id || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2>Historical Floor Snapshot</h2>

        <label htmlFor="snapshot-floor">Select Floor</label>

        <select
          id="snapshot-floor"
          value={floorId}
          onChange={(e) => setFloorId(e.target.value)}
        >
          <option value="">Choose a floor</option>
          {warehouse.map((floor) => (
            <option key={floor.id} value={floor.id}>
              {floor.building_name} - {floor.name}
            </option>
          ))}
        </select>

        <label htmlFor="snapshot-date">Select Date</label>

        <input
          id="snapshot-date"
          type="date"
          value={snapshotDate}
          onChange={(e) => setSnapshotDate(e.target.value)}
        />

        <button type="button" onClick={fetchSnapshot}>
          View Floor Snapshot
        </button>

        {snapshotMessage && <p>{snapshotMessage}</p>}

        {snapshot && (
          <div>
            <h3>
              {snapshot.floor.building_name} - {snapshot.floor.name}
            </h3>

            <p>Snapshot date: {snapshot.date}</p>
            <p>Total boxes: {snapshot.total_boxes}</p>
            <p>Total quantity: {snapshot.total_quantity}</p>

            {snapshot.boxes.length === 0 ? (
              <p>No stock boxes recorded for this floor on this date.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Box ID</th>
                    <th>Item</th>
                    <th>Size</th>
                    <th>Colour</th>
                    <th>Quantity</th>
                    <th>Column</th>
                    <th>Changed on Selected Date</th>
                  </tr>
                </thead>

                <tbody>
                  {snapshot.boxes.map((box) => (
                    <tr
                      
                      style={{
                        background: box.changed_on_selected_date
                          ? ""
                          : "transparent"
                      }}
                    >
                      <td>{box.box_id}</td>
                      <td>{box.item_name}</td>
                      <td>{box.size || "—"}</td>
                      <td>{box.colour || "—"}</td>
                      <td>{box.quantity}</td>
                      <td>{box.column_id}</td>
                      <td>
                        {box.changed_on_selected_date ? "Yes" : "No"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      <section>
        <h2>Filter History</h2>

        <label htmlFor="history-search">Search</label>
        <input
          id="history-search"
          type="text"
          placeholder="Search item, box ID or username..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <label htmlFor="action-filter">Action Type</label>
        <select
          id="action-filter"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
        >
          <option value="all">All Actions</option>
          <option value="add">Add</option>
          <option value="update">Update</option>
          <option value="delete">Delete</option>
          <option value="clear">Clear</option>
          <option value="move">Move</option>
        </select>

        <label htmlFor="date-filter">Filter by Date</label>
        <input
          id="date-filter"
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        />

        <button
          type="button"
          onClick={() => {
            setSearch("");
            setActionFilter("all");
            setDateFilter("");
          }}
        >
          Clear Filters
        </button>
      </section>

      {loading ? (
        <p>Loading history...</p>
      ) : filteredHistory.length === 0 ? (
        <p>No history records found.</p>
      ) : (
        <section>
          <h2>Activity Records</h2>
          <p>Showing {filteredHistory.length} record(s).</p>

          <table>
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>User</th>
                <th>Action</th>
                <th>Item</th>
                <th>Box ID</th>
                <th>Previous Quantity</th>
                <th>New Quantity</th>
                <th>Previous Box</th>
              </tr>
            </thead>

            <tbody>
              {filteredHistory.map((record) => {
                const before = parseSnapshot(record.before_data);
                const after = parseSnapshot(record.after_data);

                return (
                  <tr key={record.id}>
                    <td>{formatDate(record.changed_at)}</td>
                    <td>{record.username || "—"}</td>
                    <td>{record.action || "—"}</td>
                    <td>{after.item_name || before.item_name || "—"}</td>
                    <td>{after.box_id || before.box_id || "—"}</td>
                    <td>{before.quantity ?? "—"}</td>
                    <td>{after.quantity ?? "—"}</td>
                    <td>{before.box_id || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}

export default History;
