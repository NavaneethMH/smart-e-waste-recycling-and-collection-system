import React, { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import AuthModal from "./components/AuthModal";
import CustomerDashboard from "./components/CustomerDashboard";
import AdminDashboard from "./components/AdminDashboard";
import CollectorDashboard from "./components/CollectorDashboard";
import ItemSubmission from "./components/ItemSubmission";
import CollectionMap from "./components/CollectionMap";
import { apiRequest, getAuthToken, removeAuthToken } from "./services/api";
import "./App.css";

export default function App() {
  const [user, setUser] = useState(null);
  const [currentTab, setCurrentTab] = useState("dashboard");
  const [checkingAuth, setCheckingAuth] = useState(true);

  const getDefaultTabForRole = (role) => {
    if (role === "admin") return "admin-overview";
    if (role === "collector") return "collector-tasks";
    return "dashboard";
  };

  const fetchCurrentUser = async () => {
    const token = getAuthToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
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

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    setCurrentTab(getDefaultTabForRole(loggedInUser.role));
  };

  const handleLogout = () => {
    removeAuthToken();
    setUser(null);
    setCurrentTab("dashboard");
  };

  if (checkingAuth) {
    return <div className="loading-screen">Initializing Smart E-Waste Portal...</div>;
  }

  return (
    <div className="app-container">
      <Navbar
        user={user}
        onLogout={handleLogout}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
      />

      <main className="main-content">
        {!user ? (
          <div className="auth-wrapper">
            <AuthModal onLoginSuccess={handleLoginSuccess} />
          </div>
        ) : (
          <div className="view-container">
            {/* Customer Views */}
            {user.role === "customer" && (
              <>
                {currentTab === "dashboard" && (
                  <CustomerDashboard onNavigateSubmit={() => setCurrentTab("submit")} />
                )}
                {currentTab === "submit" && (
                  <ItemSubmission onItemSubmitted={() => setCurrentTab("dashboard")} />
                )}
              </>
            )}

            {/* Collector Views */}
            {user.role === "collector" && (
              <>
                {currentTab === "collector-tasks" && <CollectorDashboard />}
              </>
            )}

            {/* Administrator Views */}
            {user.role === "admin" && (
              <>
                {currentTab === "admin-overview" && <AdminDashboard currentSubTab="overview" />}
                {currentTab === "admin-users" && <AdminDashboard currentSubTab="users" />}
                {currentTab === "admin-items" && <AdminDashboard currentSubTab="items" />}
                {currentTab === "admin-logistics" && <AdminDashboard currentSubTab="logistics" />}
              </>
            )}

            {/* Common Map View (accessible by all roles) */}
            {currentTab === "map" && <CollectionMap />}
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>Smart E-Waste Recycling and Collection System &copy; 2026 | BCS586 Mini-Project | KSIT Bengaluru</p>
      </footer>
    </div>
  );
}
