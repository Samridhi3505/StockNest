
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  Outlet
} from "react-router-dom";

import { useEffect, useState } from "react";

import ChangePassword from "./pages/ChangePassword";
import Dashboard from "./pages/Dashboard";
import Crew from "./pages/Crew";
import FindStock from "./pages/FindStock";
import History from "./pages/History";
import ManageStock from "./pages/ManageStock";
import RackMap from "./pages/RackMap";
import WarehouseManagement from "./pages/WarehouseManagement";
import AdminSetup from "./pages/AdminSetup";
import Login from "./pages/Login";

const API_URL = "https://stocknest-a8s5.onrender.com/api";

// Normalize role names
function normalizeRole(role) {
  return String(role || "").toLowerCase().replace(/\s+/g, "_");
}

// Protected Route
function ProtectedRoute({ user, loading }) {
  if (loading) {
    return <p>Checking login...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  return <Outlet />;
}

// Role-based Route Protection
function RoleRoute({ user, allowedRoles }) {
  const role = normalizeRole(user?.role);

  return allowedRoles.includes(role)
    ? <Outlet />
    : <Navigate
        to={role === "viewer" ? "/find-stock" : "/dashboard"}
        replace
      />;
}

// Main Application Layout
function MainLayout({ user, onLogout }) {
  const role = normalizeRole(user?.role);

  const isAdmin = role === "admin";
  const isFloorManager = role === "floor_manager";

  return (
    <>
      <header>
        <h1>Warehouse Stock Locator</h1>

        <p>
  Welcome, {user.username} (
  {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
  )
</p>

        <button type="button" onClick={onLogout}>
          Logout
        </button>
      </header>

      <nav>
        <ul>
          <li>
            <Link to="/dashboard">Dashboard</Link>
          </li>

          <li>
            <Link to="/find-stock">Find Stock</Link>
          </li>

          <li>
            <Link to="/rack-map">Rack Map</Link>
          </li>

          {(isAdmin || isFloorManager) && (
            <li>
              <Link to="/manage-stock">Manage Stock</Link>
            </li>
          )}

          <li>
            <Link to="/history">History</Link>
          </li>

          {isAdmin && (
            <li>
              <Link to="/crew">Crew Management</Link>
            </li>
          )}

          {(isAdmin || isFloorManager) && (
            <li>
              <Link to="/warehouse-management">
                Warehouse Management
              </Link>
            </li>
          )}
        </ul>
      </nav>

      <Outlet />
    </>
  );
}

// Main App
function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Check existing login session
  useEffect(() => {
    const checkUser = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          credentials: "include"
        });

        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
        }
      } catch (error) {
        console.error("Authentication check failed:", error);
      } finally {
        setCheckingAuth(false);
      }
    };

    checkUser();
  }, []);

  // Logout
  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include"
      });
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      setUser(null);
      window.location.href = "/login";
    }
  };

  const role = normalizeRole(user?.role);

  const homePage =
    role === "viewer" ? "/find-stock" : "/dashboard";

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/setup-admin" element={<AdminSetup />} />
        <Route path="/login" element={<Login />} />

        {/* Temporary Password Change */}
        <Route
          path="/change-password"
          element={
            checkingAuth ? (
              <p>Checking login...</p>
            ) : !user ? (
              <Navigate to="/login" replace />
            ) : user.mustChangePassword ? (
              <ChangePassword />
            ) : (
              <Navigate to="/dashboard" replace />
            )
          }
        />

        {/* Login Protection */}
        <Route
          element={
            <ProtectedRoute
              user={user}
              loading={checkingAuth}
            />
          }
        >
          <Route
            element={
              <MainLayout
                user={user}
                onLogout={handleLogout}
              />
            }
          >
            {/* Accessible to all roles */}
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/find-stock" element={<FindStock />} />
            <Route path="/rack-map" element={<RackMap />} />
            <Route path="/history" element={<History />} />

            {/* Admin and Floor Manager */}
            <Route
              element={
                <RoleRoute
                  user={user}
                  allowedRoles={["admin", "floor_manager"]}
                />
              }
            >
              <Route
                path="/manage-stock"
                element={<ManageStock />}
              />

              <Route
                path="/warehouse-management"
                element={<WarehouseManagement />}
              />
            </Route>

            {/* Admin Only */}
            <Route
              element={
                <RoleRoute
                  user={user}
                  allowedRoles={["admin"]}
                />
              }
            >
              <Route path="/crew" element={<Crew />} />
            </Route>
          </Route>
        </Route>

        {/* Default Routes */}
        <Route
          path="/"
          element={
            checkingAuth ? (
              <p>Checking login...</p>
            ) : (
              <Navigate
                to={user ? homePage : "/login"}
                replace
              />
            )
          }
        />

        <Route
          path="*"
          element={
            checkingAuth ? (
              <p>Checking login...</p>
            ) : (
              <Navigate
                to={user ? homePage : "/login"}
                replace
              />
            )
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
