import React, { useEffect, useState, useCallback } from "react";
import {
  fetchCollectorTasks, fetchCollectorPartners, updateTaskStatus, submitInspection, submitHandover
} from "../services/api";
import {
  Truck, CheckCircle, RefreshCw,
  ArrowRight, XCircle, ClipboardCheck, Package, MapPin
} from "lucide-react";

/* ── Helpers ──────────────────────────────────────────────── */
// Field staff only move a pickup forward; completion follows the customer's decision
const NEXT_STEP = {
  assigned: { status: "in_transit", label: "Start trip" },
  in_transit: { status: "arrived", label: "Mark arrived" },
};
const fmt = (n) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (s) => s ? new Date(s).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

function StatusBadge({ status }) {
  return <span className={`status-badge status-${status}`}>{status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}</span>;
}

/* ── Inspection Modal (5-step) ────────────────────────────── */
function InspectionModal({ task, onClose, onSubmitted }) {
  const [step, setStep] = useState(1);
  const [condition, setCondition] = useState("good");
  const [weight, setWeight] = useState(task.weight_kg ? String(task.weight_kg) : "");
  const [finalAmount, setFinalAmount] = useState(
    task.provisional_amount ? String(task.provisional_amount) : ""
  );
  const [findings, setFindings] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isPerKg = task.rate_unit === "per_kg";

  const handleSubmit = async () => {
    if (isPerKg && (!weight || isNaN(parseFloat(weight)) || parseFloat(weight) <= 0)) {
      setError("Weight is required for per-kg pricing and must be a positive number.");
      return;
    }
    if (!finalAmount || isNaN(parseFloat(finalAmount))) {
      setError("Final offer amount is required.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("inspected_condition", condition);
      fd.append("final_amount", finalAmount);
      fd.append("findings", findings || "Physical verification complete.");
      if (weight && parseFloat(weight) > 0) fd.append("weight_kg", weight);
      await submitInspection(task.item_id, fd);
      onSubmitted();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  const steps = [
    "Device Review",
    "Condition Assessment",
    isPerKg ? "Weight Measurement" : "Quantity Check",
    "Final Offer",
    "Confirm & Submit",
  ];

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="insp-title">
      <div className="modal-card" style={{ maxWidth: "520px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
          <h3 id="insp-title" style={{ fontSize: "1.05rem" }}>
            Physical Inspection — {task.item_name}
          </h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><XCircle size={18} /></button>
        </div>

        {/* Step indicator */}
        <div className="step-indicator">
          {steps.map((s, i) => (
            <React.Fragment key={s}>
              <div
                className={`step-dot ${i + 1 < step ? "done" : i + 1 === step ? "active" : ""}`}
                title={s}
                aria-label={`Step ${i + 1}: ${s}`}
              >
                {i + 1 < step ? <CheckCircle size={12} aria-hidden="true" /> : i + 1}
              </div>
              {i < steps.length - 1 && <div className={`step-line ${i + 1 < step ? "done" : ""}`} />}
            </React.Fragment>
          ))}
        </div>

        {error && <div className="error-badge" role="alert">{error}</div>}

        {/* Step 1 — Device Review */}
        {step === 1 && (
          <div>
            <p style={{ fontSize: "0.9rem", color: "var(--color-text-secondary)", marginBottom: "1rem" }}>
              Review the customer-submitted information before beginning physical verification.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1rem" }}>
              {[
                ["Item", task.item_name],
                ["Category", task.item_category],
                ["Customer", task.customer_name],
                ["Phone", task.customer_phone],
                ["Pickup", task.pickup_address],
                ["Requested", fmtDate(task.requested_at)],
              ].map(([label, val]) => (
                <div key={label} className="card" style={{ padding: "0.6rem 0.9rem" }}>
                  <div className="stat-label">{label}</div>
                  <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>{val || "—"}</div>
                </div>
              ))}
            </div>
            {task.provisional_amount && (
              <div className="ref-valuation-panel">
                <div className="ref-valuation-title"><Package size={13} aria-hidden="true" /> Provisional Offer</div>
                <div className="ref-valuation-amount">{fmt(task.provisional_amount)}</div>
                <div className="ref-valuation-note">Reference — final amount set after inspection.</div>
              </div>
            )}
            <div className="btn-row" style={{ marginTop: "0.75rem" }}>
              <button className="secondary-btn" onClick={onClose}>Cancel</button>
              <button className="primary-btn" style={{ marginLeft: "auto" }} onClick={() => setStep(2)}>
                Begin Inspection <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Step 2 — Condition */}
        {step === 2 && (
          <div>
            <div className="form-group" style={{ marginBottom: "1rem" }}>
              <label htmlFor="insp-cond">Condition on inspection</label>
              <select id="insp-cond" className="form-select full-width" value={condition}
                onChange={(e) => setCondition(e.target.value)}>
                <option value="good">Good — Fully intact, operational</option>
                <option value="mild">Mild — Minor cosmetic damage, functional</option>
                <option value="damaged">Damaged — Broken components, non-functional</option>
              </select>
            </div>
            <div className="btn-row" style={{ marginTop: "1rem" }}>
              <button className="secondary-btn" onClick={() => setStep(1)}>← Back</button>
              <button className="primary-btn" style={{ marginLeft: "auto" }} onClick={() => setStep(3)}>
                Next <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3 — Weight / Quantity */}
        {step === 3 && (
          <div>
            {isPerKg ? (
              <div className="form-group" style={{ marginBottom: "1rem" }}>
                <label htmlFor="insp-weight">Measured weight (kg) <span style={{ color: "var(--color-danger)" }}>*</span></label>
                <input
                  id="insp-weight"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  className="form-input"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="e.g. 2.5"
                />
                <span style={{ fontSize: "0.72rem", color: "var(--color-text-tertiary)" }}>
                  Required — pricing is per kg. Do not enter quantity in this field.
                </span>
              </div>
            ) : (
              <div className="alert alert-info">
                <Package size={15} aria-hidden="true" />
                <span>Pricing is per unit. Customer submitted quantity: <strong>{task.quantity || "—"}</strong></span>
              </div>
            )}
            <div className="btn-row" style={{ marginTop: "1rem" }}>
              <button className="secondary-btn" onClick={() => setStep(2)}>← Back</button>
              <button
                className="primary-btn"
                style={{ marginLeft: "auto" }}
                disabled={isPerKg && (!weight || parseFloat(weight) <= 0)}
                onClick={() => setStep(4)}
              >
                Next <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Step 4 — Final Offer */}
        {step === 4 && (
          <div>
            <div className="form-group" style={{ marginBottom: "1rem" }}>
              <label htmlFor="insp-amount">Final offer (₹) <span style={{ color: "var(--color-danger)" }}>*</span></label>
              <input
                id="insp-amount"
                type="number"
                min="0"
                step="0.01"
                required
                className="form-input"
                value={finalAmount}
                onChange={(e) => setFinalAmount(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="insp-findings">Inspection notes</label>
              <textarea
                id="insp-findings"
                className="form-textarea"
                rows={3}
                value={findings}
                onChange={(e) => setFindings(e.target.value)}
                placeholder="Battery condition, screen test, internal components check, serial number…"
              />
            </div>
            <div className="btn-row" style={{ marginTop: "1rem" }}>
              <button className="secondary-btn" onClick={() => setStep(3)}>← Back</button>
              <button
                className="primary-btn"
                style={{ marginLeft: "auto" }}
                disabled={!finalAmount}
                onClick={() => setStep(5)}
              >
                Next <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Step 5 — Confirm */}
        {step === 5 && (
          <div>
            <div className="card" style={{ marginBottom: "1rem", borderColor: "var(--color-eco-line)", background: "var(--color-eco-dim)" }}>
              <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--color-text-primary)", marginBottom: "0.5rem" }}>
                Inspection Summary
              </div>
              {[
                ["Device", task.item_name],
                ["Condition", condition],
                ...(isPerKg ? [["Weight", `${weight} kg`]] : []),
                ["Final Offer", fmt(finalAmount)],
              ].map(([label, val]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: "0.88rem" }}>
                  <span style={{ color: "var(--color-text-secondary)" }}>{label}</span>
                  <strong>{val}</strong>
                </div>
              ))}
            </div>
            <p className="provisional-notice" style={{ marginBottom: "1rem" }}>
              Submitting this form records the final offer. The customer will be notified to accept or decline.
            </p>
            {error && <div className="error-badge" role="alert">{error}</div>}
            <div className="btn-row">
              <button className="secondary-btn" onClick={() => setStep(4)}>← Back</button>
              <button
                className="primary-btn"
                style={{ marginLeft: "auto" }}
                disabled={submitting}
                onClick={handleSubmit}
              >
                <CheckCircle size={15} aria-hidden="true" />
                {submitting ? "Submitting…" : "Finalise & Record"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Handover Modal ───────────────────────────────────────── */
function HandoverModal({ task, partners, onClose, onSubmitted }) {
  const [partnerId, setPartnerId] = useState(partners.length > 0 ? partners[0].id : "");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!partnerId.trim()) {
      setError("Please select an authorized partner facility.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await submitHandover({
        item_id: task.item_id,
        partner_id: partnerId,
        handover_notes: notes,
      });
      onSubmitted();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="handover-title">
      <div className="modal-card" style={{ maxWidth: "460px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
          <h3 id="handover-title" style={{ fontSize: "1.05rem" }}>
            Partner Handover — {task.item_name}
          </h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><XCircle size={18} /></button>
        </div>
        <p style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)", marginBottom: "1rem" }}>
          Log physical handover to a certified recycling or refurbishment partner.
        </p>
        {error && <div className="error-badge" role="alert">{error}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="hov-partner">Authorized Partner Facility</label>
            {partners.length > 0 ? (
              <select
                id="hov-partner"
                className="form-select full-width"
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value)}
                required
              >
                <option value="">Select an authorized facility…</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.partner_name} ({p.partner_type})
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="hov-partner"
                type="text"
                required
                className="form-input"
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value)}
                placeholder="Partner organisation ID or facility code"
              />
            )}
          </div>
          <div className="form-group">
            <label htmlFor="hov-notes">Handover notes</label>
            <textarea
              id="hov-notes"
              className="form-textarea"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Batch number, consignment ID, seal status, weight…"
            />
          </div>
          <div className="btn-row" style={{ marginTop: "0.5rem" }}>
            <button type="submit" className="primary-btn full-width" disabled={submitting}>
              {submitting ? "Recording…" : "Confirm Handover"}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── CollectorDashboard ───────────────────────────────────── */
export default function CollectorDashboard() {
  const [tasks, setTasks] = useState([]);
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inspectionTask, setInspectionTask] = useState(null);
  const [handoverTask, setHandoverTask] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [tasksData, partnersData] = await Promise.all([
        fetchCollectorTasks(),
        fetchCollectorPartners().catch(() => [])
      ]);
      setTasks(Array.isArray(tasksData) ? tasksData : []);
      setPartners(Array.isArray(partnersData) ? partnersData : []);
    } catch (err) {
      setError(err.message || "Failed to load field tasks");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const handleStatusUpdate = async (requestId, newStatus) => {
    setStatusUpdating(requestId);
    try {
      await updateTaskStatus(requestId, newStatus);
      setTasks((prev) => prev.map((t) => t.request_id === requestId ? { ...t, status: newStatus } : t));
    } catch (err) {
      setError(err.message);
    } finally {
      setStatusUpdating(null);
    }
  };

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h2 className="dashboard-title">Your pickups</h2>
          <p className="dashboard-subtitle">
            Collect items, check them on the doorstep, confirm the price and hand them to a partner facility.
          </p>
        </div>
        <button className="icon-btn" onClick={loadTasks} title="Refresh" aria-label="Refresh tasks">
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>

      {error && <div className="error-badge" role="alert">{error}</div>}

      {loading && (
        <div className="items-table-card">
          {[1, 2].map((i) => (
            <div key={i} style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--color-border-subtle)" }}>
              <div className="skeleton" style={{ height: "16px", width: "55%", marginBottom: "6px" }} />
              <div className="skeleton" style={{ height: "12px", width: "35%" }} />
            </div>
          ))}
        </div>
      )}

      {!loading && tasks.length === 0 && (
        <div className="empty-state">
          <Truck size={48} className="empty-icon" aria-hidden="true" />
          <h3>No collection tasks assigned</h3>
          <p>Your assigned pickup requests will appear here. Check back after a dispatcher assigns a task.</p>
        </div>
      )}

      {!loading && tasks.length > 0 && (
        <div className="table-wrap items-table-card">
          <table className="items-table" aria-label="Assigned collection tasks">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Customer</th>
                <th scope="col">Address</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">Update Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.request_id}>
                  <td>
                    <strong>{task.item_name}</strong>
                    <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>
                      {task.item_category}
                    </div>
                  </td>
                  <td>
                    <div>{task.customer_name}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>
                      {task.customer_phone}
                    </div>
                  </td>
                  <td style={{ maxWidth: "180px" }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "4px" }}>
                      <MapPin size={12} style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
                      <span style={{ fontSize: "0.82rem" }}>{task.pickup_address}</span>
                    </div>
                  </td>
                  <td>
                    {task.final_offer_amount ? (
                      <div>
                        <span className="amount" style={{ fontSize: "0.9rem" }}>{fmt(task.final_offer_amount)}</span>
                        <div style={{ fontSize: "0.68rem", color: "var(--color-eco-accent)", fontWeight: 600 }}>Final</div>
                      </div>
                    ) : task.provisional_amount ? (
                      <div>
                        <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>{fmt(task.provisional_amount)}</span>
                        <div style={{ fontSize: "0.68rem", color: "var(--color-text-tertiary)" }}>PROVISIONAL</div>
                      </div>
                    ) : "—"}
                  </td>
                  <td><StatusBadge status={task.status} /></td>
                  <td>
                    {NEXT_STEP[task.status] ? (
                      <button
                        className="secondary-btn"
                        style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                        disabled={statusUpdating === task.request_id}
                        onClick={() => handleStatusUpdate(task.request_id, NEXT_STEP[task.status].status)}
                      >
                        {NEXT_STEP[task.status].label}
                      </button>
                    ) : (
                      <span style={{ fontSize: "0.78rem", color: "var(--color-text-tertiary)" }}>
                        {task.status === "arrived" && task.item_status === "collection_scheduled" ? "Inspect the item" : "—"}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="btn-row">
                      {task.item_status === "collection_scheduled" && task.status === "arrived" && (
                      <button
                        className="secondary-btn"
                        style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                        onClick={() => setInspectionTask(task)}
                        aria-label={`Inspect ${task.item_name}`}
                      >
                        <ClipboardCheck size={13} aria-hidden="true" /> Inspect
                      </button>
                      )}
                      {task.item_status === "inspected" && (
                        <span style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)" }}>Awaiting customer decision</span>
                      )}
                      {task.item_status === "cancelled" && (
                        <span style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)" }}>Customer declined</span>
                      )}
                      {task.item_status === "completed" && task.handover_status && (
                        <span style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)" }}>Handed over ({task.handover_status.replace(/_/g, " ")})</span>
                      )}
                      {task.item_status === "completed" && !task.handover_status && (
                      <button
                        className="primary-btn"
                        style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                        onClick={() => setHandoverTask(task)}
                        aria-label={`Handover ${task.item_name}`}
                      >
                        <ArrowRight size={13} aria-hidden="true" /> Handover
                      </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modals */}
      {inspectionTask && (
        <InspectionModal
          task={inspectionTask}
          onClose={() => setInspectionTask(null)}
          onSubmitted={() => { setInspectionTask(null); loadTasks(); }}
        />
      )}
      {handoverTask && (
        <HandoverModal
          task={handoverTask}
          partners={partners}
          onClose={() => setHandoverTask(null)}
          onSubmitted={() => { setHandoverTask(null); loadTasks(); }}
        />
      )}
    </div>
  );
}
