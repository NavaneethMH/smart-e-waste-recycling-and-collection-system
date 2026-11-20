import React, { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import {
  Users, Package, TrendingUp, CheckCircle, Clock,
  Shield, AlertCircle, RefreshCw, Truck
} from "lucide-react";

export default function AdminDashboard({ currentSubTab = "overview" }) {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [collectors, setCollectors] = useState([]);
  const [requests, setRequests] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [roleUpdating, setRoleUpdating] = useState(null);
  const [selectedCollector, setSelectedCollector] = useState({});

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [statsData, usersData, itemsData, collectorsData, requestsData, handoversData] =
        await Promise.all([
          apiRequest("/admin/stats"),
          apiRequest("/admin/users"),
          apiRequest("/items/"),
          apiRequest("/admin/collectors"),
          apiRequest("/admin/collection-requests"),
          apiRequest("/admin/handovers")
        ]);

      setStats(statsData);
      setUsers(usersData);
      setItems(itemsData);
      setCollectors(collectorsData);
      setRequests(requestsData);
      setHandovers(handoversData);
    } catch (err) {
      setError(err.message || "Failed to load administrative data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRoleChange = async (userId, newRole) => {
    setRoleUpdating(userId);
    try {
      await apiRequest(`/admin/users/${userId}/role`, "PATCH", { role: newRole });
      setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u));
    } catch (err) {
      alert("Error updating role: " + err.message);
    } finally {
      setRoleUpdating(null);
    }
  };

  const handleAssignCollector = async (requestId, collectorId) => {
    if (!collectorId) return;
    try {
      await apiRequest("/admin/assign-collector", "POST", {
        request_id: requestId,
        collector_id: collectorId
      });
      alert("Collector assigned successfully!");
      loadData();
    } catch (err) {
      alert("Error assigning collector: " + err.message);
    }
  };

  if (loading) {
    return <div className="loading-state">Loading administrator operations hub...</div>;
  }

  if (error) {
    return (
      <div className="error-badge" style={{ margin: "2rem auto", maxWidth: "800px" }}>
        <AlertCircle size={20} /> {error}
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h2>System Operations Hub (Administrator)</h2>
          <p className="subtitle">
            System-wide oversight, user roles, e-waste lifecycle verification, and partner handovers.
          </p>
        </div>
        <button className="secondary-btn" onClick={loadData} title="Refresh Live State">
          <RefreshCw size={16} /> Refresh Data
        </button>
      </div>

      {/* KPI Cards */}
      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon-wrapper" style={{ backgroundColor: "rgba(16, 185, 129, 0.1)", color: "#10b981" }}>
              <Users size={24} />
            </div>
            <div>
              <div className="stat-value">{stats.users.total}</div>
              <div className="stat-label">Total Users ({stats.users.customers} Cust, {stats.users.collectors} Coll)</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon-wrapper" style={{ backgroundColor: "rgba(59, 130, 246, 0.1)", color: "#3b82f6" }}>
              <Package size={24} />
            </div>
            <div>
              <div className="stat-value">{stats.items.total}</div>
              <div className="stat-label">E-Waste Items ({stats.items.completed} Completed)</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon-wrapper" style={{ backgroundColor: "rgba(168, 85, 247, 0.1)", color: "#a855f7" }}>
              <TrendingUp size={24} />
            </div>
            <div>
              <div className="stat-value">₹{stats.financials.total_provisional_value.toFixed(2)}</div>
              <div className="stat-label">Provisional Valuations Issued</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon-wrapper" style={{ backgroundColor: "rgba(245, 158, 11, 0.1)", color: "#f59e0b" }}>
              <Truck size={24} />
            </div>
            <div>
              <div className="stat-value">{stats.handovers_count}</div>
              <div className="stat-label">Partner Handover Records</div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Users Management */}
      {(currentSubTab === "overview" || currentSubTab === "users") && (
        <div className="admin-section" style={{ marginTop: "2rem" }}>
          <div className="section-title">
            <Shield size={20} />
            <h3>User Accounts & Role-Based Access</h3>
          </div>
          <div className="items-table-card">
            <table className="items-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Registered</th>
                  <th>Status</th>
                  <th>Current Role</th>
                  <th>Modify Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.full_name}</strong></td>
                    <td>{u.email}</td>
                    <td>{new Date(u.created_at).toLocaleDateString()}</td>
                    <td>
                      <span className={`status-badge ${u.is_active ? "status-completed" : "status-rejected"}`}>
                        {u.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <span className={`role-badge role-${u.role}`}>
                        {u.role.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <select
                        className="role-select"
                        value={u.role}
                        disabled={roleUpdating === u.id}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      >
                        <option value="customer">Customer</option>
                        <option value="collector">Collector</option>
                        <option value="partner">Partner</option>
                        <option value="admin">Administrator</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: E-Waste Lifecycle Tracking */}
      {(currentSubTab === "overview" || currentSubTab === "items") && (
        <div className="admin-section" style={{ marginTop: "2rem" }}>
          <div className="section-title">
            <Package size={20} />
            <h3>System-Wide E-Waste Submissions</h3>
          </div>
          <div className="items-table-card">
            <table className="items-table">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>Category</th>
                  <th>Brand / Model</th>
                  <th>Status</th>
                  <th>Customer ID</th>
                  <th>Submitted At</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.item_name}</strong></td>
                    <td><span className="category-pill">{item.item_category}</span></td>
                    <td>{item.brand ? `${item.brand} ${item.model || ""}` : "Unspecified"}</td>
                    <td><span className={`status-badge status-${item.status}`}>{item.status}</span></td>
                    <td><code className="code-id">{item.customer_id.substring(0, 8)}...</code></td>
                    <td>{new Date(item.submitted_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Collection Dispatching */}
      {(currentSubTab === "overview" || currentSubTab === "logistics") && (
        <div className="admin-section" style={{ marginTop: "2rem" }}>
          <div className="section-title">
            <Truck size={20} />
            <h3>Doorstep Pickups & Collector Assignments</h3>
          </div>
          <div className="items-table-card">
            <table className="items-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Pickup Address</th>
                  <th>Current Status</th>
                  <th>Assigned Collector</th>
                  <th>Dispatch Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: "1.5rem", color: "var(--text-muted)" }}>
                      No collection requests submitted yet.
                    </td>
                  </tr>
                ) : (
                  requests.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.item_name}</strong></td>
                      <td>{r.pickup_address}</td>
                      <td><span className={`status-badge status-${r.status}`}>{r.status}</span></td>
                      <td>{r.collector_name}</td>
                      <td>
                        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                          <select
                            className="role-select"
                            value={selectedCollector[r.id] || ""}
                            onChange={(e) => setSelectedCollector({ ...selectedCollector, [r.id]: e.target.value })}
                          >
                            <option value="">Select Collector...</option>
                            {collectors.map((c) => (
                              <option key={c.id} value={c.id}>{c.full_name}</option>
                            ))}
                          </select>
                          <button
                            className="primary-btn"
                            style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }}
                            onClick={() => handleAssignCollector(r.id, selectedCollector[r.id])}
                          >
                            Assign
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Handovers */}
      {(currentSubTab === "overview" || currentSubTab === "handovers") && (
        <div className="admin-section" style={{ marginTop: "2rem" }}>
          <div className="section-title">
            <CheckCircle size={20} />
            <h3>Recycling & Refurbishment Partner Handovers</h3>
          </div>
          <div className="items-table-card">
            <table className="items-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Partner Facility</th>
                  <th>Delivered By Collector</th>
                  <th>Transfer Status</th>
                  <th>Handover Notes</th>
                  <th>Handed Over At</th>
                </tr>
              </thead>
              <tbody>
                {handovers.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: "1.5rem", color: "var(--text-muted)" }}>
                      No partner handover records registered yet.
                    </td>
                  </tr>
                ) : (
                  handovers.map((h) => (
                    <tr key={h.id}>
                      <td><strong>{h.item_name}</strong></td>
                      <td>{h.partner_name}</td>
                      <td>{h.collector_name}</td>
                      <td><span className={`status-badge status-${h.transfer_status}`}>{h.transfer_status}</span></td>
                      <td>{h.handover_notes || "N/A"}</td>
                      <td>{new Date(h.handed_over_at).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
