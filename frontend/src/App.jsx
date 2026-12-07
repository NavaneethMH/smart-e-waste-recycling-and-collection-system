import React, { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import AuthModal from "./components/AuthModal";
import CustomerDashboard from "./components/CustomerDashboard";
import AdminDashboard from "./components/AdminDashboard";
import CollectorDashboard from "./components/CollectorDashboard";
import OrgAdminDashboard from "./components/OrgAdminDashboard";
import ItemSubmission from "./components/ItemSubmission";
import CollectionMap from "./components/CollectionMap";
import { ToastProvider, SkeletonBlock } from "./components/ui";
import { apiRequest, getAuthToken, removeAuthToken } from "./services/api";
import "./App.css";

export default function App() {
  const [user, setUser] = useState(null);
  const [currentTab, setCurrentTab] = useState("dashboard");
  const [checkingAuth, setCheckingAuth] = useState(true);

  const getDefaultTabForRole = (role) => {
    if (role === "admin")     return "admin-overview";
    if (role === "collector") return "collector-tasks";
    if (role === "org_admin") return "org-overview";
    return "dashboard";
  };

  const fetchCurrentUser = async () => {
    const token = getAuthToken();
    if (!token) { setCheckingAuth(false); return; }
    try {
      const userData = await apiRequest("/auth/me");
      setUser(userData);
      setCurrentTab(getDefaultTabForRole(userData.role));
    } catch {
      removeAuthToken();
      setUser(null);
    } finally {
      setCheckingAuth(false);
    }
  };

  useEffect(() => { fetchCurrentUser(); }, []);

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    setCurrentTab(getDefaultTabForRole(loggedInUser.role));
  };

  const handleLogout = () => {
    removeAuthToken();
    setUser(null);
    setCurrentTab("dashboard");
  };

  // Changing section moves focus to the page so keyboard users start at the top
  const goTo = (tab) => {
    setCurrentTab(tab);
    requestAnimationFrame(() => document.getElementById("main")?.focus({ preventScroll: false }));
  };

  if (checkingAuth) {
    return (
      <div className="loading-screen" aria-busy="true" aria-label="Loading your account">
        <div className="boot-skeleton">
          <SkeletonBlock height={40} />
          <SkeletonBlock height={96} />
          <SkeletonBlock height={240} />
        </div>
      </div>
    );
  }

  return (
    <ToastProvider>
    <div className="app-container">
      <a href="#main" className="skip-link">Skip to main content</a>
      <Navbar
        user={user}
        onLogout={handleLogout}
        currentTab={currentTab}
        setCurrentTab={goTo}
      />

      <main className="main-content" id="main" tabIndex={-1}>
        {!user ? (
          <div className="auth-wrapper">
            <AuthModal onLoginSuccess={handleLoginSuccess} />
          </div>
        ) : (
          <div className="view-container">

            {/* ── Customer ────────────────────────────────────── */}
            {user.role === "customer" && (
              <>
                {currentTab === "dashboard" && (
                  <CustomerDashboard userId={user.id} onNavigateSubmit={() => goTo("submit")} onNavigateMap={() => goTo("map")} />
                )}
                {currentTab === "submit" && (
                  <ItemSubmission onItemSubmitted={() => goTo("dashboard")} onNavigateMap={() => goTo("map")} />
                )}
                {currentTab === "map" && <CollectionMap />}
              </>
            )}

            {/* ── Collector ───────────────────────────────────── */}
            {user.role === "collector" && (
              <>
                {currentTab === "collector-tasks" && <CollectorDashboard />}
                {currentTab === "map" && <CollectionMap />}
              </>
            )}

            {/* ── Organization Administrator ───────────────────── */}
            {user.role === "org_admin" && (
              <>
                {/* One mounted dashboard, so switching sections doesn't refetch */}
                {currentTab.startsWith("org-") && (
                  <OrgAdminDashboard activeTab={currentTab.slice("org-".length)} onNavigate={(s) => goTo(`org-${s}`)} />
                )}
              </>
            )}

            {/* ── Platform Administrator ───────────────────────── */}
            {user.role === "admin" && (
              <>
                {currentTab === "admin-overview"  && <AdminDashboard currentSubTab="overview" currentUserId={user.id} onNavigate={(s) => goTo(`admin-${s}`)} />}
                {currentTab === "admin-users"     && <AdminDashboard currentSubTab="users" currentUserId={user.id} onNavigate={(s) => goTo(`admin-${s}`)} />}
                {currentTab === "admin-items"     && <AdminDashboard currentSubTab="items" currentUserId={user.id} onNavigate={(s) => goTo(`admin-${s}`)} />}
                {currentTab === "admin-logistics" && <AdminDashboard currentSubTab="logistics" currentUserId={user.id} onNavigate={(s) => goTo(`admin-${s}`)} />}
                {currentTab === "admin-orgs"      && <AdminDashboard currentSubTab="orgs" currentUserId={user.id} onNavigate={(s) => goTo(`admin-${s}`)} />}
                {currentTab === "map"             && <CollectionMap />}
              </>
            )}

          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>Smart E-Waste Recycling and Collection System &copy; 2026</p>
      </footer>
    </div>
    </ToastProvider>
  );
}
