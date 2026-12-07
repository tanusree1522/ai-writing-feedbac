// Page layout and routes. Which pages a user can open depends on their role.
import { useEffect } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import { logEvent } from "./api.js";
import AuthPage from "./pages/AuthPage.jsx";
import WritePage from "./pages/WritePage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";

const STAFF_ROLES = ["instructor", "admin"];

export default function App() {
  const { user, checking, signOut } = useAuth();
  const location = useLocation();

  // Log a page view every time the page changes.
  useEffect(() => {
    if (user) logEvent("page_view", { page: location.pathname });
  }, [user, location.pathname]);

  if (checking) return <p className="center">Loading…</p>;
  if (!user) return <AuthPage />;

  const isStaff = STAFF_ROLES.includes(user.role);

  return (
    <>
      <header className="topbar">
        <strong>Writing Feedback</strong>
        <nav>
          <Link to="/write">Write</Link>
          {isStaff && <Link to="/dashboard">Dashboard</Link>}
        </nav>
        <span className="who">
          {user.displayName} ({user.role})
          <button className="link" onClick={signOut}>
            Sign out
          </button>
        </span>
      </header>
      <main>
        <Routes>
          <Route path="/write" element={<WritePage />} />
          <Route
            path="/dashboard"
            element={isStaff ? <DashboardPage /> : <Navigate to="/write" replace />}
          />
          <Route path="*" element={<Navigate to={isStaff ? "/dashboard" : "/write"} replace />} />
        </Routes>
      </main>
    </>
  );
}
