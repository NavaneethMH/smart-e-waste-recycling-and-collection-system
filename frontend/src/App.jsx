import React, { useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import AuthModal from "./components/AuthModal";
import Dashboard from "./components/Dashboard";
import ItemSubmission from "./components/ItemSubmission";
import CollectionMap from "./components/CollectionMap";
import { apiRequest, getAuthToken, removeAuthToken } from "./services/api";
import "./App.css";

export default function App() {
  const [user, setUser] = useState(null);
  const [currentTab, setCurrentTab] = useState("dashboard");
  const [checkingAuth, setCheckingAuth] = useState(true);

  const fetchCurrentUser = async () => {
    const token = getAuthToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    try {
      const userData = await apiRequest("/auth/me");
      setUser(userData);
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

  const handleLogout = () => {
    removeAuthToken();
    setUser(null);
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
            <AuthModal onLoginSuccess={(u) => setUser(u)} />
          </div>
        ) : (
          <div className="view-container">
            {currentTab === "dashboard" && (
              <Dashboard onNavigateSubmit={() => setCurrentTab("submit")} />
            )}
            {currentTab === "submit" && (
              <ItemSubmission onItemSubmitted={() => setCurrentTab("dashboard")} />
            )}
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
