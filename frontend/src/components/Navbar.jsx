import React, { useEffect, useState } from "react";
import {
  Recycle, LogOut, User, Package, MapPin, ClipboardList,
  Shield, Users, Truck, BarChart2, Building2, Settings,
  FileText, Send, UserCheck, Wallet, Menu, X
} from "lucide-react";

export default function Navbar({ user, onLogout, currentTab, setCurrentTab: selectTab }) {
  const role = user?.role || "customer";
  const [menuOpen, setMenuOpen] = useState(false);
  // A different account (or signing out) starts with the menu closed
  useEffect(() => setMenuOpen(false), [user?.id]);
  // Every navigation also closes the mobile menu
  const setCurrentTab = (tab) => {
    setMenuOpen(false);
    selectTab(tab);
  };

  return (
    <nav className="navbar" role="navigation" aria-label="Main navigation">
      <div className="nav-container">

        {/* Brand */}
        <div className="nav-brand" onClick={() => setCurrentTab("dashboard")} role="link" tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && setCurrentTab("dashboard")}
          aria-label="Smart E-Waste System home">
          <Recycle className="nav-brand-icon" size={26} aria-hidden="true" />
          <div>
            <div className="brand-title">Smart E-Waste</div>
            <div className="brand-subtitle">Recycling &amp; Collection</div>
          </div>
        </div>

        {/* Navigation links — role-scoped */}
        {user && (
          <button
            type="button"
            className="nav-toggle"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="nav-menu"
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        )}

        {user && (
          <div id="nav-menu" className={`nav-menu ${menuOpen ? "open" : ""}`}>
          <div className="nav-links" role="menubar">

            {/* ── Customer ────────────────────────────────── */}
            {role === "customer" && (
              <>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "dashboard" ? "active" : ""}`}
                  onClick={() => setCurrentTab("dashboard")}
                  aria-current={currentTab === "dashboard" ? "page" : undefined}
                >
                  <Package size={16} aria-hidden="true" /> <span>My Submissions</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "submit" ? "active" : ""}`}
                  onClick={() => setCurrentTab("submit")}
                  aria-current={currentTab === "submit" ? "page" : undefined}
                >
                  <ClipboardList size={16} aria-hidden="true" /> <span>Submit E-Waste</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "map" ? "active" : ""}`}
                  onClick={() => setCurrentTab("map")}
                  aria-current={currentTab === "map" ? "page" : undefined}
                >
                  <MapPin size={16} aria-hidden="true" /> <span>Drop-off points</span>
                </button>
              </>
            )}

            {/* ── Collector ───────────────────────────────── */}
            {role === "collector" && (
              <>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "collector-tasks" ? "active" : ""}`}
                  onClick={() => setCurrentTab("collector-tasks")}
                  aria-current={currentTab === "collector-tasks" ? "page" : undefined}
                >
                  <Truck size={16} aria-hidden="true" /> <span>Field Pickups</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "map" ? "active" : ""}`}
                  onClick={() => setCurrentTab("map")}
                  aria-current={currentTab === "map" ? "page" : undefined}
                >
                  <MapPin size={16} aria-hidden="true" /> <span>Drop-off points</span>
                </button>
              </>
            )}

            {/* ── Organization Admin ───────────────────────── */}
            {role === "org_admin" && (
              <>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "org-overview" ? "active" : ""}`}
                  onClick={() => setCurrentTab("org-overview")}
                  aria-current={currentTab === "org-overview" ? "page" : undefined}
                >
                  <BarChart2 size={16} aria-hidden="true" /> <span>Overview</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "org-pricing" ? "active" : ""}`}
                  onClick={() => setCurrentTab("org-pricing")}
                  aria-current={currentTab === "org-pricing" ? "page" : undefined}
                >
                  <Settings size={16} aria-hidden="true" /> <span>Pricing Rules</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "org-offers" ? "active" : ""}`}
                  onClick={() => setCurrentTab("org-offers")}
                  aria-current={currentTab === "org-offers" ? "page" : undefined}
                >
                  <FileText size={16} aria-hidden="true" /> <span>Issued Offers</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "org-dispatch" ? "active" : ""}`}
                  onClick={() => setCurrentTab("org-dispatch")}
                  aria-current={currentTab === "org-dispatch" ? "page" : undefined}
                >
                  <Send size={16} aria-hidden="true" /> <span>Dispatch</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "org-payments" ? "active" : ""}`}
                  onClick={() => setCurrentTab("org-payments")}
                  aria-current={currentTab === "org-payments" ? "page" : undefined}
                >
                  <Wallet size={16} aria-hidden="true" /> <span>Payments</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "org-employees" ? "active" : ""}`}
                  onClick={() => setCurrentTab("org-employees")}
                  aria-current={currentTab === "org-employees" ? "page" : undefined}
                >
                  <UserCheck size={16} aria-hidden="true" /> <span>Collectors</span>
                </button>
              </>
            )}

            {/* ── Platform Admin ───────────────────────────── */}
            {role === "admin" && (
              <>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "admin-overview" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-overview")}
                  aria-current={currentTab === "admin-overview" ? "page" : undefined}
                >
                  <Shield size={16} aria-hidden="true" /> <span>Overview</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "admin-users" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-users")}
                  aria-current={currentTab === "admin-users" ? "page" : undefined}
                >
                  <Users size={16} aria-hidden="true" /> <span>Users</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "admin-items" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-items")}
                  aria-current={currentTab === "admin-items" ? "page" : undefined}
                >
                  <Package size={16} aria-hidden="true" /> <span>Submissions</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "admin-logistics" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-logistics")}
                  aria-current={currentTab === "admin-logistics" ? "page" : undefined}
                >
                  <Truck size={16} aria-hidden="true" /> <span>Logistics</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "admin-orgs" ? "active" : ""}`}
                  onClick={() => setCurrentTab("admin-orgs")}
                  aria-current={currentTab === "admin-orgs" ? "page" : undefined}
                >
                  <Building2 size={16} aria-hidden="true" /> <span>Organisations</span>
                </button>
                <button
                  role="menuitem"
                  className={`nav-btn ${currentTab === "map" ? "active" : ""}`}
                  onClick={() => setCurrentTab("map")}
                  aria-current={currentTab === "map" ? "page" : undefined}
                >
                  <MapPin size={16} aria-hidden="true" /> <span>Map</span>
                </button>
              </>
            )}

          </div>

            {/* ── User info + logout ───────────────────────── */}
            <div className="nav-sep" aria-hidden="true" />
            <div className="nav-user-info">
              <User size={15} aria-hidden="true" />
              <span className="user-name" title={user.full_name}>
                <span className="user-full-name">{user.full_name}</span>
                <span className={`role-pill role-${role}`} aria-label={`Role: ${role}`}>
                  {role.replace("_", " ").replace(/^./, (c) => c.toUpperCase())}
                </span>
              </span>
              <button
                className="logout-btn"
                onClick={onLogout}
                title="Log out"
                aria-label="Log out"
              >
                <LogOut size={15} aria-hidden="true" />
              </button>
            </div>

          </div>
        )}
      </div>
    </nav>
  );
}
