import React, { useEffect, useState } from "react";
import { Recycle, LogOut, Menu, X } from "lucide-react";
import { IconButton, humanize } from "./ui";
import { scrollBehavior } from "./motion";

// Destinations per role; the active section drives App's currentTab
function linksFor(role) {
  if (role === "customer") {
    return [
      { tab: "dashboard", label: "My Submissions" },
      { tab: "submit", label: "Submit E-Waste" },
      { tab: "map", label: "Drop-off points" },
    ];
  }
  if (role === "collector") {
    return [
      { tab: "collector-tasks", label: "Field Pickups" },
      { tab: "map", label: "Drop-off points" },
    ];
  }
  if (role === "org_admin") {
    return [
      { tab: "org-overview", label: "Overview" },
      { tab: "org-pricing", label: "Pricing Rules" },
      { tab: "org-offers", label: "Issued Offers" },
      { tab: "org-dispatch", label: "Dispatch" },
      { tab: "org-payments", label: "Payments" },
      { tab: "org-employees", label: "Collectors" },
    ];
  }
  if (role === "admin") {
    return [
      { tab: "admin-overview", label: "Overview" },
      { tab: "admin-users", label: "Users" },
      { tab: "admin-items", label: "Submissions" },
      { tab: "admin-logistics", label: "Logistics" },
      { tab: "admin-orgs", label: "Organisations" },
      { tab: "map", label: "Drop-off points" },
    ];
  }
  return [];
}

const HOME_TAB = { customer: "dashboard", collector: "collector-tasks", org_admin: "org-overview", admin: "admin-overview" };

export default function Navbar({ user, onLogout, onSignIn, currentTab, setCurrentTab: selectTab }) {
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
    <nav className="navbar" aria-label="Main navigation">
      <div className="nav-container">
        <button
          type="button"
          className="nav-brand"
          onClick={() => {
            if (user) setCurrentTab(HOME_TAB[role] || "dashboard");
            else window.scrollTo({ top: 0, behavior: scrollBehavior() });
          }}
          aria-label="Smart E-Waste, go to home"
        >
          <Recycle className="nav-brand-icon" size={24} aria-hidden="true" />
          <span>
            <span className="brand-title" style={{ display: "block" }}>Smart E-Waste</span>
            <span className="brand-subtitle" style={{ display: "block" }}>Recycling &amp; Collection</span>
          </span>
        </button>

        {user && (
          <IconButton
            className="plain"
            wrapClassName="nav-toggle"
            label={menuOpen ? "Close menu" : "Open menu"}
            icon={menuOpen ? X : Menu}
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="nav-menu"
            tooltipSide="left"
          />
        )}

        {user && (
          <div id="nav-menu" className={`nav-menu ${menuOpen ? "open" : ""}`}>
            <ul className="nav-links" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {linksFor(role).map((l) => (
                <li key={l.tab} style={{ display: "flex" }}>
                  <button
                    type="button"
                    className={`nav-btn ${currentTab === l.tab ? "active" : ""}`}
                    onClick={() => setCurrentTab(l.tab)}
                    aria-current={currentTab === l.tab ? "page" : undefined}
                    style={{ width: "100%" }}
                  >
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>

            <div className="nav-user-info">
              <span className="user-name">
                <span className="user-full-name">{user.full_name}</span>
                <span className="role-label">{humanize(role)}</span>
              </span>
              <IconButton label="Sign out" icon={LogOut} onClick={onLogout} tooltipSide="left" />
            </div>
          </div>
        )}

        {!user && (
          <button type="button" className="nav-signin" onClick={onSignIn}>Sign in</button>
        )}
      </div>
    </nav>
  );
}
