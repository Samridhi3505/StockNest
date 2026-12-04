
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "../styles/Dashboard.css";
const API_URL = "https://stocknest-a8s5.onrender.com/api";

function Dashboard() {
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalQuantity: 0,
    totalBoxes: 0,
    lowStockItems: 0
  });

  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch(`${API_URL}/dashboard`, {
        credentials: "include"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load dashboard.");
      }

      setStats({
        totalProducts: data.stats?.totalProducts ?? 0,
        totalQuantity: data.stats?.totalQuantity ?? 0,
        totalBoxes: data.stats?.totalBoxes ?? 0,
        lowStockItems: data.stats?.lowStockItems ?? 0
      });

      setRecentActivity(data.recentActivity || []);

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return date;

    return parsedDate.toLocaleString();
  };

  return (
    <main>
      <h1>Warehouse Dashboard</h1>

      <p>
        Welcome to your Warehouse Stock Locator.
        Monitor stock levels and warehouse activity from here.
      </p>

      <button type="button" onClick={fetchDashboard}>
        Refresh Dashboard
      </button>

      {message && (
        <p role="alert">{message}</p>
      )}

      {loading ? (
        <p>Loading dashboard...</p>
      ) : (
        <>
          <section>
            <h2>Warehouse Overview</h2>

            <div>
              <article>
                <h3>Total Products</h3>
                <p>{stats.totalProducts}</p>
              </article>

              <article>
                <h3>Total Stock Quantity</h3>
                <p>{stats.totalQuantity}</p>
              </article>

              <article>
                <h3>Total Boxes</h3>
                <p>{stats.totalBoxes}</p>
              </article>

              <article>
                <h3>Low Stock Items</h3>
                <p>{stats.lowStockItems}</p>
              </article>
            </div>
          </section>

          <section>
            <h2>Quick Actions</h2>

            <nav>
              <ul>
                <li>
                  <Link to="/find-stock">Find Stock</Link>
                </li>

                <li>
                  <Link to="/rack-map">View Rack Map</Link>
                </li>

                <li>
                  <Link to="/manage-stock">Manage Stock</Link>
                </li>

                <li>
                  <Link to="/history">View Stock History</Link>
                </li>

                <li>
                  <Link to="/crew">Manage Crew</Link>
                </li>

                <li>
                  <Link to="/warehouse-management">
                    Warehouse Management
                  </Link>
                </li>
              </ul>
            </nav>
          </section>

          <section>
            <h2>Recent Warehouse Activity</h2>

            {recentActivity.length === 0 ? (
              <p>No recent activity available.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Item</th>
                    <th>User</th>
                    <th>Date and Time</th>
                  </tr>
                </thead>

                <tbody>
                  {recentActivity.map((activity, index) => (
                    <tr key={activity.id ?? index}>
                      <td>
                        {activity.action || activity.action_type || "Activity"}
                      </td>

                      <td>
                        {activity.item_name || activity.box_id || "—"}
                      </td>

                      <td>
                        {activity.username || "—"}
                      </td>

                      <td>
                        {formatDate(
                          activity.created_at || activity.timestamp
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </main>
  );
}

export default Dashboard;

