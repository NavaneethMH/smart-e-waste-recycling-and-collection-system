import React, { useEffect, useState, useCallback } from "react";
import {
  fetchOrgProfile, fetchOrgPricingRules, createPricingRule,
  fetchOrgEmployees, addEmployee, fetchOrgOffers, assignCollector,
  fetchCollectorTasks
} from "../services/api";
import {
  BarChart2, Settings, FileText, Send, UserCheck,
  CheckCircle, AlertTriangle, RefreshCw, Plus, XCircle,
  ShieldCheck, Building2, Info, Users, Truck
} from "lucide-react";

/* ── Helpers ──────────────────────────────────────────────── */
const fmt = (n) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (s) => s ? new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function StatusBadge({ status }) {
  return <span className={`status-badge status-${status}`}>{status.replace(/_/g, " ")}</span>;
}

/* ── Overview Tab ─────────────────────────────────────────── */
function OverviewTab({ profile, offers, tasks }) {
  if (!profile) return <div className="loading-state"><RefreshCw size={18} /> Loading overview…</div>;

  const activeOffers  = offers.filter((o) => o.offer_status === "issued").length;
  const wonContracts  = offers.filter((o) => o.offer_status === "selected").length;
  const pendingTasks  = tasks.filter((t) => t.status === "assigned" || t.status === "in_transit").length;
  const totalRevenue  = offers
    .filter((o) => o.offer_status === "selected" && o.final_offer_amount)
    .reduce((s, o) => s + Number(o.final_offer_amount || 0), 0);

  return (
    <div>
      {/* KPI grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: "rgba(59,130,246,0.1)", color: "#60A5FA" }}>
            <FileText size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{activeOffers}</div>
            <div className="stat-label">Active Issued Offers</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: "var(--color-eco-dim)", color: "var(--color-eco-accent)" }}>
            <CheckCircle size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{wonContracts}</div>
            <div className="stat-label">Won Contracts</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: "rgba(217,119,6,0.1)", color: "#FCD34D" }}>
            <Truck size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{pendingTasks}</div>
            <div className="stat-label">Pending Pickups</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper" style={{ background: "rgba(139,92,246,0.1)", color: "#A78BFA" }}>
            <BarChart2 size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value" style={{ fontSize: "1.1rem" }}>{fmt(totalRevenue)}</div>
            <div className="stat-label">Total Revenue (Won)</div>
          </div>
        </div>
      </div>

      {/* Profile card */}
      <div className="card" style={{ marginTop: "1.5rem" }}>
        <div className="card-header">
          <div className="card-title"><Building2 size={18} aria-hidden="true" /> Organisation Profile</div>
          <StatusBadge status={profile.verification_status} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", fontSize: "0.88rem" }}>
          {[
            ["Registered Name", profile.name],
            ["Registration No.", profile.registration_number || "—"],
            ["Contact Email", profile.contact_email || "—"],
            ["Contact Phone", profile.contact_phone || "—"],
            ["Address", profile.address || "—"],
            ["Member Since", fmtDate(profile.created_at)],
          ].map(([label, val]) => (
            <div key={label}>
              <div className="stat-label">{label}</div>
              <div style={{ fontWeight: 600, color: "var(--color-text-primary)", marginTop: "2px" }}>{val}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Pricing Rules Tab ────────────────────────────────────── */
function PricingRulesTab({ profile, rules, onRuleCreated }) {
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    item_category: "Laptop",
    condition: "good",
    base_rate: "",
    rate_unit: "per_unit",
    margin_percentage: "0",
  });

  const isBlocked = profile && profile.verification_status !== "verified";

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await createPricingRule({
        item_category: form.item_category,
        condition: form.condition,
        base_rate: parseFloat(form.base_rate),
        rate_unit: form.rate_unit,
        margin_percentage: parseFloat(form.margin_percentage),
      });
      setShowAdd(false);
      setForm({ item_category: "Laptop", condition: "good", base_rate: "", rate_unit: "per_unit", margin_percentage: "0" });
      onRuleCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {isBlocked && (
        <div className="verification-banner pending">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Verification Required</strong> — Your organisation must be verified before creating pricing rules.
            Contact the platform administrator.
          </div>
        </div>
      )}

      {/* Rate direction note */}
      <div className="alert alert-info" style={{ marginBottom: "1.25rem" }}>
        <Info size={15} aria-hidden="true" />
        <div>
          <strong>Pricing Policy:</strong> A positive <code>margin_percentage</code> increases your purchase offer above base rate.
          A negative value decreases it. This is your internal offer computation — customers see only the resulting provisional amount.
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <div className="section-title" style={{ marginBottom: 0 }}>
          <Settings size={18} aria-hidden="true" /> Pricing Rules ({rules.length})
        </div>
        {!isBlocked && (
          <button className="primary-btn" onClick={() => setShowAdd(true)}>
            <Plus size={15} aria-hidden="true" /> Add Rule
          </button>
        )}
      </div>

      {rules.length === 0 ? (
        <div className="empty-state">
          <Settings size={40} className="empty-icon" aria-hidden="true" />
          <h3>No pricing rules configured</h3>
          <p>Create rules per item category and condition to participate in automatic offer generation.</p>
        </div>
      ) : (
        <div className="pricing-rule-grid">
          {rules.map((rule) => (
            <div key={rule.id} className={`pricing-rule-card ${!rule.is_active ? "archived" : ""}`}>
              <div style={{ fontSize: "0.9rem", fontWeight: 700, marginBottom: "0.5rem" }}>
                {rule.item_category} — <span style={{ color: "var(--color-text-secondary)", fontWeight: 500 }}>{rule.condition}</span>
              </div>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: "1.3rem", fontWeight: 700, color: "var(--color-eco-accent)" }}>
                {fmt(rule.base_rate)}
                <span style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)", fontWeight: 400 }}> / {rule.rate_unit}</span>
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)", marginTop: "0.4rem" }}>
                Margin: <strong style={{ color: parseFloat(rule.margin_percentage) >= 0 ? "var(--color-eco-accent)" : "var(--color-danger)" }}>
                  {parseFloat(rule.margin_percentage) >= 0 ? "+" : ""}{rule.margin_percentage}%
                </strong>
              </div>
              <div style={{ fontSize: "0.72rem", color: "var(--color-text-tertiary)", marginTop: "0.25rem" }}>
                v{rule.version_number || 1} · {fmtDate(rule.created_at)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Rule Modal */}
      {showAdd && (
        <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="add-rule-title">
          <div className="modal-card" style={{ maxWidth: "500px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
              <h3 id="add-rule-title" style={{ fontSize: "1.05rem" }}>Add Pricing Rule</h3>
              <button className="icon-btn" onClick={() => setShowAdd(false)} aria-label="Close"><XCircle size={18} /></button>
            </div>
            {error && <div className="error-badge" role="alert">{error}</div>}
            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="rule-category">Item Category</label>
                  <select id="rule-category" name="item_category" className="form-select" value={form.item_category} onChange={handleChange}>
                    {["Laptop","Desktop","Mobile","Tablet","Television","Refrigerator","Washing Machine","Air Conditioner","Printer","Other"].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="rule-condition">Condition</label>
                  <select id="rule-condition" name="condition" className="form-select" value={form.condition} onChange={handleChange}>
                    <option value="good">Good</option>
                    <option value="mild">Mild</option>
                    <option value="damaged">Damaged</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="rule-base">Base Rate (₹)</label>
                  <input id="rule-base" type="number" name="base_rate" min="0" step="0.01" required
                    className="form-input" value={form.base_rate} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label htmlFor="rule-unit">Rate Unit</label>
                  <select id="rule-unit" name="rate_unit" className="form-select" value={form.rate_unit} onChange={handleChange}>
                    <option value="per_unit">Per Unit</option>
                    <option value="per_kg">Per Kg</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="rule-margin">Margin Percentage (%)</label>
                <input id="rule-margin" type="number" name="margin_percentage" step="0.1"
                  className="form-input" value={form.margin_percentage} onChange={handleChange} />
                <span style={{ fontSize: "0.72rem", color: "var(--color-text-tertiary)" }}>
                  Positive = offer above base rate · Negative = offer below base rate
                </span>
              </div>
              <div className="btn-row" style={{ marginTop: "0.5rem" }}>
                <button type="submit" className="primary-btn full-width" disabled={submitting}>
                  {submitting ? "Creating…" : "Create Rule"}
                </button>
                <button type="button" className="secondary-btn" onClick={() => setShowAdd(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Issued Offers Tab ────────────────────────────────────── */
function IssuedOffersTab({ offers }) {
  if (offers.length === 0) {
    return (
      <div className="empty-state">
        <FileText size={40} className="empty-icon" aria-hidden="true" />
        <h3>No offers issued yet</h3>
        <p>Offers are generated automatically when eligible items are submitted and your pricing rules match.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap items-table-card">
      <table className="items-table" aria-label="Issued marketplace offers">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Category</th>
            <th scope="col">Provisional Amount</th>
            <th scope="col">Rate Unit</th>
            <th scope="col">Status</th>
            <th scope="col">Issued</th>
          </tr>
        </thead>
        <tbody>
          {offers.map((o) => (
            <tr key={o.id}>
              <td><strong>{o.item_name || "—"}</strong></td>
              <td><span className="category-pill">{o.item_category || "—"}</span></td>
              <td><span className="amount">{fmt(o.provisional_amount)}</span></td>
              <td style={{ color: "var(--color-text-secondary)", fontSize: "0.82rem" }}>{o.rate_unit || "—"}</td>
              <td><StatusBadge status={o.offer_status} /></td>
              <td>{fmtDate(o.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── Dispatch Tab ─────────────────────────────────────────── */
function DispatchTab({ offers, employees, onAssigned }) {
  const [selectedCollector, setSelectedCollector] = useState({});
  const [assigning, setAssigning] = useState(null);
  const [error, setError] = useState("");

  const wonOffers = offers.filter((o) => o.offer_status === "selected");
  const collectors = employees.filter((e) => e.role === "collector" || e.collector_user_id);

  const handleAssign = async (collectionRequestId, offerId) => {
    const collectorUserId = selectedCollector[offerId];
    if (!collectorUserId) return;
    setAssigning(offerId);
    setError("");
    try {
      await assignCollector(collectionRequestId, collectorUserId);
      onAssigned();
    } catch (err) {
      setError(err.message);
    } finally {
      setAssigning(null);
    }
  };

  return (
    <div>
      <div className="section-title"><Send size={18} aria-hidden="true" /> Pickup Dispatch ({wonOffers.length} won contracts)</div>
      {error && <div className="error-badge" role="alert">{error}</div>}
      {wonOffers.length === 0 ? (
        <div className="empty-state">
          <Send size={40} className="empty-icon" aria-hidden="true" />
          <h3>No won contracts to dispatch</h3>
          <p>Contracts appear here once a customer selects your offer.</p>
        </div>
      ) : (
        <div className="table-wrap items-table-card">
          <table className="items-table" aria-label="Won contracts for dispatch">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">Assign Collector</th>
              </tr>
            </thead>
            <tbody>
              {wonOffers.map((o) => (
                <tr key={o.id}>
                  <td><strong>{o.item_name || "—"}</strong></td>
                  <td><span className="amount">{fmt(o.provisional_amount)}</span></td>
                  <td><StatusBadge status={o.offer_status} /></td>
                  <td>
                    <div className="btn-row">
                      <select
                        className="role-select"
                        value={selectedCollector[o.id] || ""}
                        onChange={(e) => setSelectedCollector({ ...selectedCollector, [o.id]: e.target.value })}
                        aria-label="Select collector"
                      >
                        <option value="">Select collector…</option>
                        {collectors.map((c) => (
                          <option key={c.collector_user_id || c.id} value={c.collector_user_id || c.id}>
                            {c.full_name || c.collector_name || c.email}
                          </option>
                        ))}
                      </select>
                      <button
                        className="primary-btn"
                        style={{ padding: "4px 12px", fontSize: "0.8rem" }}
                        disabled={!selectedCollector[o.id] || assigning === o.id}
                        onClick={() => handleAssign(o.collection_request_id, o.id)}
                      >
                        {assigning === o.id ? "Assigning…" : "Assign"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ── Employees Tab ────────────────────────────────────────── */
function EmployeesTab({ employees, onEmployeeAdded }) {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ email: "", full_name: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await addEmployee({ email: form.email, full_name: form.full_name });
      setShowAdd(false);
      setForm({ email: "", full_name: "" });
      onEmployeeAdded();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <div className="section-title" style={{ marginBottom: 0 }}>
          <Users size={18} aria-hidden="true" /> Collector Directory ({employees.length})
        </div>
        <button className="primary-btn" onClick={() => setShowAdd(true)}>
          <Plus size={15} aria-hidden="true" /> Add Collector
        </button>
      </div>

      {employees.length === 0 ? (
        <div className="empty-state">
          <UserCheck size={40} className="empty-icon" aria-hidden="true" />
          <h3>No collectors registered</h3>
          <p>Add collectors by their registered email to enable dispatch assignment.</p>
        </div>
      ) : (
        <div className="table-wrap items-table-card">
          <table className="items-table" aria-label="Organisation collectors">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Added</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((e, idx) => (
                <tr key={e.collector_user_id || e.id || idx}>
                  <td><strong>{e.full_name || e.collector_name || "—"}</strong></td>
                  <td style={{ color: "var(--color-text-secondary)" }}>{e.email || "—"}</td>
                  <td>{fmtDate(e.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAdd && (
        <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="add-emp-title">
          <div className="modal-card" style={{ maxWidth: "440px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
              <h3 id="add-emp-title" style={{ fontSize: "1.05rem" }}>Add Collector</h3>
              <button className="icon-btn" onClick={() => setShowAdd(false)} aria-label="Close"><XCircle size={18} /></button>
            </div>
            {error && <div className="error-badge" role="alert">{error}</div>}
            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="emp-name">Full Name</label>
                <input id="emp-name" type="text" required className="form-input" value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="emp-email">Registered Email</label>
                <input id="emp-email" type="email" required className="form-input" value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="btn-row">
                <button type="submit" className="primary-btn full-width" disabled={submitting}>
                  {submitting ? "Adding…" : "Add Collector"}
                </button>
                <button type="button" className="secondary-btn" onClick={() => setShowAdd(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── OrgAdminDashboard ────────────────────────────────────── */
export default function OrgAdminDashboard({ initialTab = "overview" }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [profile, setProfile] = useState(null);
  const [rules, setRules] = useState([]);
  const [offers, setOffers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prof, rulesData, offersData, empsData, tasksData] = await Promise.all([
        fetchOrgProfile(),
        fetchOrgPricingRules(),
        fetchOrgOffers(),
        fetchOrgEmployees(),
        fetchCollectorTasks().catch(() => []),
      ]);
      setProfile(prof);
      setRules(Array.isArray(rulesData) ? rulesData : []);
      setOffers(Array.isArray(offersData) ? offersData : []);
      setEmployees(Array.isArray(empsData) ? empsData : []);
      setTasks(Array.isArray(tasksData) ? tasksData : []);
    } catch (err) {
      setError(err.message || "Failed to load organisation data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { setActiveTab(initialTab); }, [initialTab]);

  const verificationStatus = profile?.verification_status || "pending_verification";

  const tabs = [
    { id: "overview",   label: "Overview",      icon: <BarChart2 size={15} aria-hidden="true" /> },
    { id: "pricing",    label: "Pricing Rules",  icon: <Settings size={15} aria-hidden="true" /> },
    { id: "offers",     label: "Issued Offers",  icon: <FileText size={15} aria-hidden="true" /> },
    { id: "dispatch",   label: "Dispatch",       icon: <Send size={15} aria-hidden="true" /> },
    { id: "employees",  label: "Collectors",     icon: <UserCheck size={15} aria-hidden="true" /> },
  ];

  if (loading) return <div className="loading-state"><RefreshCw size={18} aria-hidden="true" /> Loading organisation portal…</div>;

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h2 className="dashboard-title">
            {profile?.name || "Organisation"} Portal
          </h2>
          <p className="dashboard-subtitle">
            Manage pricing, track issued offers, and dispatch collections.
          </p>
        </div>
        <div className="btn-row">
          <button className="icon-btn" onClick={loadAll} title="Refresh" aria-label="Refresh data">
            <RefreshCw size={16} aria-hidden="true" />
          </button>
          <span className={`status-badge status-${verificationStatus}`} style={{ fontSize: "0.78rem" }}>
            {verificationStatus === "verified"
              ? <><ShieldCheck size={12} aria-hidden="true" /> Verified</>
              : verificationStatus.replace(/_/g, " ")}
          </span>
        </div>
      </div>

      {error && <div className="error-badge" role="alert">{error}</div>}

      {/* Verification banner */}
      {verificationStatus !== "verified" && (
        <div className={`verification-banner ${verificationStatus === "suspended" ? "suspended" : "pending"}`}>
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>
              {verificationStatus === "suspended" ? "Organisation Suspended" : "Verification Pending"}
            </strong>
            {" — "}
            {verificationStatus === "suspended"
              ? "Your organisation has been suspended. Contact the platform administrator."
              : "Platform admin review required before offers are generated for your pricing rules."}
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="sub-tabs" role="tablist" aria-label="Organisation sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            className={`sub-tab ${activeTab === t.id ? "active" : ""}`}
            onClick={() => setActiveTab(t.id)}
            aria-selected={activeTab === t.id}
            aria-controls={`panel-${t.id}`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      <div id={`panel-${activeTab}`} role="tabpanel" aria-label={tabs.find((t) => t.id === activeTab)?.label}>
        {activeTab === "overview" && <OverviewTab profile={profile} offers={offers} tasks={tasks} />}
        {activeTab === "pricing"  && <PricingRulesTab profile={profile} rules={rules} onRuleCreated={loadAll} />}
        {activeTab === "offers"   && <IssuedOffersTab offers={offers} />}
        {activeTab === "dispatch" && <DispatchTab offers={offers} employees={employees} onAssigned={loadAll} />}
        {activeTab === "employees" && <EmployeesTab employees={employees} onEmployeeAdded={loadAll} />}
      </div>
    </div>
  );
}
