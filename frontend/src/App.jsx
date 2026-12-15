import React, { lazy, Suspense, useState, useEffect } from "react";
import Navbar from "./components/Navbar";
import LandingPage from "./components/LandingPage";
import { ToastProvider, SkeletonBlock } from "./components/ui";
import { apiRequest, getAuthToken, removeAuthToken } from "./services/api";
import "./App.css";

// Each role downloads only its own portal; visitors download none of them
const CustomerDashboard = lazy(() => import("./components/CustomerDashboard"));
const AdminDashboard = lazy(() => import("./components/AdminDashboard"));
const CollectorDashboard = lazy(() => import("./components/CollectorDashboard"));
const OrgAdminDashboard = lazy(() => import("./components/OrgAdminDashboard"));
const ItemSubmission = lazy(() => import("./components/ItemSubmission"));
const CollectionMap = lazy(() => import("./components/CollectionMap"));

function PageFallback() {
  return (
    <div className="page-fallback" aria-busy="true" aria-label="Loading this page">
      <SkeletonBlock height={40} />
      <SkeletonBlock height={96} />
      <SkeletonBlock height={240} />
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [currentTab, setCurrentTab] = useState("dashboard");
  const [checkingAuth, setCheckingAuth] = useState(true);
  // Which account form the landing page shows; `n` changes on every request so it refocuses
  const [access, setAccess] = useState({ mode: "login", n: 0 });
  const openAccess = (mode) => setAccess((a) => ({ mode, n: a.n + 1 }));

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
    window.scrollTo(0, 0);
    setUser(loggedInUser);
    setCurrentTab(getDefaultTabForRole(loggedInUser.role));
  };

  const handleLogout = () => {
    removeAuthToken();
    setUser(null);
    setCurrentTab("dashboard");
    setAccess({ mode: "login", n: 0 });
    window.scrollTo(0, 0);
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
        onSignIn={() => openAccess("login")}
        currentTab={currentTab}
        setCurrentTab={goTo}
      />

      <main className={user ? "main-content" : "main-content main-landing"} id="main" tabIndex={-1}>
        {!user ? (
          <LandingPage access={access} onOpenAccess={openAccess} onLoginSuccess={handleLoginSuccess} />
        ) : (
          <Suspense fallback={<PageFallback />}>
          {/* Keyed by page so each one fades in. The organisation portal keeps a
              single key because it stays mounted while its sections change. */}
          <div className="view-container page-enter" key={user.role === "org_admin" ? "org" : currentTab}>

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
          </Suspense>
        )}
      </main>

      <footer className="app-footer">
        <p>Smart E-Waste Recycling and Collection System &copy; 2026</p>
      </footer>
    </div>
    </ToastProvider>
  );
}
