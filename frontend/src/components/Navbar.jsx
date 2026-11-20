import React from "react";
import {
  Recycle, LogOut, User, Package, MapPin, ClipboardList,
  Shield, Users, Truck, CheckCircle, ClipboardCheck
} from "lucide-react";

export default function Navbar({ user, onLogout, currentTab, setCurrentTab }) {
  const role = user?.role || "customer";

  return (
    <nav className="navbar">
      <div className="nav-container">
        <div className="nav-brand" onClick={() => setCurrentTab("dashboard")}>
          <Recycle className="nav-icon" size={28} />
          <span className="brand-title">Smart E-Waste System</span>
        </div>

        {user && (
          <div className="nav-links">
            {/* Customer Navigation */}
            {role === "customer" && (
              <>
                <button
                  className={`nav-btn ${currentTab === "dashboard" ? "active" : ""}`}
                  onClick={() => setCurrentTab("dashboard")}
                >
                  <Package size={18} />
                  <span>My Submissions</span>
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
                  <span>Collection Hubs</span>
                </button>
              </>
            )}

            {/* Collector Navigation */}
            {role === "collector" && (
              <>
                <button
                  className={`nav-btn ${currentTab === "collector-tasks" ? "active" : ""}`}
                  onClick={() => setCurrentTab("collector-tasks")}
                >
                  <Truck size={18} />
                  <span>Field Pickups</span>
                </button>
                <button
                  className={`nav-btn ${currentTab === "map" ? "active" : ""}`}
                  onClick={() => setCurrentTab("map")}
                >
                  <MapPin size={18} />
                  <span>Hub Network</span>
                </button>
              </>
            )}

            {/* Administrator Navigation */}
            {role === "admin" && (
              <>
                <button
                  className={`nav-btn ${currentTab === "admin-overview" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-overview")}
                >
                  <Shield size={18} />
                  <span>Admin Hub</span>
                </button>
                <button
                  className={`nav-btn ${currentTab === "admin-users" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-users")}
                >
                  <Users size={18} />
                  <span>Users & Roles</span>
                </button>
                <button
                  className={`nav-btn ${currentTab === "admin-items" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-items")}
                >
                  <Package size={18} />
                  <span>E-Waste Submissions</span>
                </button>
                <button
                  className={`nav-btn ${currentTab === "admin-logistics" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-logistics")}
                >
                  <Truck size={18} />
                  <span>Logistics & Handovers</span>
                </button>
                <button
                  className={`nav-btn ${currentTab === "map" ? "active" : ""}`}
                  onClick={() => setCurrentTab("map")}
                >
                  <MapPin size={18} />
                  <span>Facility Map</span>
                </button>
              </>
            )}

            {/* User Session Info */}
            <div className="nav-user-info">
              <User size={16} />
              <span className="user-name">
                {user.full_name} <span className={`role-pill role-${role}`}>{role.toUpperCase()}</span>
              </span>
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
