import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchMyItems, fetchItemDetails, fetchItemOffers,
  selectOffer, scheduleCollection, customerDecision
} from "../services/api";
import { RefreshCw } from "lucide-react";
import {
  fmtMoney, fmtDate, fmtDateTime, humanize, StatusBadge, Button, IconButton, Dialog, ConfirmDialog,
  friendlyError, ErrorBanner, EmptyState, SkeletonRows, SkeletonBlock, Field, useFieldValidation,
  focusField, useToast, PageHeader, KpiStrip, ListToolbar, TableFrame, StepTrack, ToneIcon, readableNote, matchesSearch
} from "./ui";
import { CountUp } from "./motion";
import {
  CATEGORIES, categoryLabel, summariseImpact, fmtKg,
  TYPICAL_COMPONENTS, ROUTES, routeFor
} from "../lib/impact";
import ImpactPanel from "./ImpactPanel";

const fmt = fmtMoney;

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
function ItemProgress({ status, paymentStatus, handoverStatus }) {
  const doneSteps = PROGRESS_STEPS.map((_, i) => i < (STEPS_DONE[status] ?? 1));
  if (status === "completed") {
    doneSteps[4] = paymentStatus === "completed";
    doneSteps[5] = handoverStatus === "received";
  }
  const next = doneSteps.indexOf(false);
  const halted = HALTED_LABEL[status];

  return (
    <StepTrack
      label="Item progress"
      steps={PROGRESS_STEPS.map((label, i) => {
        const state = doneSteps[i] ? "done" : i === next ? (halted ? "halted" : "current") : "";
        return { label: state === "halted" ? halted : label, state };
      })}
    />
  );
}

/* ── Pickup timeline, from the request's recorded status ───── */
const PICKUP_STEPS = [
  ["requested", "Requested"],
  ["assigned", "Collector assigned"],
  ["in_transit", "On the way"],
  ["arrived", "Arrived"],
  ["completed", "Completed"],
];

function PickupTimeline({ status }) {
  if (status === "cancelled") {
    return <StepTrack label="Pickup progress" steps={[{ label: "Requested", state: "done" }, { label: "Cancelled", state: "halted" }]} />;
  }
  const reached = PICKUP_STEPS.findIndex(([id]) => id === status);
  if (reached < 0) return null;
  return (
    <StepTrack
      label="Pickup progress"
      steps={PICKUP_STEPS.map(([, label], i) => ({ label, state: i <= reached ? "done" : i === reached + 1 ? "current" : "" }))}
    />
  );
}

/* ── What the next step is, in words ───────────────────────── */
function nextStepFor(item) {
  switch (item.status) {
    case "submitted": return "Waiting for the AI assessment.";
    case "review_required": return "A reviewer is checking the photos.";
    case "assessed": return "Choose an offer, then request a pickup.";
    case "offer_selected": return "Request a pickup so a collector can be assigned.";
    case "collection_scheduled": return "A collector will contact you to agree a time.";
    case "inspected": return "Accept or decline the final offer.";
    case "completed":
      if (item.payment_status !== "completed") return "Sale agreed. The organisation will record your payment.";
      if (item.handover_status !== "received") return "Paid. The item is on its way to the recycler.";
      return "Recycled. Nothing left to do.";
    case "cancelled": return "You declined the final offer.";
    case "rejected": return "This item could not be accepted.";
    default: return "";
  }
}

/* ── AI classification, never shown as confirmed ───────────── */
function Classification({ assessment, inspection, category }) {
  if (!assessment && !inspection) return null;
  const confirmed = Boolean(inspection);
  const condition = confirmed ? inspection.inspected_condition : assessment?.visible_condition;
  const route = routeFor(condition);
  const confidence = assessment?.confidence_score != null ? Number(assessment.confidence_score) : null;
  const lowConfidence = confidence != null && confidence < 0.6;
  const components = TYPICAL_COMPONENTS[category] || [];
  const reviewNeeded = assessment?.manual_review_required || assessment?.review_required;

  return (
    <section className="assessment" aria-labelledby="classification-title">
      <div className="assessment-head">
        <h3 id="classification-title" className="assessment-title">Classification</h3>
        {confirmed
          ? <StatusBadge status="confirmed" label="Confirmed at inspection" />
          : <StatusBadge status="estimate" label="AI estimate, not yet inspected" />}
      </div>

      <dl className="detail-list">
        <div>
          <dt>Category</dt>
          <dd>{categoryLabel(assessment?.predicted_category || category)}</dd>
        </div>
        <div>
          <dt>{confirmed ? "Inspected condition" : "Visible condition"}</dt>
          <dd>{humanize(condition) || "—"}</dd>
        </div>
        {confirmed && inspection.inspected_weight != null && (
          <div><dt>Inspected weight</dt><dd>{fmtKg(Number(inspection.inspected_weight))}</dd></div>
        )}
      </dl>

      {confidence != null && !confirmed && (
        <div className="confidence">
          <div className="confidence-row">
            <span>AI confidence</span>
            <span>{(confidence * 100).toFixed(0)}%</span>
          </div>
          <div className="confidence-bar" role="img" aria-label={`AI confidence ${(confidence * 100).toFixed(0)} percent`}>
            <div className={`confidence-fill ${lowConfidence ? "low" : ""}`} style={{ width: `${Math.round(confidence * 100)}%` }} />
          </div>
          {(lowConfidence || reviewNeeded) && (
            <p className="field-hint">
              {reviewNeeded ? "Flagged for manual review. " : "Low confidence. "}
              The collector confirms the condition at pickup.
            </p>
          )}
        </div>
      )}

      {route && (
        <div className="stack-2">
          <p className="small muted">
            {confirmed ? "Likely route after inspection" : "Suggested route, based on the AI estimate"}
          </p>
          <ul className="route-options" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {Object.values(ROUTES).map((r) => (
              <li key={r.id} className={`route-option ${r.id === route.id ? "suggested" : ""}`}>
                <span className="route-name">
                  {r.label}{r.id === route.id && <span className="visually-hidden"> (suggested)</span>}
                </span>
                <p className="route-body">{r.body}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {confirmed && inspection.inspection_findings && (
        <p className="small"><strong>Inspection notes:</strong> {inspection.inspection_findings}</p>
      )}
      {!confirmed && readableNote(assessment?.review_notes) && <p className="small muted">{readableNote(assessment.review_notes)}</p>}

      {components.length > 0 && (
        <details className="method">
          <summary>Typical recoverable components</summary>
          <ul className="component-list">
            {components.map((c) => <li key={c}>{c}</li>)}
          </ul>
          <p>Reference list for this category, not a record of this item.</p>
        </details>
      )}
    </section>
  );
}

/* ── Offer selection ───────────────────────────────────────── */
function compareWithEstimate(amount, estimate) {
  const diff = Number(amount) - Number(estimate);
  if (!(Number(estimate) > 0) || !Number.isFinite(diff)) return "";
  if (Math.abs(diff) < 0.01) return "Same as our estimate";
  return `${fmt(Math.abs(diff))} ${diff > 0 ? "above" : "below"} our estimate`;
}

function OfferSelectionDialog({ item, onClose, onConfirm }) {
  const [offers, setOffers] = useState([]);
  const [referenceValuation, setReferenceValuation] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [selectedOfferId, setSelectedOfferId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [step, setStep] = useState(1); // 1=select, 2=confirm
  const [error, setError] = useState(null);
  const [pickError, setPickError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, offerList] = await Promise.all([fetchItemDetails(item.id), fetchItemOffers(item.id)]);
      setAssessment(detail.assessment);
      setReferenceValuation(detail.valuation);
      const list = Array.isArray(offerList) ? offerList : [];
      list.sort((a, b) => Number(b.provisional_amount) - Number(a.provisional_amount));
      setOffers(list);
      // Pre-select the highest offer; the user can change it
      if (list.length) setSelectedOfferId(list[0].id);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, [item.id]);

  useEffect(() => { load(); }, [load]);

  const handleConfirm = async () => {
    setConfirming(true);
    setError(null);
    try {
      await selectOffer(item.id, selectedOfferId);
      const chosen = offers.find((o) => o.id === selectedOfferId);
      onConfirm(chosen);
    } catch (err) {
      setError(friendlyError(err));
      setConfirming(false);
    }
  };

  const goToReview = () => {
    if (!selectedOfferId) { setPickError("Choose an offer to continue."); return; }
    setStep(2);
  };

  const chosen = offers.find((o) => o.id === selectedOfferId);
  // Offers are sorted highest first
  const highest = Number(offers[0]?.provisional_amount || 0);
  const clearWinner = offers.length > 1 && highest > Number(offers[1].provisional_amount);
  const showSkeleton = loading;

  const footer = step === 1 ? (
    <>
      <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
      {offers.length > 0 && <Button onClick={goToReview}>Review selection</Button>}
    </>
  ) : (
    <>
      <button type="button" className="secondary-btn" onClick={() => setStep(1)}>Back to offers</button>
      <Button busy={confirming} busyLabel="Selecting offer…" onClick={handleConfirm}>Select this offer</Button>
    </>
  );

  return (
    <Dialog
      title={step === 1 ? `Choose an offer for ${item.item_name}` : "Confirm your offer"}
      description={step === 1 ? "Step 1 of 2: compare organisation offers." : "Step 2 of 2: check and confirm."}
      onClose={onClose}
      size="lg"
      footer={footer}
    >
      {error && <ErrorBanner message={error.message} details={error.details} onRetry={step === 1 ? load : undefined} />}

      {showSkeleton && (
        <div className="stack-4" aria-busy="true" aria-label="Loading offers">
          <SkeletonBlock height={120} />
          <SkeletonBlock height={64} />
          <SkeletonBlock height={64} />
        </div>
      )}

      {!loading && step === 1 && (
        <div className="stack-4">
          <Classification assessment={assessment} category={item.item_category} />

          {referenceValuation && (
            <div className="panel panel-muted">
              <p className="small muted">Our estimate</p>
              <p className="amount amount-lg"><CountUp value={Number(referenceValuation.provisional_amount)} format={fmt} /></p>
              <p className="small muted">
                An estimate from your photos, not an offer. Compare it with the organisation offers below before you choose.
              </p>
            </div>
          )}

          <fieldset className="offer-list" aria-describedby={pickError ? "offer-pick-error" : undefined}>
            <legend className="section-title" style={{ marginBottom: "var(--space-2)" }}>
              Organisation offers ({offers.length})
            </legend>
            {offers.length === 0 ? (
              <EmptyState
                compact
                title="No offers yet"
                body="No organisation offers generated yet. This may be due to no eligible organisations, missing pricing rules, or pending verification. You can still request a pickup from your items list."
              />
            ) : offers.map((offer, i) => (
              <label key={offer.id} className="offer">
                <input
                  type="radio"
                  name="offer"
                  value={offer.id}
                  checked={selectedOfferId === offer.id}
                  onChange={() => { setSelectedOfferId(offer.id); setPickError(""); }}
                />
                <span>
                  <span className="offer-org">{offer.organization_name}</span>
                  {i === 0 && clearWinner && <span className="offer-flag">Highest offer</span>}
                  <span className="offer-meta">
                    {offer.organization_verification_status === "verified" ? "Verified organisation" : "Verification pending"}
                    {offer.is_conditional_estimate ? ". Conditional, subject to physical inspection" : ""}
                  </span>
                  {offer.conditions && <span className="offer-meta">Conditions: {offer.conditions}</span>}
                </span>
                <span className="offer-amount">{fmt(offer.provisional_amount)}</span>
                <span className="offer-compare">
                  <span className="offer-bar" aria-hidden="true">
                    <span style={{ width: `${highest > 0 ? (Number(offer.provisional_amount) / highest) * 100 : 0}%`, "--i": Math.min(i, 6) }} />
                  </span>
                  <span className="offer-diff">{compareWithEstimate(offer.provisional_amount, referenceValuation?.provisional_amount)}</span>
                </span>
              </label>
            ))}
            {pickError && <p id="offer-pick-error" className="field-error">{pickError}</p>}
          </fieldset>

          {offers.length > 0 && (
            <p className="small muted">
              Each amount is a provisional commercial offer subject to physical inspection and your final approval.
              Not a legally binding commitment.
            </p>
          )}
        </div>
      )}

      {!loading && step === 2 && chosen && (
        <div className="stack-4">
          <dl className="detail-list">
            <div><dt>Organisation</dt><dd>{chosen.organization_name}</dd></div>
            <div><dt>Provisional offer</dt><dd className="amount amount-lg">{fmt(chosen.provisional_amount)}</dd></div>
          </dl>
          <p className="small muted" style={{ maxWidth: "var(--prose-max)" }}>
            You are asking this organisation to collect your item at the provisional offer amount above.
            The final amount is confirmed after physical inspection. This is not a legally binding commitment.
          </p>
        </div>
      )}
    </Dialog>
  );
}

/* ── Item details, final offer decision ────────────────────── */
function ItemDetailDialog({ itemId, onClose, onReload }) {
  const toast = useToast();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deciding, setDeciding] = useState(null); // "accept" | "decline"
  const [confirmDecline, setConfirmDecline] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchItemDetails(itemId)
      .then(setDetail)
      .catch((e) => setError(friendlyError(e)))
      .finally(() => setLoading(false));
  }, [itemId]);

  useEffect(() => { load(); }, [load]);

  const handleDecision = async (approved) => {
    setDeciding(approved ? "accept" : "decline");
    setError(null);
    try {
      await customerDecision(itemId, approved);
      toast(approved ? "Final offer accepted. The organisation will record your payment." : "Final offer declined.");
      onClose();
      onReload();
    } catch (err) {
      setError(friendlyError(err));
      setConfirmDecline(false);
    } finally {
      setDeciding(null);
    }
  };

  if (confirmDecline && detail) {
    return (
      <ConfirmDialog
        title={`Decline the final offer for "${detail.item.item_name}"?`}
        body="The sale is cancelled and the item will not be paid for or recycled through this platform. This cannot be undone."
        confirmLabel="Decline offer"
        busy={deciding === "decline"}
        onConfirm={() => handleDecision(false)}
        onCancel={() => setConfirmDecline(false)}
      />
    );
  }

  const item = detail?.item;
  const pickup = detail?.collection_request;
  const awaitingDecision = item?.status === "inspected" && !detail?.purchase;

  return (
    <Dialog
      title={item ? item.item_name : "Item details"}
      description={item ? `${categoryLabel(item.item_category)}, submitted ${fmtDate(item.submitted_at)}` : undefined}
      onClose={onClose}
      size="lg"
      footer={
        awaitingDecision ? (
          <>
            <button type="button" className="danger-btn" onClick={() => setConfirmDecline(true)}>Decline offer</button>
            <Button busy={deciding === "accept"} busyLabel="Accepting…" onClick={() => handleDecision(true)}>
              Accept final offer
            </Button>
          </>
        ) : (
          <button type="button" className="secondary-btn" onClick={onClose}>Close</button>
        )
      }
    >
      {error && <ErrorBanner message={error.message} details={error.details} onRetry={load} />}
      {loading && (
        <div className="stack-4" aria-busy="true" aria-label="Loading item">
          <SkeletonBlock height={48} />
          <SkeletonBlock height={140} />
        </div>
      )}

      {detail && !loading && (
        <div className="stack-4">
          <ItemProgress
            status={item.status}
            paymentStatus={detail.payment?.payment_status}
            handoverStatus={detail.handover?.transfer_status}
          />
          <p className="progress-note">{nextStepFor({
            ...item,
            payment_status: detail.payment?.payment_status,
            handover_status: detail.handover?.transfer_status,
          })}</p>

          {awaitingDecision && detail.valuation?.final_offer_amount && (
            <div className="banner banner-info">
              <ToneIcon tone="info" />
              <p className="banner-text">
                A collector inspected your item and the final offer is{" "}
                <strong>{fmt(detail.valuation.final_offer_amount)}</strong>. Accept it to agree the sale, or decline it.
              </p>
            </div>
          )}

          {detail.purchase?.purchase_status === "completed" && (
            <div className="banner banner-success">
              <ToneIcon tone="success" />
              <p className="banner-text">
                Sale agreed at {fmt(detail.purchase.agreed_amount)}.{" "}
                {detail.payment?.payment_status === "completed"
                  ? <>Paid{detail.payment.transaction_reference ? ` (ref. ${detail.payment.transaction_reference})` : ""}.</>
                  : "The organisation will pay you and record it here."}
              </p>
            </div>
          )}

          <dl className="detail-list">
            <div><dt>Status</dt><dd><StatusBadge status={item.status} /></dd></div>
            <div><dt>Brand</dt><dd>{item.brand || "Unspecified"}</dd></div>
            <div><dt>Model</dt><dd>{item.model || "—"}</dd></div>
            <div><dt>Quantity</dt><dd>{item.quantity}</dd></div>
            <div><dt>Weight</dt><dd>{item.weight_kg ? fmtKg(Number(item.weight_kg)) : "Not recorded"}</dd></div>
            {detail.valuation && (
              <div><dt>Our estimate</dt><dd>{fmt(detail.valuation.provisional_amount)}</dd></div>
            )}
            {detail.valuation?.final_offer_amount && (
              <div><dt>Final offer</dt><dd>{fmt(detail.valuation.final_offer_amount)}</dd></div>
            )}
          </dl>

          {pickup && (
            <section className="stack-2" aria-labelledby="pickup-title">
              <h3 id="pickup-title" className="section-title">Pickup</h3>
              <PickupTimeline status={pickup.status} />
              <dl className="detail-list">
                <div><dt>Pickup status</dt><dd><StatusBadge status={pickup.status} /></dd></div>
                <div><dt>Requested</dt><dd>{fmtDateTime(pickup.requested_at)}</dd></div>
                <div><dt>Scheduled for</dt><dd>{pickup.scheduled_at ? fmtDateTime(pickup.scheduled_at) : "Collector will confirm"}</dd></div>
                <div style={{ gridColumn: "1 / -1" }}><dt>Address</dt><dd>{pickup.pickup_address}</dd></div>
              </dl>
            </section>
          )}

          <Classification assessment={detail.assessment} inspection={detail.inspection} category={item.item_category} />
        </div>
      )}
    </Dialog>
  );
}

/* ── Pickup request ────────────────────────────────────────── */
const SAVED_ADDRESS_KEY = (userId) => `ewaste:pickup-address:${userId || "me"}`;

function SchedulePickupDialog({ item, userId, onClose, onSuccess }) {
  const saved = typeof localStorage !== "undefined" ? localStorage.getItem(SAVED_ADDRESS_KEY(userId)) : null;
  const [values, setValues] = useState({ address: saved || "" });
  const [remember, setRemember] = useState(Boolean(saved));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const { errors, bind, validateAll, clear } = useFieldValidation(values, {
    address: (v) => {
      const t = (v || "").trim();
      if (!t) return "Enter the address where the collector should pick up the item.";
      if (t.length < 10) return "Add more detail: street, building and pin code.";
      return "";
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const { ok } = validateAll();
    if (!ok) { focusField("pickup-addr"); return; }
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("pickup_address", values.address.trim());
      await scheduleCollection(item.id, fd);
      if (remember) localStorage.setItem(SAVED_ADDRESS_KEY(userId), values.address.trim());
      else localStorage.removeItem(SAVED_ADDRESS_KEY(userId));
      onSuccess();
    } catch (err) {
      setError(friendlyError(err));
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      title={`Request a pickup for ${item.item_name}`}
      description="We pass your address to the organisation, which assigns a collector. The collector contacts you to agree a time."
      onClose={onClose}
      size="md"
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          <Button type="submit" form="pickup-form" busy={submitting} busyLabel="Requesting pickup…">Request pickup</Button>
        </>
      }
    >
      <form id="pickup-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        {error && <ErrorBanner message={error.message} details={error.details} />}
        <Field id="pickup-addr" label="Pickup address" required error={errors.address}
          hint="Street, building, floor, landmark and pin code in Bengaluru.">
          <textarea
            className="form-textarea"
            rows={3}
            autoComplete="street-address"
            placeholder="12 MG Road, 3rd floor, near Metro, 560001"
            value={values.address}
            onChange={(e) => { setValues({ address: e.target.value }); clear("address"); }}
            {...bind("address")}
            data-autofocus
          />
        </Field>
        <label className="check-row">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember this address on this device
        </label>
      </form>
    </Dialog>
  );
}

/* ── Activity: what changed since the last visit ───────────── */
const SEEN_KEY = (userId) => `ewaste:item-states:${userId || "me"}`;
const stateOf = (i) => `${i.status}|${i.payment_status || ""}|${i.handover_status || ""}`;

function describe(item) {
  if (item.status === "completed") {
    if (item.handover_status === "received") return "was received by a recycling partner";
    if (item.payment_status === "completed") return "was paid for";
    return "sale was agreed";
  }
  const map = {
    submitted: "was submitted", assessed: "has offers ready", review_required: "needs a manual review",
    offer_selected: "offer was selected", collection_scheduled: "pickup was requested",
    inspected: "was inspected: a final offer is waiting", cancelled: "final offer was declined", rejected: "was rejected",
  };
  return map[item.status] || humanize(item.status);
}

function useActivity(items, userId, ready) {
  const [changed, setChanged] = useState(new Set());
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY(userId)) || "{}"); } catch { seen = {}; }
    const firstVisit = Object.keys(seen).length === 0;
    const next = {};
    const diff = new Set();
    items.forEach((i) => {
      next[i.id] = stateOf(i);
      if (!firstVisit && seen[i.id] !== next[i.id]) diff.add(i.id);
    });
    localStorage.setItem(SEEN_KEY(userId), JSON.stringify(next));
    setChanged(diff);
  }, [items, userId, ready]);
  return changed;
}

function ActivityPanel({ items, changed, onOpen }) {
  const recent = [...items]
    .sort((a, b) => (changed.has(b.id) - changed.has(a.id)) || (new Date(b.submitted_at) - new Date(a.submitted_at)))
    .slice(0, 5);
  if (!recent.length) return null;
  return (
    <section className="section" aria-labelledby="activity-title">
      <div className="section-head">
        <div>
          <h2 id="activity-title" className="section-title">Recent activity</h2>
          <p className="section-desc">
            {changed.size > 0
              ? `${changed.size} item${changed.size === 1 ? "" : "s"} changed since your last visit.`
              : "No changes since your last visit."}
          </p>
        </div>
      </div>
      <ul className="activity">
        {recent.map((i) => (
          <li key={i.id} className={`activity-item ${changed.has(i.id) ? "is-new" : ""}`}>
            <span className="activity-text">
              <button type="button" className="link-btn" onClick={() => onOpen(i.id)}>{i.item_name}</button>{" "}
              {describe(i)}.
              {changed.has(i.id) && <span className="visually-hidden"> Updated since your last visit.</span>}
            </span>
            <span className="activity-time">Submitted {fmtDate(i.submitted_at)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Main CustomerDashboard ───────────────────────────────── */
const STATUS_FILTERS = [
  { value: "all", label: "All items" },
  { value: "action", label: "Needs your action" },
  { value: "progress", label: "In progress" },
  { value: "done", label: "Finished" },
];
const NEEDS_ACTION = ["assessed", "offer_selected", "inspected"];
const FINISHED = ["completed", "cancelled", "rejected"];

export default function CustomerDashboard({ userId, onNavigateSubmit, onNavigateMap }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  const [offerModal, setOfferModal] = useState(null);     // item object
  const [detailModal, setDetailModal] = useState(null);   // itemId
  const [scheduleModal, setScheduleModal] = useState(null); // item object

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [category, setCategory] = useState("all");

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyItems();
      setItems(Array.isArray(data) ? data : []);
      setLoaded(true);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadItems(); }, [loadItems]);

  const summary = useMemo(() => summariseImpact(items), [items]);
  const changed = useActivity(items, userId, loaded);

  const visible = useMemo(() => items
    .filter((i) => matchesSearch(search, i.item_name, i.brand, i.model))
    .filter((i) => category === "all" || i.item_category === category)
    .filter((i) => {
      if (statusFilter === "action") return NEEDS_ACTION.includes(i.status);
      if (statusFilter === "done") return FINISHED.includes(i.status);
      if (statusFilter === "progress") return !NEEDS_ACTION.includes(i.status) && !FINISHED.includes(i.status);
      return true;
    })
    .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at)),
  [items, search, category, statusFilter]);

  const filtered = search || statusFilter !== "all" || category !== "all";
  const clearFilters = () => { setSearch(""); setStatusFilter("all"); setCategory("all"); };
  const actionCount = items.filter((i) => NEEDS_ACTION.includes(i.status)).length;

  const handleOfferConfirmed = (chosen) => {
    setOfferModal(null);
    toast(`Offer from ${chosen?.organization_name || "the organisation"} selected. Next, request a pickup.`);
    loadItems();
  };

  return (
    <div className="view-container">
      <PageHeader
        title="My submissions"
        description="Track each item from offer to pickup, payment and recycling."
        actions={
          <>
            <IconButton label="Refresh items" icon={RefreshCw} onClick={loadItems} />
            <button type="button" className="primary-btn" onClick={onNavigateSubmit}>Add an item</button>
          </>
        }
      />

      {error && <ErrorBanner message={error.message} details={error.details} onRetry={loadItems} />}

      <KpiStrip
        label="Your items"
        loading={loading && !loaded}
        items={[
          { label: "Submitted", value: summary.submitted, note: actionCount ? `${actionCount} need your action` : "All up to date" },
          { label: "Collected", value: summary.collected, note: "Picked up and inspected" },
          { label: "Recycled", value: summary.recycled, note: "Received by a recycler" },
          { label: "Weight collected", value: summary.collectedKg, format: fmtKg, note: "Recorded on items" },
        ]}
      />

      <section className="section" aria-labelledby="items-title">
        <div className="section-head">
          <div>
            <h2 id="items-title" className="section-title">Items</h2>
            <p className="section-desc">Open an item to see its classification, pickup and offer.</p>
          </div>
        </div>

        {(items.length > 0 || loading) && (
          <ListToolbar
            search={search}
            onSearch={setSearch}
            searchLabel="Search items"
            placeholder="Name, brand or model"
            filters={[
              { id: "cust-status", label: "Show", value: statusFilter, onChange: setStatusFilter, options: STATUS_FILTERS },
              {
                id: "cust-cat", label: "Category", value: category, onChange: setCategory,
                options: [{ value: "all", label: "All categories" }, ...CATEGORIES.map((c) => ({ value: c.id, label: c.label }))],
              },
            ]}
          />
        )}

        <TableFrame
          className="table-cards"
          label="My submitted e-waste items"
          footer={!loading && items.length > 0 ? `Showing ${visible.length} of ${items.length} items` : null}
        >
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Category</th>
              <th scope="col">Status</th>
              <th scope="col">Next step</th>
              <th scope="col">Submitted</th>
              <th scope="col"><span className="visually-hidden">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {loading && !loaded && <SkeletonRows rows={4} cols={6} />}
            {loaded && items.length === 0 && (
              <tr><td colSpan={6}>
                <EmptyState
                  title="No items yet"
                  body="Add a device to get an AI valuation and offers from verified recycling organisations."
                  action={<button type="button" className="primary-btn" onClick={onNavigateSubmit}>Add an item</button>}
                  secondary={<button type="button" className="secondary-btn" onClick={onNavigateMap}>Find drop-off points</button>}
                />
              </td></tr>
            )}
            {loaded && items.length > 0 && visible.length === 0 && (
              <tr><td colSpan={6}>
                <EmptyState
                  compact
                  title="No items match your filters"
                  body="Try a broader search or clear the filters."
                  action={<button type="button" className="secondary-btn" onClick={clearFilters}>Clear all filters</button>}
                />
              </td></tr>
            )}
            {visible.map((item) => (
              <tr key={item.id}>
                <td>
                  <span className="cell-primary">{item.item_name}</span>
                  {(item.brand || item.model) && <span className="cell-sub">{[item.brand, item.model].filter(Boolean).join(" ")}</span>}
                </td>
                <td data-label="Category">{categoryLabel(item.item_category)}</td>
                <td data-label="Status"><StatusBadge status={item.status} /></td>
                <td data-label="Next step" className="cell-wide"><span className="cell-sub">{nextStepFor(item)}</span></td>
                <td data-label="Submitted" className="cell-date">{fmtDate(item.submitted_at)}</td>
                <td>
                  <div className="cell-actions">
                    {item.status === "assessed" && (
                      <button type="button" className="primary-btn btn-sm" onClick={() => setOfferModal(item)}>
                        View offers
                      </button>
                    )}
                    {/* Pickup follows offer selection; "assessed" covers items that received no offers */}
                    {(item.status === "offer_selected" || item.status === "assessed") && (
                      <button
                        type="button"
                        className={`${item.status === "offer_selected" ? "primary-btn" : "secondary-btn"} btn-sm`}
                        onClick={() => setScheduleModal(item)}
                      >
                        Request pickup
                      </button>
                    )}
                    {item.status === "inspected" && (
                      <button type="button" className="primary-btn btn-sm" onClick={() => setDetailModal(item.id)}>
                        Review final offer
                      </button>
                    )}
                    <button type="button" className="secondary-btn btn-sm" onClick={() => setDetailModal(item.id)}>
                      View details<span className="visually-hidden"> for {item.item_name}</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      </section>

      <ActivityPanel items={items} changed={changed} onOpen={setDetailModal} />
      <ImpactPanel summary={summary} loading={loading && !loaded} />

      {offerModal && (
        <OfferSelectionDialog item={offerModal} onClose={() => setOfferModal(null)} onConfirm={handleOfferConfirmed} />
      )}
      {detailModal && (
        <ItemDetailDialog itemId={detailModal} onClose={() => setDetailModal(null)} onReload={loadItems} />
      )}
      {scheduleModal && (
        <SchedulePickupDialog
          item={scheduleModal}
          userId={userId}
          onClose={() => setScheduleModal(null)}
          onSuccess={() => {
            toast(`Pickup requested for ${scheduleModal.item_name}. A collector will contact you.`);
            setScheduleModal(null);
            loadItems();
          }}
        />
      )}
    </div>
  );
}
