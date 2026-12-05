import React, { useEffect, useState, useCallback } from "react";
import {
  fetchMyItems, fetchItemDetails, fetchItemOffers,
  selectOffer, scheduleCollection, customerDecision
} from "../services/api";
import {
  Package, CheckCircle, AlertTriangle, ShieldCheck,
  Calendar, RefreshCw, Info, ArrowRight, XCircle, Building2,
  Star, ChevronDown, ChevronUp
} from "lucide-react";

/* ── Helpers ──────────────────────────────────────────────── */
const fmt = (n) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (s) => s ? new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function StatusBadge({ status }) {
  return <span className={`status-badge status-${status}`}>{status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}</span>;
}

/* ── Item progress tracker ─────────────────────────────────── */
const PROGRESS_STEPS = ["Submitted", "Offer chosen", "Pickup", "Inspected", "Paid", "Recycled"];
// How many of the first four steps each item status has finished
const STEPS_DONE = {
  submitted: 1, assessed: 1, review_required: 1, rejected: 1,
  offer_selected: 2, collection_scheduled: 2,
  inspected: 4, cancelled: 4, completed: 4
};
const HALTED_LABEL = { rejected: "Rejected", cancelled: "Declined" };

// Paid and Recycled happen independently once the sale is agreed: the organisation
// may pay before or after the item reaches the recycler.
function ItemProgress({ status, paymentStatus, handoverStatus, compact = false }) {
  const doneSteps = PROGRESS_STEPS.map((_, i) => i < (STEPS_DONE[status] ?? 1));
  if (status === "completed") {
    doneSteps[4] = paymentStatus === "completed";
    doneSteps[5] = handoverStatus === "received";
  }
  const next = doneSteps.indexOf(false);
  const halted = HALTED_LABEL[status];

  return (
    <ol className={`progress-tracker ${compact ? "compact" : ""}`} aria-label="Item progress">
      {PROGRESS_STEPS.map((label, i) => {
        const state = doneSteps[i] ? "done" : i === next ? (halted ? "halted" : "current") : "";
        return (
          <li key={label} className={`progress-step ${state}`} aria-current={state === "current" ? "step" : undefined}>
            <span className="progress-dot" aria-hidden="true">
              {state === "done" ? "✓" : state === "halted" ? "✕" : i + 1}
            </span>
            <span className="progress-label">{state === "halted" ? halted : label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* ── Offer Card ───────────────────────────────────────────── */
function OfferCard({ offer, isSelected, onSelect }) {
  return (
    <div
      className={`offer-card ${isSelected ? "selected-offer" : ""}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onSelect()}
      aria-pressed={isSelected}
      aria-label={`Offer from ${offer.organization_name}: ${fmt(offer.provisional_amount)}`}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div className="offer-org-name">{offer.organization_name}</div>
          {offer.organization_verification_status === "verified" && (
            <div className="verified-badge" style={{ marginTop: "4px" }}>
              <ShieldCheck size={12} aria-hidden="true" /> Verified Organisation
            </div>
          )}
          {offer.organization_verification_status !== "verified" && (
            <div style={{ fontSize: "0.72rem", color: "var(--color-amber-review)", marginTop: "4px" }}>
              <AlertTriangle size={11} aria-hidden="true" /> Pending Verification
            </div>
          )}
        </div>
        {isSelected && (
          <CheckCircle size={20} color="var(--color-eco-accent)" aria-label="Selected" />
        )}
      </div>

      <div className="offer-amount-block">
        <div className="offer-amount-label">Provisional Offer</div>
        <div className="offer-amount-value">{fmt(offer.provisional_amount)}</div>
      </div>

      {offer.is_conditional_estimate && (
        <div className="alert alert-amber" style={{ margin: 0, padding: "6px 10px" }}>
          <AlertTriangle size={13} aria-hidden="true" />
          <span style={{ fontSize: "0.72rem" }}>Conditional — subject to physical inspection</span>
        </div>
      )}

      {offer.conditions && (
        <div style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)" }}>
          <strong>Conditions:</strong> {offer.conditions}
        </div>
      )}

      <div className="offer-notice">
        <Info size={11} aria-hidden="true" style={{ verticalAlign: "middle" }} />{" "}
        This is a provisional commercial offer subject to physical inspection and your final approval.
        Not a legally binding commitment.
      </div>
    </div>
  );
}

/* ── Offer Selection Modal ────────────────────────────────── */
function OfferSelectionModal({ item, onClose, onConfirm }) {
  const [offers, setOffers] = useState([]);
  const [referenceValuation, setReferenceValuation] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [selectedOfferId, setSelectedOfferId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [step, setStep] = useState(1); // 1=select, 2=confirm
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [detail, offerList] = await Promise.all([
          fetchItemDetails(item.id),
          fetchItemOffers(item.id)
        ]);
        setAssessment(detail.assessment);
        setReferenceValuation(detail.valuation);
        setOffers(Array.isArray(offerList) ? offerList : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [item.id]);

  const handleConfirm = async () => {
    if (!selectedOfferId) return;
    setConfirming(true);
    try {
      await selectOffer(item.id, selectedOfferId);
      onConfirm();
    } catch (err) {
      setError(err.message);
      setConfirming(false);
    }
  };

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="offer-modal-title">
      <div className="modal-card" style={{ maxWidth: "680px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
          <h3 id="offer-modal-title" style={{ fontSize: "1.1rem" }}>
            {step === 1 ? "Review & Select Organisation Offer" : "Confirm Offer Selection"}
          </h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close modal">
            <XCircle size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Step indicator */}
        <div className="step-indicator">
          <div className={`step-dot ${step >= 1 ? (step > 1 ? "done" : "active") : ""}`}>1</div>
          <div className={`step-line ${step > 1 ? "done" : ""}`} />
          <div className={`step-dot ${step >= 2 ? "active" : ""}`}>2</div>
        </div>

        {error && <div className="error-badge">{error}</div>}
        {loading && <div className="loading-state"><RefreshCw size={18} className="spin" aria-hidden="true" /> Loading offers…</div>}

        {!loading && step === 1 && (
          <>
            {/* AI Assessment Card */}
            {assessment && (
              <div className="assessment-card">
                <div className="assessment-header">
                  <div className="card-title">
                    <ShieldCheck size={18} color="var(--color-eco-accent)" aria-hidden="true" />
                    AI Computer Vision Assessment
                  </div>
                  {assessment.review_required && (
                    <div className="alert alert-amber" style={{ margin: 0, padding: "4px 10px", fontSize: "0.72rem" }}>
                      <AlertTriangle size={12} aria-hidden="true" /> MANUAL REVIEW REQUIRED
                    </div>
                  )}
                </div>
                <div className="assessment-meta">
                  <div className="assessment-meta-item">
                    <label>Detected category</label>
                    <span>{assessment.predicted_category || item.item_category}</span>
                  </div>
                  <div className="assessment-meta-item">
                    <label>Visible condition</label>
                    <span>{assessment.visible_condition || "—"}</span>
                  </div>
                  <div className="assessment-meta-item">
                    <label>Confidence</label>
                    <span style={{ fontFamily: "var(--font-mono)" }}>
                      {assessment.confidence_score
                        ? `${(assessment.confidence_score * 100).toFixed(1)}%`
                        : "—"}
                    </span>
                  </div>
                </div>
                {assessment.review_notes && (
                  <div style={{ fontSize: "0.78rem", color: "var(--color-text-secondary)", marginTop: "0.5rem" }}>
                    {assessment.review_notes}
                  </div>
                )}
                <p className="provisional-notice" style={{ marginTop: "0.5rem" }}>
                  AI assessment is provisional. Final condition is confirmed by physical inspection.
                </p>
              </div>
            )}

            {/* Platform Reference Valuation */}
            {referenceValuation && (
              <div className="ref-valuation-panel">
                <div className="ref-valuation-title">
                  Our estimate
                </div>
                <div className="ref-valuation-amount">
                  {fmt(referenceValuation.provisional_amount)}
                </div>
                <div className="ref-valuation-note">
                  An estimate from your photos, not an offer. Compare it with the
                  organisation offers below before you choose.
                </div>
              </div>
            )}

            {/* Organisation Offers */}
            <div style={{ marginBottom: "0.75rem" }}>
              <div className="section-title" style={{ marginBottom: "0.5rem" }}>
                <Building2 size={18} aria-hidden="true" />
                Organisation Offers ({offers.length})
              </div>
              {offers.length === 0 ? (
                <div className="empty-state" style={{ padding: "2rem" }}>
                  <Package size={36} className="empty-icon" aria-hidden="true" />
                  <p>No organisation offers generated yet. This may be due to no eligible organisations, missing pricing rules, or pending verification.</p>
                </div>
              ) : (
                <div className="offer-grid">
                  {offers
                    .slice()
                    .sort((a, b) => Number(b.provisional_amount) - Number(a.provisional_amount))
                    .map((offer) => (
                      <OfferCard
                        key={offer.id}
                        offer={offer}
                        isSelected={selectedOfferId === offer.id}
                        onSelect={() => setSelectedOfferId(offer.id)}
                      />
                    ))}
                </div>
              )}
            </div>

            <div className="btn-row" style={{ marginTop: "1.25rem" }}>
              <button className="secondary-btn" onClick={onClose}>Cancel</button>
              <button
                className="primary-btn"
                disabled={!selectedOfferId}
                onClick={() => setStep(2)}
                style={{ marginLeft: "auto" }}
              >
                Review Selection <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </>
        )}

        {!loading && step === 2 && (() => {
          const chosen = offers.find((o) => o.id === selectedOfferId);
          return (
            <>
              <div className="card" style={{ marginBottom: "1.25rem", background: "var(--color-eco-dim)", borderColor: "var(--color-eco-line)" }}>
                <div style={{ fontSize: "0.9rem", color: "var(--color-text-primary)", fontWeight: 600, marginBottom: "0.5rem" }}>
                  Selected Organisation Offer
                </div>
                <div style={{ fontSize: "1.1rem", fontWeight: 700 }}>{chosen?.organization_name}</div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: "2rem", fontWeight: 700, color: "var(--color-eco-accent)", margin: "0.25rem 0" }}>
                  {chosen && fmt(chosen.provisional_amount)}
                </div>
                <p className="provisional-notice">
                  By proceeding you are requesting a collection from this organisation at the
                  provisional offer amount above. The final amount will be confirmed after physical
                  inspection. This is not a legally binding commitment.
                </p>
              </div>

              {error && <div className="error-badge">{error}</div>}

              <div className="btn-row">
                <button className="secondary-btn" onClick={() => setStep(1)}>← Back</button>
                <button
                  className="primary-btn"
                  disabled={confirming}
                  onClick={handleConfirm}
                  style={{ marginLeft: "auto" }}
                >
                  {confirming ? "Confirming…" : "Confirm & Select Offer"}
                  <CheckCircle size={15} aria-hidden="true" />
                </button>
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}

/* ── Item Detail Modal ────────────────────────────────────── */
function ItemDetailModal({ itemId, onClose, onReload }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deciding, setDeciding] = useState(false);

  useEffect(() => {
    fetchItemDetails(itemId)
      .then(setDetail)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [itemId]);

  const handleDecision = async (approved) => {
    setDeciding(true);
    try {
      await customerDecision(itemId, approved);
      onClose();
      onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeciding(false);
    }
  };

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="detail-modal-title">
      <div className="modal-card" style={{ maxWidth: "620px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <h3 id="detail-modal-title" style={{ fontSize: "1.05rem" }}>
            {detail ? detail.item.item_name : "Item Details"}
          </h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><XCircle size={18} /></button>
        </div>

        {loading && <div className="loading-state"><RefreshCw size={18} aria-hidden="true" /> Loading…</div>}
        {error && <div className="error-badge">{error}</div>}

        {detail && (
          <>
            <ItemProgress
              status={detail.item.status}
              paymentStatus={detail.payment?.payment_status}
              handoverStatus={detail.handover?.transfer_status}
            />

            {/* Core info grid */}
            <div className="detail-fields">
              {[
                ["Category", detail.item.item_category],
                ["Status",   <StatusBadge status={detail.item.status} />],
                ["Brand",    detail.item.brand || "Unspecified"],
                ["Model",    detail.item.model || "—"],
                ["Quantity", detail.item.quantity],
                ["Submitted", fmtDate(detail.item.submitted_at)],
              ].map(([label, value]) => (
                <div key={label} className="detail-field">
                  <div className="stat-label">{label}</div>
                  <div style={{ fontWeight: 600, marginTop: "2px" }}>{value}</div>
                </div>
              ))}
            </div>

            {/* Valuation */}
            {detail.valuation && (
              <div className="ref-valuation-panel" style={{ marginBottom: "1rem" }}>
                <div className="ref-valuation-title">Our estimate</div>
                <div className="ref-valuation-amount">{fmt(detail.valuation.provisional_amount)}</div>
                {detail.valuation.final_offer_amount && (
                  <div style={{ marginTop: "0.4rem" }}>
                    <span style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>Final offer: </span>
                    <span style={{ fontFamily: "var(--font-mono)", color: "var(--color-eco-accent)", fontWeight: 700 }}>
                      {fmt(detail.valuation.final_offer_amount)}
                    </span>
                  </div>
                )}
                <div className="ref-valuation-note">
                  An estimate from your photos, not an offer. Compare it with what organisations offer.
                </div>
              </div>
            )}

            {/* Accept / Decline final offer */}
            {detail.item.status === "inspected" && !detail.purchase && (
              <div className="card" style={{ marginBottom: "1rem", borderColor: "var(--color-eco-line)" }}>
                <p style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)", marginBottom: "0.75rem" }}>
                  A certified collector has physically verified your device and issued a final offer.
                  Please accept or decline:
                </p>
                <div className="btn-row">
                  <button className="primary-btn full-width" disabled={deciding} onClick={() => handleDecision(true)}>
                    <CheckCircle size={15} aria-hidden="true" />
                    {deciding ? "Processing…" : "Accept & Finalise"}
                  </button>
                  <button className="danger-btn" disabled={deciding} onClick={() => handleDecision(false)}>
                    Decline
                  </button>
                </div>
              </div>
            )}

            {detail.purchase?.purchase_status === "completed" && (
              <div className="success-badge">
                <CheckCircle size={16} aria-hidden="true" />
                Sale agreed at {fmt(detail.purchase.agreed_amount)}.{" "}
                {detail.payment?.payment_status === "completed"
                  ? <>Paid{detail.payment.transaction_reference ? ` (ref. ${detail.payment.transaction_reference})` : ""}.</>
                  : "The organisation will pay you and record it here."}
              </div>
            )}

            <button className="secondary-btn full-width" onClick={onClose} style={{ marginTop: "0.5rem" }}>
              Close
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ── Schedule Pickup Modal ────────────────────────────────── */
function SchedulePickupModal({ item, onClose, onSuccess }) {
  const [pickupAddress, setPickupAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pickupAddress.trim()) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("pickup_address", pickupAddress);
      await scheduleCollection(item.id, fd);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="schedule-modal-title">
      <div className="modal-card" style={{ maxWidth: "480px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
          <h3 id="schedule-modal-title" style={{ fontSize: "1.05rem" }}>
            Schedule Pickup — {item.item_name}
          </h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><XCircle size={18} /></button>
        </div>
        <p style={{ fontSize: "0.85rem", color: "var(--color-text-secondary)", marginBottom: "1rem" }}>
          Provide your doorstep pickup address in Bengaluru.
        </p>
        {error && <div className="error-badge">{error}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="pickup-addr">Pickup address</label>
            <textarea
              id="pickup-addr"
              className="form-textarea"
              rows={3}
              required
              placeholder="Street address, building, floor, landmark, pin code…"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
            />
          </div>
          <div className="btn-row" style={{ marginTop: "0.5rem" }}>
            <button type="submit" className="primary-btn full-width" disabled={submitting}>
              <Calendar size={15} aria-hidden="true" />
              {submitting ? "Scheduling…" : "Confirm Pickup Request"}
            </button>
            <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Main CustomerDashboard ───────────────────────────────── */
export default function CustomerDashboard({ onNavigateSubmit }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [offerModal, setOfferModal] = useState(null);     // item object
  const [detailModal, setDetailModal] = useState(null);   // itemId
  const [scheduleModal, setScheduleModal] = useState(null); // item object

  const [offerSuccess, setOfferSuccess] = useState("");
  const [expandedRow, setExpandedRow] = useState(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchMyItems();
      setItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadItems(); }, [loadItems]);

  const handleOfferConfirmed = () => {
    setOfferModal(null);
    setOfferSuccess("Offer selected! Now click \"Pickup\" to give your pickup address so the organisation can assign a collector.");
    loadItems();
  };

  return (
    <div className="dashboard-container">
      {/* Header */}
      <div className="dashboard-header">
        <div>
          <h2 className="dashboard-title">Your items</h2>
          <p className="dashboard-subtitle">
            Each item you have handed in, with its valuation, offers and pickup status.
          </p>
        </div>
        <div className="btn-row">
          <button className="icon-btn" onClick={loadItems} title="Refresh" aria-label="Refresh items">
            <RefreshCw size={16} aria-hidden="true" />
          </button>
          <button className="primary-btn" onClick={onNavigateSubmit}>
            Add an item
          </button>
        </div>
      </div>

      {offerSuccess && (
        <div className="success-badge" style={{ marginBottom: "1rem" }}>
          <CheckCircle size={16} aria-hidden="true" /> {offerSuccess}
        </div>
      )}
      {error && <div className="error-badge" role="alert">{error}</div>}

      {loading && (
        <div className="items-table-card">
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--color-border-subtle)" }}>
              <div className="skeleton" style={{ height: "16px", width: "60%", marginBottom: "6px" }} />
              <div className="skeleton" style={{ height: "12px", width: "30%" }} />
            </div>
          ))}
        </div>
      )}

      {!loading && items.length === 0 && (
        <div className="empty-state">
          <Package size={48} className="empty-icon" aria-hidden="true" />
          <h3>No e-waste items submitted yet</h3>
          <p>Submit discarded electronics to receive AI valuations and provisional offers from verified organisations.</p>
          <button className="primary-btn" onClick={onNavigateSubmit}>
            Submit Discarded Device
          </button>
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="table-wrap items-table-card">
          <table className="items-table" aria-label="My submitted e-waste items">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Category</th>
                <th scope="col">Status</th>
                <th scope="col">Submitted</th>
                <th scope="col">Actions</th>
                <th scope="col" style={{ width: "32px" }} />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <React.Fragment key={item.id}>
                  <tr>
                    <td className="cell-name">
                      <strong>{item.item_name}</strong>
                      {item.brand && <div style={{ fontSize: "0.75rem", color: "var(--color-text-secondary)" }}>{item.brand} {item.model || ""}</div>}
                    </td>
                    <td><span className="category-pill">{item.item_category}</span></td>
                    <td><StatusBadge status={item.status} /></td>
                    <td className="cell-date">{fmtDate(item.submitted_at)}</td>
                    <td>
                      <div className="btn-row">
                        <button
                          className="secondary-btn"
                          style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                          onClick={() => setDetailModal(item.id)}
                        >
                          Details
                        </button>

                        {item.status === "assessed" && (
                          <button
                            className="primary-btn"
                            style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                            onClick={() => setOfferModal(item)}
                          >
                            <Star size={12} aria-hidden="true" /> View Offers
                          </button>
                        )}

                        {/* Pickup follows offer selection; "assessed" covers items that received no offers */}
                        {(item.status === "offer_selected" || item.status === "assessed") && (
                          <button
                            className="secondary-btn"
                            style={{ padding: "3px 10px", fontSize: "0.78rem" }}
                            onClick={() => setScheduleModal(item)}
                          >
                            <Calendar size={12} aria-hidden="true" /> Pickup
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <button
                        className="icon-btn"
                        style={{ width: "26px", height: "26px" }}
                        onClick={() => setExpandedRow(expandedRow === item.id ? null : item.id)}
                        aria-expanded={expandedRow === item.id}
                        aria-label={expandedRow === item.id ? "Collapse" : "Expand"}
                      >
                        {expandedRow === item.id
                          ? <ChevronUp size={14} aria-hidden="true" />
                          : <ChevronDown size={14} aria-hidden="true" />}
                      </button>
                    </td>
                  </tr>
                  {expandedRow === item.id && (
                    <tr>
                      <td colSpan={6} style={{ background: "var(--color-surface-2)", padding: "0.75rem 1.25rem" }}>
                        <ItemProgress status={item.status} paymentStatus={item.payment_status} handoverStatus={item.handover_status} compact />
                        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", fontSize: "0.82rem", color: "var(--color-text-secondary)" }}>
                          <span>Qty: <strong style={{ color: "var(--color-text-primary)" }}>{item.quantity}</strong></span>
                          {item.weight_kg && <span>Weight: <strong style={{ color: "var(--color-text-primary)" }}>{item.weight_kg} kg</strong></span>}
                          {item.description && <span>Notes: <em>{item.description}</em></span>}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modals */}
      {offerModal && (
        <OfferSelectionModal
          item={offerModal}
          onClose={() => setOfferModal(null)}
          onConfirm={handleOfferConfirmed}
        />
      )}
      {detailModal && (
        <ItemDetailModal
          itemId={detailModal}
          onClose={() => setDetailModal(null)}
          onReload={loadItems}
        />
      )}
      {scheduleModal && (
        <SchedulePickupModal
          item={scheduleModal}
          onClose={() => setScheduleModal(null)}
          onSuccess={() => { setScheduleModal(null); loadItems(); }}
        />
      )}
    </div>
  );
}
