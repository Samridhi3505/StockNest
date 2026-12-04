
import { useEffect, useState } from "react";
import "../styles/Crew.css";
const API_URL = "https://stocknest-a8s5.onrender.com/api";

function Crew() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    username: "",
    password: "",
    role: "viewer"
  });

  const [editingId, setEditingId] = useState(null);

  // Fetch all users
  const fetchUsers = async () => {
    try {
      setLoading(true);

      const response = await fetch(`${API_URL}/users`, {
        credentials: "include"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load users.");
      }

      setUsers(data.users || []);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Handle form inputs
  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  // Add or update user
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    try {
      const url = editingId
        ? `${API_URL}/users/${editingId}`
        : `${API_URL}/users`;

      const method = editingId ? "PUT" : "POST";

      const body = editingId
        ? { role: form.role }
        : form;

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
        throw new Error(data.message || "Operation failed.");
      }

      setMessage(
        editingId
          ? "User updated successfully."
          : "User created successfully."
      );

      setForm({
        username: "",
        password: "",
        role: "viewer"
      });

      setEditingId(null);
      fetchUsers();

    } catch (error) {
      setMessage(error.message);
    }
  };

  // Start editing a user
  const handleEdit = (user) => {
    setEditingId(user.id);

    setForm({
      username: user.username,
      password: "",
      role: user.role
    });

    setMessage("");
  };

  // Cancel editing
  const cancelEdit = () => {
    setEditingId(null);

    setForm({
      username: "",
      password: "",
      role: "viewer"
    });
  };

  // Delete user
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this user?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API_URL}/users/${id}`, {
        method: "DELETE",
        credentials: "include"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete user.");
      }

      setMessage("User deleted successfully.");
      fetchUsers();

    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <main>
      <h1>Crew Management</h1>

      <p>Manage warehouse users and their access roles.</p>

      {message && <p>{message}</p>}

      <section>
        <h2>{editingId ? "Edit User Role" : "Add New User"}</h2>

        <form onSubmit={handleSubmit}>
          {!editingId && (
            <>
              <div>
                <label>Username</label>
                <input
                  type="text"
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  placeholder="Enter username"
                  minLength={3}
                  required
                />
              </div>

              <div>
                <label>Temporary Password</label>
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter temporary password"
                  minLength={8}
                  required
                />
              </div>
            </>
          )}

          <div>
            <label>User Role</label>

            <select
              name="role"
              value={form.role}
              onChange={handleChange}
              required
            >
              <option value="admin">Admin</option>
              <option value="floor_manager">Floor Manager</option>
              <option value="viewer">Viewer</option>
            </select>
          </div>

          <button type="submit">
            {editingId ? "Update Role" : "Create User"}
          </button>

          {editingId && (
            <button type="button" onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </form>
      </section>

      <section>
        <h2>Warehouse Team</h2>

        {loading ? (
          <p>Loading users...</p>
        ) : users.length === 0 ? (
          <p>No users found.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Username</th>
                <th>Role</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.id}</td>
                  <td>{user.username}</td>
                  <td>{user.role}</td>

                  <td>
                    <button
                      type="button"
                      onClick={() => handleEdit(user)}
                    >
                      Edit Role
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(user.id)}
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
    </main>
  );
}

export default Crew;
