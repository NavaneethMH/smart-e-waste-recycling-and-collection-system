import React, { useEffect, useState, useCallback } from "react";
import {
  fetchOrgProfile, fetchOrgPricingRules, createPricingRule,
  fetchOrgEmployees, addEmployee, fetchOrgOffers, assignCollector,
  fetchOrgPayouts, markPaymentPaid, markIncentivePaid
} from "../services/api";
import {
  BarChart2, Settings, FileText, Send, UserCheck,
  CheckCircle, AlertTriangle, RefreshCw, XCircle,
  ShieldCheck, Building2, Info, Truck, Wallet
} from "lucide-react";

// Must match the AI model's categories (ml/inference.py): offers are matched on the predicted category.
const RULE_CATEGORIES = [
  { id: "phones", label: "Phones" },
  { id: "computers", label: "Computers (Laptops, Desktops)" },
  { id: "tvs", label: "TVs & Displays" },
  { id: "cables", label: "Cables & Chargers" },
  { id: "appliances", label: "Small Appliances" },
];

/* ── Helpers ──────────────────────────────────────────────── */
const fmt = (n) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (s) => s ? new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function StatusBadge({ status }) {
  return <span className={`status-badge status-${status}`}>{status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}</span>;
}

/* ── Overview Tab ─────────────────────────────────────────── */
const OPEN_PICKUP_STATUSES = ["requested", "assigned", "in_transit", "arrived"];

function OverviewTab({ profile, offers }) {
  if (!profile) return <div className="loading-state"><RefreshCw size={18} /> Loading overview…</div>;

  const activeOffers  = offers.filter((o) => o.offer_status === "issued").length;
  const wonContracts  = offers.filter((o) => o.offer_status === "selected").length;
  const pendingTasks  = offers.filter((o) => OPEN_PICKUP_STATUSES.includes(o.collection_status)).length;
  const totalRevenue  = offers
    .filter((o) => o.offer_status === "selected" && o.final_offer_amount)
    .reduce((s, o) => s + Number(o.final_offer_amount || 0), 0);

  return (
    <div>
      {/* KPI grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon-wrapper">
            <FileText size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{activeOffers}</div>
            <div className="stat-label">Active Issued Offers</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper">
            <CheckCircle size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{wonContracts}</div>
            <div className="stat-label">Won Contracts</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper">
            <Truck size={22} aria-hidden="true" />
          </div>
          <div>
            <div className="stat-value">{pendingTasks}</div>
            <div className="stat-label">Pending Pickups</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon-wrapper">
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
          <div className="card-title"><Building2 size={18} aria-hidden="true" /> Organisation details</div>
          <StatusBadge status={profile.verification_status} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", fontSize: "0.88rem" }}>
          {[
            ["Registered Name", profile.name],
            ["Registration No.", profile.registration_number || "—"],
            ["Contact Email", profile.contact_email || "—"],
            ["Contact Phone", profile.phone || "—"],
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
    item_category: "phones",
    condition: "good",
    base_rate: "",
    rate_unit: "per_item",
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
      setForm({ item_category: "phones", condition: "good", base_rate: "", rate_unit: "per_item", margin_percentage: "0" });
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
          <strong>How offers are priced.</strong> You make an offer automatically when an item&apos;s detected category and condition match one of your active rules.
          The margin is added on top of the base rate, so 0% offers exactly the base rate. Customers only see the final amount.
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <div className="section-title" style={{ marginBottom: 0 }}>
          Pricing rules ({rules.length})
        </div>
        {!isBlocked && (
          <button className="primary-btn" onClick={() => setShowAdd(true)}>
            Add a rule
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
        <div className="items-table-card table-wrap">
          <table className="items-table rules-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Condition</th>
                <th className="num">Base rate</th>
                <th className="num">Margin</th>
                <th>Version</th>
                <th>In effect from</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className={!rule.is_active ? "row-archived" : ""}>
                  <td className="cap">{rule.item_category}</td>
                  <td className="cap">{rule.condition}</td>
                  <td className="num">{fmt(rule.base_rate)} <span className="unit">/ {rule.rate_unit}</span></td>
                  <td className={`num ${parseFloat(rule.margin_percentage) < 0 ? "neg" : ""}`}>
                    {parseFloat(rule.margin_percentage) >= 0 ? "+" : ""}{rule.margin_percentage}%
                  </td>
                  <td>v{rule.version || 1}{!rule.is_active ? " (superseded)" : ""}</td>
                  <td className="cell-date">{fmtDate(rule.effective_from || rule.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Rule Modal */}
      {showAdd && (
        <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="add-rule-title">
          <div className="modal-card" style={{ maxWidth: "500px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
              <h3 id="add-rule-title" style={{ fontSize: "1.05rem" }}>Add a pricing rule</h3>
              <button className="icon-btn" onClick={() => setShowAdd(false)} aria-label="Close"><XCircle size={18} /></button>
            </div>
            {error && <div className="error-badge" role="alert">{error}</div>}
            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="rule-category">Category</label>
                  <select id="rule-category" name="item_category" className="form-select" value={form.item_category} onChange={handleChange}>
                    {RULE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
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
                  <label htmlFor="rule-base">Base rate (₹)</label>
                  <input id="rule-base" type="number" name="base_rate" min="0.01" step="0.01" required
                    className="form-input" value={form.base_rate} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label htmlFor="rule-unit">Rate unit</label>
                  <select id="rule-unit" name="rate_unit" className="form-select" value={form.rate_unit} onChange={handleChange}>
                    <option value="per_item">Per Item</option>
                    <option value="per_kg">Per Kg</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="rule-margin">Margin Percentage (%)</label>
                <input id="rule-margin" type="number" name="margin_percentage" step="0.1" min="0"
                  className="form-input" value={form.margin_percentage} onChange={handleChange} />
                <span style={{ fontSize: "0.72rem", color: "var(--color-text-tertiary)" }}>
                  Added on top of the base rate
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
            <th scope="col">Rate unit</th>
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
              <td className="cell-date">{fmtDate(o.created_at)}</td>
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
  const collectors = employees.filter((e) => e.is_active && e.user?.role === "collector");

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
      <div className="section-title"><Send size={18} aria-hidden="true" /> Pickups to arrange ({wonOffers.length} accepted offers)</div>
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
                <th scope="col">Pickup</th>
                <th scope="col">Assign Collector</th>
              </tr>
            </thead>
            <tbody>
              {wonOffers.map((o) => (
                <tr key={o.id}>
                  <td>
                    <strong>{o.item_name || "—"}</strong>
                    {o.pickup_address && (
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{o.pickup_address}</div>
                    )}
                  </td>
                  <td><span className="amount">{fmt(o.final_offer_amount ?? o.provisional_amount)}</span></td>
                  <td>
                    {o.collection_status
                      ? <StatusBadge status={o.collection_status} />
                      : <span style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)" }}>Awaiting customer pickup request</span>}
                    {o.collector_name && (
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>Collector: {o.collector_name}</div>
                    )}
                  </td>
                  <td>
                    {!o.collection_request_id || !["requested", "assigned"].includes(o.collection_status) ? (
                      <span style={{ fontSize: "0.78rem", color: "var(--color-text-tertiary)" }}>—</span>
                    ) : collectors.length === 0 ? (
                      <span style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)" }}>Add a collector first</span>
                    ) : (
                    <div className="btn-row">
                      <select
                        className="role-select"
                        value={selectedCollector[o.id] || ""}
                        onChange={(e) => setSelectedCollector({ ...selectedCollector, [o.id]: e.target.value })}
                        aria-label="Select collector"
                      >
                        <option value="">Select collector…</option>
                        {collectors.map((c) => (
                          <option key={c.user_id} value={c.user_id}>
                            {c.user.full_name}{c.employee_code ? ` (${c.employee_code})` : ""}
                          </option>
                        ))}
                      </select>
                      <button
                        className="primary-btn"
                        style={{ padding: "4px 12px", fontSize: "0.8rem" }}
                        disabled={!selectedCollector[o.id] || assigning === o.id}
                        onClick={() => handleAssign(o.collection_request_id, o.id)}
                      >
                        {assigning === o.id ? "Assigning…" : o.collector_id ? "Reassign" : "Assign"}
                      </button>
                    </div>
                    )}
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

/* ── Payments Tab ─────────────────────────────────────────── */
const PAYMENT_METHODS = [
  { id: "bank_transfer", label: "Bank transfer" },
  { id: "upi", label: "UPI" },
  { id: "cash", label: "Cash" },
];
const methodLabel = (id) => PAYMENT_METHODS.find((m) => m.id === id)?.label || id;

function PaidBadge({ paid }) {
  return (
    <span className={`status-badge ${paid ? "status-completed" : "status-pending"}`}>
      {paid ? "Paid" : "Not paid"}
    </span>
  );
}

function PaymentsTab({ payouts, onPaid }) {
  const [forms, setForms] = useState({});
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const { payments = [], incentives = [] } = payouts || {};

  const formFor = (id) => forms[id] || { method: "bank_transfer", reference: "" };
  const setForm = (id, patch) => setForms({ ...forms, [id]: { ...formFor(id), ...patch } });

  const run = async (key, action) => {
    setBusy(key);
    setError("");
    try {
      await action();
      onPaid();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const owedCustomers = payments.filter((p) => p.payment_status !== "completed");
  const owedCollectors = incentives.filter((i) => i.incentive_status !== "paid");
  const sum = (rows) => rows.reduce((t, r) => t + r.amount, 0);

  return (
    <div>
      <p className="tab-intro" style={{ color: "var(--color-text-secondary)", marginBottom: "1rem" }}>
        Pay customers and collectors the usual way (bank transfer, UPI or cash), then record it here.
        The app doesn't send money itself.
      </p>
      {error && <div className="error-badge" role="alert">{error}</div>}

      <div className="section-title">
        <Wallet size={18} aria-hidden="true" /> Customers
        {owedCustomers.length > 0 && <> ({fmt(sum(owedCustomers))} still to pay)</>}
      </div>
      {payments.length === 0 ? (
        <div className="empty-state">
          <Wallet size={40} className="empty-icon" aria-hidden="true" />
          <h3>Nothing to pay yet</h3>
          <p>An item shows up here once its customer accepts your final offer.</p>
        </div>
      ) : (
        <div className="table-wrap items-table-card">
          <table className="items-table" aria-label="Payments to customers">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">Record payment</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => {
                const paid = p.payment_status === "completed";
                const f = formFor(p.purchase_id);
                return (
                  <tr key={p.purchase_id}>
                    <td>
                      <strong>{p.item_name || "—"}</strong>
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>
                        {p.customer_name || "Customer"}{p.accepted_at && <>, accepted {fmtDate(p.accepted_at)}</>}
                      </div>
                    </td>
                    <td><span className="amount">{fmt(p.amount)}</span></td>
                    <td><PaidBadge paid={paid} /></td>
                    <td>
                      {paid ? (
                        <div style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)" }}>
                          {methodLabel(p.payment_method)} on {fmtDate(p.paid_at)}
                          {p.transaction_reference && <div>Ref. {p.transaction_reference}</div>}
                        </div>
                      ) : (
                        <div className="btn-row">
                          <select
                            className="role-select"
                            value={f.method}
                            onChange={(e) => setForm(p.purchase_id, { method: e.target.value })}
                            aria-label={`Payment method for ${p.item_name}`}
                          >
                            {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                          </select>
                          {f.method !== "cash" && (
                            <input
                              type="text"
                              className="role-select"
                              maxLength={100}
                              placeholder="Reference (optional)"
                              value={f.reference}
                              onChange={(e) => setForm(p.purchase_id, { reference: e.target.value })}
                              aria-label={`Transaction reference for ${p.item_name}`}
                              style={{ width: "11rem" }}
                            />
                          )}
                          <button
                            className="primary-btn"
                            style={{ padding: "4px 12px", fontSize: "0.8rem" }}
                            disabled={busy === p.purchase_id}
                            onClick={() => run(p.purchase_id, () => markPaymentPaid(
                              p.purchase_id, f.method, f.method === "cash" ? null : f.reference.trim()
                            ))}
                          >
                            {busy === p.purchase_id ? "Saving…" : "Mark as paid"}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="section-title" style={{ marginTop: "1.5rem" }}>
        <Truck size={18} aria-hidden="true" /> Collectors
        {owedCollectors.length > 0 && <> ({fmt(sum(owedCollectors))} still to pay)</>}
      </div>
      {incentives.length === 0 ? (
        <div className="empty-state">
          <Truck size={40} className="empty-icon" aria-hidden="true" />
          <h3>No collector incentives yet</h3>
          <p>A collector earns an incentive when a customer accepts after their pickup.</p>
        </div>
      ) : (
        <div className="table-wrap items-table-card">
          <table className="items-table" aria-label="Collector incentives">
            <thead>
              <tr>
                <th scope="col">Collector</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">Record payment</th>
              </tr>
            </thead>
            <tbody>
              {incentives.map((i) => {
                const paid = i.incentive_status === "paid";
                return (
                  <tr key={i.incentive_id}>
                    <td>
                      <strong>{i.collector_name || "—"}</strong>
                      <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>
                        Pickup of {i.item_name || "an item"}, {fmtDate(i.recorded_at)}
                      </div>
                    </td>
                    <td><span className="amount">{fmt(i.amount)}</span></td>
                    <td><PaidBadge paid={paid} /></td>
                    <td>
                      {paid ? (
                        <span style={{ fontSize: "0.78rem", color: "var(--color-text-tertiary)" }}>—</span>
                      ) : (
                        <button
                          className="primary-btn"
                          style={{ padding: "4px 12px", fontSize: "0.8rem" }}
                          disabled={busy === i.incentive_id}
                          onClick={() => run(i.incentive_id, () => markIncentivePaid(i.incentive_id))}
                        >
                          {busy === i.incentive_id ? "Saving…" : "Mark as paid"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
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
  const emptyForm = { email: "", full_name: "", phone: "", password: "", employee_code: "" };
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await addEmployee({
        email: form.email,
        full_name: form.full_name,
        phone: form.phone || null,
        password: form.password,
        employee_code: form.employee_code || null,
      });
      setShowAdd(false);
      setForm(emptyForm);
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
          Collectors ({employees.length})
        </div>
        <button className="primary-btn" onClick={() => setShowAdd(true)}>
          Add a collector
        </button>
      </div>

      {employees.length === 0 ? (
        <div className="empty-state">
          <UserCheck size={40} className="empty-icon" aria-hidden="true" />
          <h3>No collectors registered</h3>
          <p>Create collector accounts for your field staff to enable dispatch assignment.</p>
        </div>
      ) : (
        <div className="table-wrap items-table-card">
          <table className="items-table" aria-label="Organisation collectors">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Added</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((e, idx) => (
                <tr key={e.id || idx}>
                  <td><strong>{e.user?.full_name || "—"}</strong>{e.employee_code ? ` · ${e.employee_code}` : ""}</td>
                  <td style={{ color: "var(--color-text-secondary)" }}>{e.user?.email || "—"}</td>
                  <td>{e.designation || e.user?.role || "—"}</td>
                  <td className="cell-date">{fmtDate(e.created_at)}</td>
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
              <h3 id="add-emp-title" style={{ fontSize: "1.05rem" }}>Add a collector</h3>
              <button className="icon-btn" onClick={() => setShowAdd(false)} aria-label="Close"><XCircle size={18} /></button>
            </div>
            {error && <div className="error-badge" role="alert">{error}</div>}
            <form onSubmit={handleSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="emp-name">Full name</label>
                <input id="emp-name" type="text" required className="form-input" value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="emp-email">Email (login ID)</label>
                <input id="emp-email" type="email" required className="form-input" value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="emp-phone">Phone</label>
                <input id="emp-phone" type="tel" className="form-input" value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="emp-code">Employee code (optional)</label>
                <input id="emp-code" type="text" className="form-input" value={form.employee_code}
                  onChange={(e) => setForm({ ...form, employee_code: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="emp-password">Temporary password, at least 8 characters</label>
                <input id="emp-password" type="password" required minLength={8} autoComplete="new-password"
                  className="form-input" value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
              <div className="btn-row">
                <button type="submit" className="primary-btn full-width" disabled={submitting}>
                  {submitting ? "Adding…" : "Add collector"}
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
// The navbar is the only section switcher; it passes the section to show.
export default function OrgAdminDashboard({ activeTab = "overview" }) {
  const [profile, setProfile] = useState(null);
  const [rules, setRules] = useState([]);
  const [offers, setOffers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [payouts, setPayouts] = useState({ payments: [], incentives: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prof, rulesData, offersData, empsData, payoutsData] = await Promise.all([
        fetchOrgProfile(),
        fetchOrgPricingRules(),
        fetchOrgOffers(),
        fetchOrgEmployees(),
        fetchOrgPayouts(),
      ]);
      setProfile(prof);
      setRules(Array.isArray(rulesData) ? rulesData : []);
      setOffers(Array.isArray(offersData) ? offersData : []);
      setEmployees(Array.isArray(empsData) ? empsData : []);
      setPayouts(payoutsData || { payments: [], incentives: [] });
    } catch (err) {
      setError(err.message || "Failed to load organisation data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const verificationStatus = profile?.verification_status || "pending_verification";

  const SECTION_LABELS = {
    overview: "Overview",
    pricing: "Pricing rules",
    offers: "Issued offers",
    dispatch: "Dispatch",
    payments: "Payments",
    employees: "Collectors",
  };

  if (loading) return <div className="loading-state"><RefreshCw size={18} aria-hidden="true" /> Loading…</div>;

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h2 className="dashboard-title">
            {profile?.name || "Your organisation"}
          </h2>
          <p className="dashboard-subtitle">
            Manage pricing, track issued offers, dispatch collections and record payments.
          </p>
        </div>
        <div className="btn-row">
          <button className="icon-btn" onClick={loadAll} title="Refresh" aria-label="Refresh data">
            <RefreshCw size={16} aria-hidden="true" />
          </button>
          <span className={`status-badge status-${verificationStatus}`} style={{ fontSize: "0.78rem" }}>
            {verificationStatus === "verified"
              ? <><ShieldCheck size={12} aria-hidden="true" /> Verified</>
              : verificationStatus === "suspended" ? "Suspended" : "Awaiting verification"}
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
              {verificationStatus === "suspended" ? "Organisation suspended" : "Waiting for verification"}
            </strong>
            {" — "}
            {verificationStatus === "suspended"
              ? "You can't make offers while suspended. Contact the platform administrator."
              : "A platform admin needs to check your organisation before your pricing rules can make offers."}
          </div>
        </div>
      )}

      {/* Current section */}
      <section aria-label={SECTION_LABELS[activeTab]}>
        {activeTab === "overview" && <OverviewTab profile={profile} offers={offers} />}
        {activeTab === "pricing"  && <PricingRulesTab profile={profile} rules={rules} onRuleCreated={loadAll} />}
        {activeTab === "offers"   && <IssuedOffersTab offers={offers} />}
        {activeTab === "dispatch" && <DispatchTab offers={offers} employees={employees} onAssigned={loadAll} />}
        {activeTab === "payments" && <PaymentsTab payouts={payouts} onPaid={loadAll} />}
        {activeTab === "employees" && <EmployeesTab employees={employees} onEmployeeAdded={loadAll} />}
      </section>
    </div>
  );
}
