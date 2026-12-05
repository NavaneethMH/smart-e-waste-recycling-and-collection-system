import React, { useEffect, useState, useCallback } from "react";
import {
  fetchAdminStats, fetchAdminUsers, fetchAdminItems,
  fetchAdminCollectors, fetchAdminCollectionRequests, fetchAdminHandovers,
  fetchAllOrganizations, updateOrgVerification, updateUserRole
} from "../services/api";
import {
  Users, Package, TrendingUp, CheckCircle,
  Shield, RefreshCw, Truck, Building2,
  ShieldCheck, XCircle
} from "lucide-react";

/* ── Helpers ──────────────────────────────────────────────── */
const fmt = (n) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (s) => s ? new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function StatusBadge({ status }) {
  return <span className={`status-badge status-${status}`}>{status.replace(/_/g, " ")}</span>;
}

/* ── Overview Sub-Tab ─────────────────────────────────────── */
function OverviewSubTab({ stats }) {
  if (!stats) return null;
  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: "rgba(16,185,129,0.1)", color: "#10B981" }}>
            <Users size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{stats.users?.total ?? "—"}</div>
            <div className="stat-label">
              Total Users&nbsp;
              <span style={{ color: "var(--color-text-tertiary)" }}>
                ({stats.users?.customers ?? 0} cust · {stats.users?.collectors ?? 0} coll)
              </span>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: "rgba(59,130,246,0.1)", color: "#3B82F6" }}>
            <Package size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{stats.items?.total ?? "—"}</div>
            <div className="stat-label">
              E-Waste Items&nbsp;
              <span style={{ color: "var(--color-text-tertiary)" }}>
                ({stats.items?.completed ?? 0} completed)
              </span>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: "rgba(168,85,247,0.1)", color: "#A855F7" }}>
            <TrendingUp size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value" style={{ fontSize: "1.1rem" }}>
              {fmt(stats.financials?.total_provisional_value ?? 0)}
            </div>
            <div className="stat-label">Provisional Valuations Issued</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: "rgba(245,158,11,0.1)", color: "#F59E0B" }}>
            <Truck size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{stats.handovers_count ?? "—"}</div>
            <div className="stat-label">Partner Handover Records</div>
          </div>
        </div>
      </div>

      {/* Item lifecycle breakdown */}
      {stats.items && (
        <div className="card" style={{ marginTop: "1.5rem" }}>
          <div className="card-header">
            <div className="card-title"><Package size={16} aria-hidden="true" /> Item Lifecycle Breakdown</div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
            {[
              ["Submitted",  stats.items.submitted,  "status-submitted"],
              ["Assessed",   stats.items.assessed,   "status-assessed"],
              ["Inspected",  stats.items.inspected,  "status-inspected"],
              ["Completed",  stats.items.completed,  "status-completed"],
            ].map(([label, count, cls]) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.88rem" }}>
                <span className={`status-badge ${cls}`}>{label}</span>
                <strong style={{ fontFamily: "var(--font-mono)" }}>{count ?? 0}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {stats.financials?.total_final_value > 0 && (
        <div className="card" style={{ marginTop: "1rem" }}>
          <div className="stat-label">Total Final Transaction Value</div>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: "1.5rem", fontWeight: 700, color: "var(--color-eco-accent)", marginTop: "4px" }}>
            {fmt(stats.financials.total_final_value)}
          </div>
        </div>
      )}
    </>
  );
}

/* ── Users Sub-Tab ────────────────────────────────────────── */
function UsersSubTab({ users, roleUpdating, onRoleChange }) {
  if (!users.length) {
    return <div className="empty-state"><Users size={40} className="empty-icon" /><h3>No users registered</h3></div>;
  }
  return (
    <div className="table-wrap items-table-card">
      <table className="items-table" aria-label="User accounts">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Registered</th>
            <th scope="col">Status</th>
            <th scope="col">Current Role</th>
            <th scope="col">Change Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td><strong>{u.full_name}</strong></td>
              <td style={{ color: "var(--color-text-secondary)", fontSize: "0.85rem" }}>{u.email}</td>
              <td>{fmtDate(u.created_at)}</td>
              <td>
                <span className={`status-badge ${u.is_active ? "status-completed" : "status-rejected"}`}>
                  {u.is_active ? "Active" : "Inactive"}
                </span>
              </td>
              <td>
                <span className={`role-pill role-${u.role}`}>{u.role.replace("_", " ").toUpperCase()}</span>
              </td>
              <td>
                <select
                  className="role-select"
                  value={u.role}
                  disabled={roleUpdating === u.id}
                  onChange={(e) => onRoleChange(u.id, e.target.value)}
                  aria-label={`Change role for ${u.full_name}`}
                >
                  <option value="customer">Customer</option>
                  <option value="collector">Collector</option>
                  <option value="org_admin">Org Admin</option>
                  <option value="admin">Administrator</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── Items Sub-Tab ────────────────────────────────────────── */
function ItemsSubTab({ items }) {
  if (!items.length) {
    return <div className="empty-state"><Package size={40} className="empty-icon" /><h3>No items submitted yet</h3></div>;
  }
  return (
    <div className="table-wrap items-table-card">
      <table className="items-table" aria-label="All submitted items">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Category</th>
            <th scope="col">Status</th>
            <th scope="col">Submitted</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td><strong>{item.item_name}</strong></td>
              <td><span className="category-pill">{item.item_category}</span></td>
              <td><StatusBadge status={item.status} /></td>
              <td>{fmtDate(item.submitted_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── Logistics Sub-Tab ────────────────────────────────────── */
function LogisticsSubTab({ requests, handovers }) {
  return (
    <>
      <div className="admin-section">
        <div className="section-title"><Truck size={18} aria-hidden="true" /> Doorstep Collection Requests</div>
        {!requests.length ? (
          <div className="empty-state" style={{ padding: "2rem" }}>
            <Truck size={36} className="empty-icon" /><p>No collection requests yet.</p>
          </div>
        ) : (
          <div className="table-wrap items-table-card">
            <table className="items-table" aria-label="Collection requests">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Pickup Address</th>
                  <th>Status</th>
                  <th>Collector</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.item_name}</strong></td>
                    <td style={{ fontSize: "0.82rem" }}>{r.pickup_address}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td style={{ color: "var(--color-text-secondary)" }}>{r.collector_name || "Unassigned"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="admin-section">
        <div className="section-title"><CheckCircle size={18} aria-hidden="true" /> Partner Handover Records</div>
        {!handovers.length ? (
          <div className="empty-state" style={{ padding: "2rem" }}>
            <CheckCircle size={36} className="empty-icon" /><p>No partner handovers recorded yet.</p>
          </div>
        ) : (
          <div className="table-wrap items-table-card">
            <table className="items-table" aria-label="Partner handover records">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Partner Facility</th>
                  <th>Collector</th>
                  <th>Status</th>
                  <th>Handed Over</th>
                </tr>
              </thead>
              <tbody>
                {handovers.map((h) => (
                  <tr key={h.id}>
                    <td><strong>{h.item_name}</strong></td>
                    <td>{h.partner_name}</td>
                    <td>{h.collector_name}</td>
                    <td><StatusBadge status={h.transfer_status} /></td>
                    <td>{fmtDate(h.handed_over_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* ── Organisations Sub-Tab ────────────────────────────────── */
function OrgsSubTab({ orgs, onVerificationChange }) {
  const [updating, setUpdating] = useState(null);
  const [error, setError] = useState("");

  const handleAction = async (orgId, status) => {
    setUpdating(orgId + status);
    setError("");
    try {
      await onVerificationChange(orgId, status);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(null);
    }
  };

  if (!orgs.length) {
    return (
      <div className="empty-state">
        <Building2 size={40} className="empty-icon" aria-hidden="true" />
        <h3>No organisations registered</h3>
        <p>Organisations will appear here once they register on the platform.</p>
      </div>
    );
  }

  return (
    <>
      {error && <div className="error-badge" role="alert">{error}</div>}
      <div className="table-wrap items-table-card">
        <table className="items-table" aria-label="Registered organisations">
          <thead>
            <tr>
              <th scope="col">Organisation Name</th>
              <th scope="col">Registration No.</th>
              <th scope="col">Contact Email</th>
              <th scope="col">Verification</th>
              <th scope="col">Registered</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {orgs.map((org) => (
              <tr key={org.id}>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <strong>{org.name}</strong>
                    {org.verification_status === "verified" && (
                      <ShieldCheck size={14} color="var(--color-eco-accent)" aria-label="Verified" />
                    )}
                  </div>
                </td>
                <td><code className="code-id">{org.registration_number || "—"}</code></td>
                <td style={{ fontSize: "0.82rem", color: "var(--color-text-secondary)" }}>
                  {org.contact_email || "—"}
                </td>
                <td><StatusBadge status={org.verification_status} /></td>
                <td>{fmtDate(org.created_at)}</td>
                <td>
                  <div className="btn-row">
                    {org.verification_status !== "verified" && (
                      <button
                        className="primary-btn"
                        style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                        disabled={updating === org.id + "verified"}
                        onClick={() => handleAction(org.id, "verified")}
                        aria-label={`Verify ${org.name}`}
                      >
                        <ShieldCheck size={12} aria-hidden="true" />
                        {updating === org.id + "verified" ? "…" : "Verify"}
                      </button>
                    )}
                    {org.verification_status !== "suspended" && (
                      <button
                        className="danger-btn"
                        style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                        disabled={updating === org.id + "suspended"}
                        onClick={() => handleAction(org.id, "suspended")}
                        aria-label={`Suspend ${org.name}`}
                      >
                        <XCircle size={12} aria-hidden="true" />
                        {updating === org.id + "suspended" ? "…" : "Suspend"}
                      </button>
                    )}
                    {org.verification_status === "suspended" && (
                      <button
                        className="secondary-btn"
                        style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                        disabled={updating === org.id + "pending_verification"}
                        onClick={() => handleAction(org.id, "pending_verification")}
                        aria-label={`Reactivate ${org.name}`}
                      >
                        {updating === org.id + "pending_verification" ? "…" : "Reactivate"}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ── AdminDashboard ───────────────────────────────────────── */
export default function AdminDashboard({ currentSubTab = "overview" }) {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [collectors, setCollectors] = useState([]);
  const [requests, setRequests] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [roleUpdating, setRoleUpdating] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsData, usersData, itemsData, collectorsData, requestsData, handoversData, orgsData] =
        await Promise.all([
          fetchAdminStats(),
          fetchAdminUsers().catch(() => []),
          fetchAdminItems().catch(() => []),
          fetchAdminCollectors().catch(() => []),
          fetchAdminCollectionRequests().catch(() => []),
          fetchAdminHandovers().catch(() => []),
          fetchAllOrganizations().catch(() => []),
        ]);
      setStats(statsData);
      setUsers(Array.isArray(usersData) ? usersData : []);
      setItems(Array.isArray(itemsData) ? itemsData : []);
      setCollectors(Array.isArray(collectorsData) ? collectorsData : []);
      setRequests(Array.isArray(requestsData) ? requestsData : []);
      setHandovers(Array.isArray(handoversData) ? handoversData : []);
      setOrgs(Array.isArray(orgsData) ? orgsData : []);
    } catch (err) {
      setError(err.message || "Failed to load administrative data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRoleChange = async (userId, newRole) => {
    setRoleUpdating(userId);
    try {
      await updateUserRole(userId, newRole);
      setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, role: newRole } : u));
    } catch (err) {
      setError(err.message);
    } finally {
      setRoleUpdating(null);
    }
  };

  const handleOrgVerification = async (orgId, status) => {
    await updateOrgVerification(orgId, status);
    setOrgs((prev) => prev.map((o) => o.id === orgId ? { ...o, verification_status: status } : o));
  };

  if (loading) {
    return <div className="loading-state"><RefreshCw size={18} aria-hidden="true" /> Loading administration hub…</div>;
  }

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h2 className="dashboard-title">Platform Administration Hub</h2>
          <p className="dashboard-subtitle">
            System-wide oversight, user roles, e-waste lifecycle, organisations and partner handovers.
          </p>
        </div>
        <button className="icon-btn" onClick={loadData} title="Refresh" aria-label="Refresh all data">
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>

      {error && <div className="error-badge" role="alert">{error}</div>}

      {/* Stats always shown */}
      {stats && <OverviewSubTab stats={stats} />}

      {/* Sub-tab content */}
      <div style={{ marginTop: "2rem" }}>
        {(currentSubTab === "overview" || currentSubTab === "users") && (
          <div className="admin-section">
            <div className="section-title"><Shield size={18} aria-hidden="true" /> User Accounts &amp; Role-Based Access</div>
            <UsersSubTab users={users} roleUpdating={roleUpdating} onRoleChange={handleRoleChange} />
          </div>
        )}

        {(currentSubTab === "overview" || currentSubTab === "items") && (
          <div className="admin-section">
            <div className="section-title"><Package size={18} aria-hidden="true" /> E-Waste Submissions</div>
            <ItemsSubTab items={items} />
          </div>
        )}

        {(currentSubTab === "overview" || currentSubTab === "logistics") && (
          <LogisticsSubTab
            requests={requests}
            handovers={handovers}
          />
        )}

        {(currentSubTab === "overview" || currentSubTab === "orgs") && (
          <div className="admin-section">
            <div className="section-title"><Building2 size={18} aria-hidden="true" /> Registered Organisations</div>
            <OrgsSubTab orgs={orgs} onVerificationChange={handleOrgVerification} />
          </div>
        )}
      </div>
    </div>
  );
}
