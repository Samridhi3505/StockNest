
import { useState } from "react";
import "../styles/Auth.css";

function AdminSetup() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSetup = async (e) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (username.trim().length < 3) {
      setError("Username must contain at least 3 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        "https://stocknest-a8s5.onrender.com/api/auth/setup-admin",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          credentials: "include",
          body: JSON.stringify({
            username: username.trim(),
            password
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Admin setup failed."
        );
      }

      window.location.href = "/dashboard";

    } catch (err) {
      console.error("Admin setup error:", err);
      setError(err.message || "Unable to create admin account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo">S</div>
          <h1>Initial Admin Setup</h1>
          <p>Create the first administrator account</p>
        </div>

        <form className="auth-form" onSubmit={handleSetup}>
          <div className="form-group">
            <label>Admin Username</label>
            <input
              type="text"
              placeholder="Create username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              minLength={3}
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              placeholder="Create password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          <div className="form-group">
            <label>Confirm Password</label>
            <input
              type="password"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          {error && (
            <div className="auth-error">{error}</div>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? "Creating account..." : "Create Admin Account"}
          </button>
        </form>

        <div className="auth-footer">
          Only the first administrator can be created here.
        </div>
      </div>
    </div>
  );
}

export default AdminSetup;
