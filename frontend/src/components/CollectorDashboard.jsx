import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchCollectorTasks, fetchCollectorPartners, updateTaskStatus, submitInspection, submitHandover
} from "../services/api";
import { RefreshCw } from "lucide-react";
import {
  fmtMoney, fmtDateTime, StatusBadge, Button, IconButton, Dialog, friendlyError, ErrorBanner,
  EmptyState, SkeletonRows, Field, useFieldValidation, focusField, useToast, PageHeader,
  ListToolbar, TableFrame, matchesSearch
} from "./ui";
import { categoryLabel } from "../lib/impact";

const fmt = fmtMoney;

// Field staff only move a pickup forward; completion follows the customer's decision
const NEXT_STEP = {
  assigned: { status: "in_transit", label: "Start trip", done: "Trip started" },
  in_transit: { status: "arrived", label: "Mark arrived", done: "Marked as arrived" },
};

// Which stage of the collector's work a task is in
function stageOf(t) {
  if (t.item_status === "completed") return t.handover_status ? "done" : "handover";
  if (t.item_status === "cancelled") return "done";
  if (t.item_status === "inspected") return "waiting";
  if (t.status === "arrived") return "inspect";
  return "travel";
}
const STAGES = [
  { id: "all", label: "All" },
  { id: "travel", label: "To collect" },
  { id: "inspect", label: "To inspect" },
  { id: "waiting", label: "Awaiting customer" },
  { id: "handover", label: "To hand over" },
  { id: "done", label: "Done" },
];

/* ── Where one task is on the way from doorstep to partner ──── */
const TRACK = ["travel", "inspect", "waiting", "handover"];

function StageTrack({ task }) {
  if (task.item_status === "cancelled") return null;
  const stage = stageOf(task);
  const at = stage === "done" ? TRACK.length : TRACK.indexOf(stage);
  return (
    <span className="stage-track">
      <span className="stage-segments" aria-hidden="true">
        {TRACK.map((id, i) => <span key={id} className={i < at ? "done" : i === at ? "current" : ""} />)}
      </span>
      <span className="cell-sub">
        {at === TRACK.length ? "All steps done" : `Step ${at + 1} of ${TRACK.length}: ${STAGES.find((s) => s.id === stage).label.toLowerCase()}`}
      </span>
    </span>
  );
}

const CONDITIONS = [
  { id: "good", label: "Good", hint: "Intact and working" },
  { id: "mild", label: "Mild", hint: "Cosmetic damage, still works" },
  { id: "damaged", label: "Damaged", hint: "Broken parts or not working" },
];

/* ── Inspection: one form, reviewed before it is recorded ──── */
function InspectionDialog({ task, onClose, onSubmitted }) {
  const isPerKg = task.rate_unit === "per_kg";
  const [values, setValues] = useState({
    condition: "good",
    weight: task.weight_kg ? String(task.weight_kg) : "",
    finalAmount: task.provisional_amount ? String(task.provisional_amount) : "",
    findings: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const { errors, bind, validateAll, clear } = useFieldValidation(values, {
    weight: (v) => {
      if (!v) return isPerKg ? "Weight is required for per-kg pricing. Enter the measured weight in kg." : "";
      return Number(v) > 0 ? "" : "Enter a weight above 0 kg.";
    },
    finalAmount: (v) => (v === "" ? "Enter the final offer amount." : Number(v) >= 0 ? "" : "Enter an amount of 0 or more."),
  });

  const set = (name) => (e) => { setValues((v) => ({ ...v, [name]: e.target.value })); clear(name); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const { ok, firstBad } = validateAll();
    if (!ok) { focusField(`insp-${firstBad}`); return; }
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("inspected_condition", values.condition);
      fd.append("final_amount", values.finalAmount);
      fd.append("findings", values.findings.trim() || "Physical verification complete.");
      if (values.weight && parseFloat(values.weight) > 0) fd.append("weight_kg", values.weight);
      await submitInspection(task.item_id, fd);
      onSubmitted();
    } catch (err) {
      setError(friendlyError(err, "We couldn't record the inspection."));
      setSubmitting(false);
    }
  };

  const diff = task.provisional_amount && values.finalAmount !== ""
    ? Number(values.finalAmount) - Number(task.provisional_amount) : null;

  return (
    <Dialog
      title={`Inspect ${task.item_name}`}
      description="Record what you find on the doorstep. The customer then accepts or declines the final offer."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          <Button type="submit" form="insp-form" busy={submitting} busyLabel="Recording…">Record inspection</Button>
        </>
      }
    >
      <form id="insp-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        {error && <ErrorBanner message={error.message} details={error.details} />}

        <dl className="detail-list">
          <div><dt>Category</dt><dd>{categoryLabel(task.item_category)}</dd></div>
          <div><dt>Customer</dt><dd>{task.customer_name || "—"}</dd></div>
          <div><dt>Quantity</dt><dd>{task.quantity || "—"}</dd></div>
          <div><dt>Pricing</dt><dd>{isPerKg ? "Per kg" : "Per item"}</dd></div>
          {task.provisional_amount && <div><dt>Provisional offer</dt><dd>{fmt(task.provisional_amount)}</dd></div>}
        </dl>

        <fieldset className="choice-group" style={{ border: "none", padding: 0, margin: 0 }}>
          <legend className="field-label">Condition on inspection</legend>
          <div className="choice-grid">
            {CONDITIONS.map((c) => (
              <label key={c.id} className="choice">
                <input type="radio" name="insp-condition" value={c.id} checked={values.condition === c.id} onChange={set("condition")} />
                <span><span className="choice-title">{c.label}</span><span className="choice-hint">{c.hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="form-row">
          <Field id="insp-weight" label="Measured weight (kg)" required={isPerKg} optional={!isPerKg} error={errors.weight}
            hint={isPerKg ? "Required: this organisation prices by weight." : "Helps track recycled weight."}>
            <input className="form-input" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="2.5"
              value={values.weight} onChange={set("weight")} {...bind("weight")} />
          </Field>
          <Field id="insp-finalAmount" label="Final offer (₹)" required error={errors.finalAmount}
            hint={diff == null ? undefined : diff === 0 ? "Same as the provisional offer." :
              `${diff > 0 ? "Above" : "Below"} the provisional offer by ${fmt(Math.abs(diff))}.`}>
            <input className="form-input" type="number" inputMode="decimal" min="0" step="0.01"
              value={values.finalAmount} onChange={set("finalAmount")} {...bind("finalAmount")} />
          </Field>
        </div>

        <Field id="insp-findings" label="Inspection notes" optional hint="Battery, screen test, missing parts, serial number.">
          <textarea className="form-textarea" rows={3} value={values.findings} onChange={set("findings")} />
        </Field>
      </form>
    </Dialog>
  );
}

/* ── Handover to an authorised partner ─────────────────────── */
function HandoverDialog({ task, partners, onClose, onSubmitted }) {
  const [values, setValues] = useState({ partnerId: partners.length === 1 ? partners[0].id : "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const { errors, bind, validateAll, clear } = useFieldValidation(values, {
    partnerId: (v) => (!v.trim() ? (partners.length ? "Choose the facility receiving the item." : "Enter the partner facility ID or code.") : ""),
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const { ok } = validateAll();
    if (!ok) { focusField("hov-partner"); return; }
    setSubmitting(true);
    setError(null);
    try {
      await submitHandover({ item_id: task.item_id, partner_id: values.partnerId.trim(), handover_notes: values.notes });
      onSubmitted();
    } catch (err) {
      setError(friendlyError(err, "We couldn't record the handover."));
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      title={`Hand over ${task.item_name}`}
      description="Log the handover to a certified recycling or refurbishment partner."
      onClose={onClose}
      size="md"
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          <Button type="submit" form="hov-form" busy={submitting} busyLabel="Recording…">Record handover</Button>
        </>
      }
    >
      <form id="hov-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        {error && <ErrorBanner message={error.message} details={error.details} />}
        <Field id="hov-partner" label="Authorized Partner Facility" required error={errors.partnerId}>
          {partners.length > 0 ? (
            <select className="form-select" value={values.partnerId}
              onChange={(e) => { setValues((v) => ({ ...v, partnerId: e.target.value })); clear("partnerId"); }} {...bind("partnerId")}>
              <option value="">Choose a facility</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.partner_name} ({p.partner_type})</option>)}
            </select>
          ) : (
            <input className="form-input" type="text" placeholder="PARTNER-001" value={values.partnerId}
              onChange={(e) => { setValues((v) => ({ ...v, partnerId: e.target.value })); clear("partnerId"); }} {...bind("partnerId")} />
          )}
        </Field>
        <Field id="hov-notes" label="Handover notes" optional hint="Batch number, consignment ID, seal status.">
          <textarea className="form-textarea" rows={3} value={values.notes}
            onChange={(e) => setValues((v) => ({ ...v, notes: e.target.value }))} />
        </Field>
      </form>
    </Dialog>
  );
}

/* ── CollectorDashboard (List / Index) ─────────────────────── */
export default function CollectorDashboard() {
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [inspectionTask, setInspectionTask] = useState(null);
  const [handoverTask, setHandoverTask] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState(null);
  const [changed, setChanged] = useState(null); // the row to point out after an update
  const [stage, setStage] = useState("all");
  const [search, setSearch] = useState("");

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tasksData, partnersData] = await Promise.all([
        fetchCollectorTasks(),
        fetchCollectorPartners().catch(() => [])
      ]);
      setTasks(Array.isArray(tasksData) ? tasksData : []);
      setPartners(Array.isArray(partnersData) ? partnersData : []);
      setLoaded(true);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load your pickups."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const handleStatusUpdate = async (task) => {
    const next = NEXT_STEP[task.status];
    setStatusUpdating(task.request_id);
    setChanged(null);
    setError(null);
    try {
      await updateTaskStatus(task.request_id, next.status);
      setTasks((prev) => prev.map((t) => t.request_id === task.request_id ? { ...t, status: next.status } : t));
      setChanged(task.request_id);
      toast(`${next.done}: ${task.item_name}.`);
    } catch (err) {
      setError(friendlyError(err, "We couldn't update the pickup status."));
    } finally {
      setStatusUpdating(null);
    }
  };

  const counts = useMemo(() => {
    const c = { all: tasks.length };
    tasks.forEach((t) => { const s = stageOf(t); c[s] = (c[s] || 0) + 1; });
    return c;
  }, [tasks]);

  const visible = tasks
    .filter((t) => stage === "all" || stageOf(t) === stage)
    .filter((t) => matchesSearch(search, t.item_name, t.customer_name, t.pickup_address));
  const filtered = stage !== "all" || search;

  return (
    <div className="view-container">
      <PageHeader
        title="Field pickups"
        description="Collect items, inspect them on the doorstep, confirm the price and hand them to a partner facility."
        actions={<IconButton label="Refresh pickups" icon={RefreshCw} onClick={loadTasks} />}
      />

      {error && <ErrorBanner message={error.message} details={error.details} onRetry={loadTasks} />}

      <div className="seg-tabs" role="group" aria-label="Filter pickups by stage">
        {STAGES.map((s) => (
          <button key={s.id} type="button" className="seg-tab" aria-pressed={stage === s.id} onClick={() => setStage(s.id)}>
            {s.label} <span className="seg-count">{loaded ? counts[s.id] || 0 : "–"}</span>
          </button>
        ))}
      </div>

      {(tasks.length > 0 || loading) && (
        <ListToolbar search={search} onSearch={setSearch} searchLabel="Search pickups" placeholder="Item, customer or address" />
      )}

      <TableFrame
        className="table-cards"
        label="Assigned collection tasks"
        footer={loaded && tasks.length > 0 ? `Showing ${visible.length} of ${tasks.length} pickups` : null}
      >
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Customer</th>
            <th scope="col">Pickup address</th>
            <th scope="col" className="num">Amount</th>
            <th scope="col">Status</th>
            <th scope="col">Next action</th>
          </tr>
        </thead>
        <tbody>
          {loading && !loaded && <SkeletonRows rows={3} cols={6} />}
          {loaded && tasks.length === 0 && (
            <tr><td colSpan={6}>
              <EmptyState
                title="No pickups assigned yet"
                body="When your organisation assigns you a pickup, it appears here with the customer's address and contact."
                action={<button type="button" className="secondary-btn" onClick={loadTasks}>Check for new pickups</button>}
              />
            </td></tr>
          )}
          {loaded && tasks.length > 0 && visible.length === 0 && (
            <tr><td colSpan={6}>
              <EmptyState
                compact
                title="No pickups match"
                body="Nothing at this stage matches your search."
                action={<button type="button" className="secondary-btn" onClick={() => { setStage("all"); setSearch(""); }}>Clear all filters</button>}
              />
            </td></tr>
          )}
          {visible.map((task) => {
            const next = NEXT_STEP[task.status];
            const s = stageOf(task);
            return (
              <tr key={task.request_id} className={changed === task.request_id ? "row-changed" : ""}>
                <td>
                  <span className="cell-primary">{task.item_name}</span>
                  <span className="cell-sub">{categoryLabel(task.item_category)}{task.requested_at ? `, requested ${fmtDateTime(task.requested_at)}` : ""}</span>
                </td>
                <td data-label="Customer">
                  <span className="cell-primary">{task.customer_name || "—"}</span>
                  {task.customer_phone && <a className="cell-sub" href={`tel:${task.customer_phone}`}>{task.customer_phone}</a>}
                </td>
                <td data-label="Pickup address" className="cell-address">{task.pickup_address}</td>
                <td data-label="Amount" className="num">
                  {task.final_offer_amount ? (
                    <><span className="amount">{fmt(task.final_offer_amount)}</span><span className="cell-sub">Final</span></>
                  ) : task.provisional_amount ? (
                    <><span className="amount">{fmt(task.provisional_amount)}</span><span className="cell-sub">Provisional</span></>
                  ) : "—"}
                </td>
                <td data-label="Status"><StatusBadge status={task.status} /><StageTrack task={task} /></td>
                <td>
                  <div className="cell-actions">
                    {next && (
                      <Button size="sm" variant="primary" busy={statusUpdating === task.request_id} busyLabel="Updating…"
                        onClick={() => handleStatusUpdate(task)}>
                        {next.label}<span className="visually-hidden"> for {task.item_name}</span>
                      </Button>
                    )}
                    {s === "inspect" && task.item_status === "collection_scheduled" && (
                      <button type="button" className="primary-btn btn-sm" onClick={() => setInspectionTask(task)}>
                        Inspect item<span className="visually-hidden"> {task.item_name}</span>
                      </button>
                    )}
                    {s === "handover" && (
                      <button type="button" className="primary-btn btn-sm" onClick={() => setHandoverTask(task)}>
                        Hand over<span className="visually-hidden"> {task.item_name}</span>
                      </button>
                    )}
                    {s === "waiting" && <span className="cell-sub">Awaiting customer decision</span>}
                    {task.item_status === "cancelled" && <span className="cell-sub">Customer declined</span>}
                    {task.item_status === "completed" && task.handover_status && (
                      <StatusBadge status={task.handover_status} label={`Handover ${task.handover_status.replace(/_/g, " ")}`} />
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableFrame>

      {inspectionTask && (
        <InspectionDialog
          task={inspectionTask}
          onClose={() => setInspectionTask(null)}
          onSubmitted={() => {
            toast(`Inspection recorded for ${inspectionTask.item_name}. The customer can now accept or decline.`);
            setInspectionTask(null);
            loadTasks();
          }}
        />
      )}
      {handoverTask && (
        <HandoverDialog
          task={handoverTask}
          partners={partners}
          onClose={() => setHandoverTask(null)}
          onSubmitted={() => {
            toast(`Handover recorded for ${handoverTask.item_name}.`);
            setHandoverTask(null);
            loadTasks();
          }}
        />
      )}
    </div>
  );
}
