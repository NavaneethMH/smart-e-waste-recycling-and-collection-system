import React from "react";
import { Recycle, LogOut, User, Package, MapPin, ClipboardList } from "lucide-react";

export default function Navbar({ user, onLogout, currentTab, setCurrentTab }) {
  return (
    <nav className="navbar">
      <div className="nav-container">
        <div className="nav-brand" onClick={() => setCurrentTab("dashboard")}>
          <Recycle className="nav-icon" size={28} />
          <span className="brand-title">Smart E-Waste System</span>
        </div>

        {user && (
          <div className="nav-links">
            <button
              className={`nav-btn ${currentTab === "dashboard" ? "active" : ""}`}
              onClick={() => setCurrentTab("dashboard")}
            >
              <Package size={18} />
              <span>Dashboard</span>
            </button>
            <button
              className={`nav-btn ${currentTab === "submit" ? "active" : ""}`}
              onClick={() => setCurrentTab("submit")}
            >
              <ClipboardList size={18} />
              <span>Submit E-Waste</span>
            </button>
            <button
              className={`nav-btn ${currentTab === "map" ? "active" : ""}`}
              onClick={() => setCurrentTab("map")}
            >
              <MapPin size={18} />
              <span>Collection Map</span>
            </button>

            <div className="nav-user-info">
              <User size={16} />
              <span className="user-name">{user.full_name} ({user.role})</span>
              <button className="logout-btn" onClick={onLogout} title="Log out">
                <LogOut size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
