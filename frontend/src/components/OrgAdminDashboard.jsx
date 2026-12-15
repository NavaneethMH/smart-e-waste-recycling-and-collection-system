import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  fetchOrgProfile, fetchOrgPricingRules, createPricingRule,
  fetchOrgEmployees, addEmployee, fetchOrgOffers, assignCollector,
  fetchOrgPayouts, markPaymentPaid, markIncentivePaid
} from "../services/api";
import { RefreshCw } from "lucide-react";
import {
  fmtMoney as fmt, fmtDate, humanize, StatusBadge, Button, IconButton, Dialog,
  friendlyError, ErrorBanner, EmptyState, SkeletonRows, SkeletonBlock, Field,
  useFieldValidation, focusField, useToast, PageHeader, KpiStrip, ListToolbar,
  TableFrame, BarChart, ToneIcon, matchesSearch
} from "./ui";

// Must match the AI model's categories (ml/inference.py): offers are matched on the predicted category.
const RULE_CATEGORIES = [
  { id: "phones", label: "Phones" },
  { id: "computers", label: "Computers (Laptops, Desktops)" },
  { id: "tvs", label: "TVs & Displays" },
  { id: "cables", label: "Cables & Chargers" },
  { id: "appliances", label: "Small Appliances" },
];
const ruleCategoryLabel = (id) => RULE_CATEGORIES.find((c) => c.id === id)?.label || humanize(id) || "—";

const CONDITIONS = [
  { id: "good", label: "Good", hint: "Works, light wear" },
  { id: "mild", label: "Mild", hint: "Minor faults" },
  { id: "damaged", label: "Damaged", hint: "Broken or not working" },
];

const OPEN_PICKUP_STATUSES = ["requested", "assigned", "in_transit", "arrived"];

/** Where an accepted offer's pickup stands, in words an org admin uses. */
function pickupStage(o) {
  if (!o.collection_request_id || !o.collection_status) return "awaiting_request";
  if (o.collection_status === "requested") return "needs_collector";
  if (o.collection_status === "assigned") return "assigned";
  if (["in_transit", "arrived"].includes(o.collection_status)) return "on_the_way";
  return "collected";
}
const PICKUP_STAGES = [
  { id: "awaiting_request", label: "Waiting for customer" },
  { id: "needs_collector", label: "Needs a collector" },
  { id: "assigned", label: "Collector assigned" },
  { id: "on_the_way", label: "On the way" },
  { id: "collected", label: "Collected" },
];

/* ── Overview (Dashboard) ─────────────────────────────────── */
function OverviewTab({ profile, offers, payouts, loaded, onNavigate, onOpenStage }) {
  const won = offers.filter((o) => o.offer_status === "selected");
  const activeOffers = offers.filter((o) => o.offer_status === "issued").length;
  const pendingPickups = offers.filter((o) => OPEN_PICKUP_STATUSES.includes(o.collection_status)).length;
  const totalRevenue = won
    .filter((o) => o.final_offer_amount)
    .reduce((s, o) => s + Number(o.final_offer_amount || 0), 0);

  const needsCollector = won.filter((o) => pickupStage(o) === "needs_collector").length;
  const unpaidCustomers = (payouts.payments || []).filter((p) => p.payment_status !== "completed");
  const unpaidCollectors = (payouts.incentives || []).filter((i) => i.incentive_status !== "paid");
  const sum = (rows) => rows.reduce((t, r) => t + Number(r.amount || 0), 0);

  const stageCounts = PICKUP_STAGES.map((s) => ({ ...s, count: won.filter((o) => pickupStage(o) === s.id).length }));

  const attention = [
    needsCollector > 0 && {
      key: "dispatch",
      text: `${needsCollector} ${needsCollector === 1 ? "pickup needs" : "pickups need"} a collector.`,
      action: "Assign collectors", to: "dispatch",
    },
    unpaidCustomers.length > 0 && {
      key: "customers",
      text: `${unpaidCustomers.length} ${unpaidCustomers.length === 1 ? "customer is" : "customers are"} waiting for ${fmt(sum(unpaidCustomers))}.`,
      action: "Record payments", to: "payments",
    },
    unpaidCollectors.length > 0 && {
      key: "collectors",
      text: `${fmt(sum(unpaidCollectors))} in collector incentives is unpaid.`,
      action: "Record payments", to: "payments",
    },
  ].filter(Boolean);

  return (
    <>
      <KpiStrip
        label="Organisation summary"
        loading={!loaded}
        items={[
          { label: "Open offers", value: activeOffers, note: "Waiting for a customer to choose" },
          { label: "Offers won", value: won.length, note: `Of ${offers.length} offers made` },
          { label: "Pickups in progress", value: pendingPickups, note: needsCollector ? `${needsCollector} still need a collector` : undefined },
          { label: "Value of won offers", value: totalRevenue, format: fmt, note: "Final amounts agreed so far" },
        ]}
      />

      <div className="grid-2">
        <section className="section" aria-labelledby="attention-title">
          <div className="section-head"><h2 id="attention-title" className="section-title">Needs your attention</h2></div>
          {!loaded ? <SkeletonBlock height={96} /> : attention.length === 0 ? (
            <div className="panel"><p className="muted">Nothing is waiting on you. New pickups and payments show up here.</p></div>
          ) : (
            <ul className="activity activity-actions">
              {attention.map((a) => (
                <li key={a.key} className="activity-item">
                  <span className="activity-text">{a.text}</span>
                  {onNavigate && (
                    <button type="button" className="secondary-btn btn-sm" onClick={() => onNavigate(a.to)}>{a.action}</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="section" aria-labelledby="pipeline-title">
          <div className="section-head">
            <div>
              <h2 id="pipeline-title" className="section-title">Pickups for won offers</h2>
              <p className="section-desc">Where each item you have won stands right now. Choose a stage to open it in dispatch.</p>
            </div>
          </div>
          <div className="panel">
            {!loaded ? <SkeletonBlock height={140} /> : won.length === 0 ? (
              <p className="muted">No won offers yet. When a customer chooses your offer, its pickup is tracked here.</p>
            ) : (
              <BarChart
                wide
                labelledBy="pipeline-title"
                onSelect={onOpenStage}
                items={stageCounts.map((s) => ({
                  key: s.id, label: s.label, value: s.count,
                  detail: `${Math.round((s.count / won.length) * 100)}% of won offers`,
                }))}
              />
            )}
          </div>
        </section>
      </div>

      <section className="section" aria-labelledby="org-details-title">
        <div className="section-head"><h2 id="org-details-title" className="section-title">Organisation details</h2></div>
        <div className="panel">
          {!profile ? <SkeletonBlock height={96} /> : (
            <dl className="detail-list">
              {[
                ["Registered name", profile.name],
                ["Registration number", profile.registration_number || "—"],
                ["Contact email", profile.contact_email || "—"],
                ["Contact phone", profile.phone || "—"],
                ["Address", profile.address || "—"],
                ["Member since", fmtDate(profile.created_at)],
              ].map(([label, val]) => (
                <div key={label}><dt>{label}</dt><dd>{val}</dd></div>
              ))}
            </dl>
          )}
        </div>
      </section>
    </>
  );
}

/* ── Pricing rules (List / Index) ─────────────────────────── */
const EMPTY_RULE = { item_category: "phones", condition: "good", base_rate: "", rate_unit: "per_item", margin_percentage: "0" };

function AddRuleDialog({ preset, onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({ ...EMPTY_RULE, ...preset });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const { errors, bind, validateAll, clear } = useFieldValidation(form, {
    base_rate: (v) => (!(parseFloat(v) > 0) ? "Enter a base rate above ₹0, like 250." : ""),
    margin_percentage: (v) => (v === "" || !(parseFloat(v) >= 0) ? "Enter a margin of 0 or more. Use 0 to offer exactly the base rate." : ""),
  });

  const set = (name, value) => { setForm((f) => ({ ...f, [name]: value })); clear(name); };
  const base = parseFloat(form.base_rate);
  const margin = parseFloat(form.margin_percentage) || 0;
  const preview = base > 0 ? base * (1 + margin / 100) : null;
  const unitWord = form.rate_unit === "per_kg" ? "per kg" : "per item";

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { ok, firstBad } = validateAll();
    if (!ok) { focusField(`rule-${firstBad === "base_rate" ? "base" : "margin"}`); return; }
    setSubmitting(true);
    setError(null);
    try {
      await createPricingRule({
        item_category: form.item_category,
        condition: form.condition,
        base_rate: parseFloat(form.base_rate),
        rate_unit: form.rate_unit,
        margin_percentage: parseFloat(form.margin_percentage),
      });
      toast(`Rule created for ${ruleCategoryLabel(form.item_category)}, ${form.condition} condition.`);
      onCreated();
      onClose();
    } catch (err) {
      setError(friendlyError(err, "We couldn't create the rule."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      title="Add a pricing rule"
      description="Matching items get an offer from you automatically. A new rule for the same category and condition replaces the old one."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          <Button type="submit" form="rule-form" busy={submitting} busyLabel="Creating rule…">Create rule</Button>
        </>
      }
    >
      <form id="rule-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        {error && <ErrorBanner message={error.message} details={error.details} />}
        <Field id="rule-category" label="Category">
          <select className="form-select" value={form.item_category} onChange={(e) => set("item_category", e.target.value)} data-autofocus>
            {RULE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <fieldset className="choice-group" style={{ border: "none", padding: 0, margin: 0 }}>
          <legend className="field-label">Condition</legend>
          <div className="choice-grid">
            {CONDITIONS.map((c) => (
              <label key={c.id} className="choice">
                <input type="radio" name="rule-condition" value={c.id} checked={form.condition === c.id} onChange={() => set("condition", c.id)} />
                <span><span className="choice-title">{c.label}</span><span className="choice-hint">{c.hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="form-row">
          <Field id="rule-base" label="Base rate (₹)" required error={errors.base_rate}>
            <input type="number" inputMode="decimal" min="0.01" step="0.01" className="form-input" placeholder="250.00"
              value={form.base_rate} onChange={(e) => set("base_rate", e.target.value)} {...bind("base_rate")} />
          </Field>
          <Field id="rule-unit" label="Rate unit">
            <select className="form-select" value={form.rate_unit} onChange={(e) => set("rate_unit", e.target.value)}>
              <option value="per_item">Per item</option>
              <option value="per_kg">Per kg</option>
            </select>
          </Field>
        </div>
        <Field
          id="rule-margin"
          label="Margin Percentage (%)"
          error={errors.margin_percentage}
          hint={preview ? `Added on top of the base rate. Customers see ${fmt(preview)} ${unitWord}.` : "Added on top of the base rate."}
        >
          <input type="number" inputMode="decimal" step="0.1" min="0" className="form-input"
            value={form.margin_percentage} onChange={(e) => set("margin_percentage", e.target.value)} {...bind("margin_percentage")} />
        </Field>
      </form>
    </Dialog>
  );
}

/* ── Which category and condition pairs have an active rule ── */
function RuleCoverage({ rules, canAdd, onAdd }) {
  const active = rules.filter((r) => r.is_active !== false);
  const ruleFor = (category, condition) => active.find((r) => r.item_category === category && r.condition === condition);
  const total = RULE_CATEGORIES.length * CONDITIONS.length;
  const covered = RULE_CATEGORIES.reduce((n, c) => n + CONDITIONS.filter((k) => ruleFor(c.id, k.id)).length, 0);

  return (
    <div className="panel stack-4">
      <div>
        <h3 id="coverage-title" className="section-title">What you make offers on</h3>
        <p className="section-desc">
          {covered === total
            ? `You have a price for all ${total} combinations.`
            : `You have a price for ${covered} of ${total} combinations. Items in the empty ones get no offer from you.`}
        </p>
      </div>
      <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="coverage-title">
        <table className="coverage">
          <thead>
            <tr>
              <th scope="col"><span className="visually-hidden">Category</span></th>
              {CONDITIONS.map((k) => <th key={k.id} scope="col">{k.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {RULE_CATEGORIES.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.label}</th>
                {CONDITIONS.map((k) => {
                  const rule = ruleFor(c.id, k.id);
                  if (rule) {
                    return (
                      <td key={k.id} className="has-rule">
                        {fmt(Number(rule.base_rate) * (1 + (parseFloat(rule.margin_percentage) || 0) / 100))}
                        <span className="cell-sub">per {rule.rate_unit === "per_kg" ? "kg" : "item"}</span>
                      </td>
                    );
                  }
                  return (
                    <td key={k.id}>
                      {canAdd ? (
                        <button type="button" className="coverage-add" onClick={() => onAdd({ item_category: c.id, condition: k.id })}>
                          Add price<span className="visually-hidden"> for {c.label}, {k.label.toLowerCase()} condition</span>
                        </button>
                      ) : <span className="cell-sub">No price</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PricingRulesTab({ profile, rules, loaded, onRuleCreated }) {
  const [adding, setAdding] = useState(null); // values to start the form with
  const [category, setCategory] = useState("all");
  const [showSuperseded, setShowSuperseded] = useState(false);

  const isBlocked = profile && profile.verification_status !== "verified";
  const activeCount = rules.filter((r) => r.is_active !== false).length;
  const visible = rules
    .filter((r) => showSuperseded || r.is_active !== false)
    .filter((r) => category === "all" || r.item_category === category)
    .sort((a, b) => ruleCategoryLabel(a.item_category).localeCompare(ruleCategoryLabel(b.item_category))
      || CONDITIONS.findIndex((c) => c.id === a.condition) - CONDITIONS.findIndex((c) => c.id === b.condition)
      || (b.version || 1) - (a.version || 1));
  const filtered = category !== "all";
  const addButton = !isBlocked && <Button onClick={() => setAdding({})}>Add a rule</Button>;

  return (
    <section className="section" aria-labelledby="rules-title">
      <div className="section-head">
        <div>
          <h2 id="rules-title" className="visually-hidden">Pricing rules</h2>
          <p className="section-desc">
            You make an offer automatically when an item&apos;s detected category and condition match an active rule.
            The margin is added on top of the base rate; customers only see the final amount.
          </p>
        </div>
        {addButton}
      </div>

      {isBlocked && (
        <div className="banner banner-warning" role="status">
          <ToneIcon tone="warning" />
          <p className="banner-text">Rules can be added once a platform admin verifies your organisation.</p>
        </div>
      )}

      {loaded && <RuleCoverage rules={rules} canAdd={Boolean(profile) && !isBlocked} onAdd={setAdding} />}

      {rules.length > 0 && (
        <div className="list-toolbar">
          <div className="toolbar-field">
            <label htmlFor="rules-category" className="toolbar-label">Category</label>
            <select id="rules-category" className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All categories</option>
              {RULE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <label className="check-row" style={{ alignSelf: "flex-end" }}>
            <input type="checkbox" checked={showSuperseded} onChange={(e) => setShowSuperseded(e.target.checked)} />
            <span>Show replaced versions</span>
          </label>
        </div>
      )}

      <TableFrame
        label="Pricing rules"
        footer={loaded && rules.length > 0 ? `${activeCount} active ${activeCount === 1 ? "rule" : "rules"}` : null}
      >
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col">Condition</th>
            <th scope="col" className="num">Base rate</th>
            <th scope="col" className="num">Margin</th>
            <th scope="col" className="num">Customer sees</th>
            <th scope="col">Version</th>
            <th scope="col">In effect from</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={3} cols={7} />}
          {loaded && rules.length === 0 && (
            <tr><td colSpan={7}>
              <EmptyState
                title="No pricing rules yet"
                body="Add a rule for each category and condition you buy, so matching items get an offer from you automatically."
                action={addButton || null}
              />
            </td></tr>
          )}
          {loaded && rules.length > 0 && visible.length === 0 && (
            <tr><td colSpan={7}>
              <EmptyState
                compact
                title="No rules in this category"
                body="Add one, or look at another category."
                action={<button type="button" className="secondary-btn" onClick={() => setCategory("all")}>Clear all filters</button>}
              />
            </td></tr>
          )}
          {visible.map((rule) => {
            const m = parseFloat(rule.margin_percentage) || 0;
            const unit = rule.rate_unit === "per_kg" ? "kg" : "item";
            return (
              <tr key={rule.id} className={rule.is_active === false ? "row-archived" : ""}>
                <td><span className="cell-primary">{ruleCategoryLabel(rule.item_category)}</span></td>
                <td>{humanize(rule.condition)}</td>
                <td className="num">{fmt(rule.base_rate)} <span className="cell-sub">per {unit}</span></td>
                <td className="num">{m >= 0 ? "+" : ""}{rule.margin_percentage}%</td>
                <td className="num"><span className="amount">{fmt(Number(rule.base_rate) * (1 + m / 100))}</span></td>
                <td>v{rule.version || 1}{rule.is_active === false && <span className="cell-sub">Replaced</span>}</td>
                <td className="cell-date">{fmtDate(rule.effective_from || rule.created_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </TableFrame>

      {adding && <AddRuleDialog preset={adding} onClose={() => setAdding(null)} onCreated={onRuleCreated} />}
    </section>
  );
}

/* ── Issued offers (List / Index) ─────────────────────────── */
function IssuedOffersTab({ offers, loaded }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");

  const statuses = [...new Set(offers.map((o) => o.offer_status).filter(Boolean))];
  const byCategory = [...new Set(offers.map((o) => o.item_category))]
    .map((id) => {
      const made = offers.filter((o) => o.item_category === id);
      const won = made.filter((o) => o.offer_status === "selected").length;
      return { key: String(id), label: ruleCategoryLabel(id), value: made.length, detail: `${won} of ${made.length} chosen by the customer` };
    })
    .sort((a, b) => b.value - a.value);
  const visible = offers
    .filter((o) => status === "all" || o.offer_status === status)
    .filter((o) => matchesSearch(search, o.item_name, o.item_category))
    .sort((a, b) => sort === "amount"
      ? Number(b.provisional_amount || 0) - Number(a.provisional_amount || 0)
      : new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const clear = () => { setSearch(""); setStatus("all"); };

  return (
    <section className="section" aria-labelledby="offers-title">
      <div className="section-head">
        <div>
          <h2 id="offers-title" className="visually-hidden">Issued offers</h2>
          <p className="section-desc">Every provisional offer your rules have made, and whether the customer chose it.</p>
        </div>
      </div>

      {byCategory.length > 0 && (
        <div className="panel stack-4">
          <h3 id="offers-by-category" className="section-title">Offers made by category</h3>
          <BarChart wide labelledBy="offers-by-category" items={byCategory} />
        </div>
      )}

      {offers.length > 0 && (
        <ListToolbar
          search={search} onSearch={setSearch} searchLabel="Search offers" placeholder="Item or category"
          filters={[{
            id: "offer-status", label: "Status", value: status, onChange: setStatus,
            options: [{ value: "all", label: "All statuses" }, ...statuses.map((s) => ({ value: s, label: humanize(s) }))],
          }]}
          sort={{ id: "offer-sort", value: sort, onChange: setSort, options: [
            { value: "newest", label: "Newest first" }, { value: "amount", label: "Highest amount" },
          ] }}
        />
      )}

      <TableFrame label="Issued marketplace offers" footer={loaded && offers.length > 0 ? `Showing ${visible.length} of ${offers.length} offers` : null}>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Category</th>
            <th scope="col" className="num">Provisional amount</th>
            <th scope="col">Status</th>
            <th scope="col">Issued</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={4} cols={5} />}
          {loaded && offers.length === 0 && (
            <tr><td colSpan={5}>
              <EmptyState
                title="No offers issued yet"
                body="Offers are made automatically when a submitted item matches one of your active pricing rules."
              />
            </td></tr>
          )}
          {loaded && offers.length > 0 && visible.length === 0 && (
            <tr><td colSpan={5}>
              <EmptyState compact title="No offers match" body="Try a broader search or another status."
                action={<button type="button" className="secondary-btn" onClick={clear}>Clear all filters</button>} />
            </td></tr>
          )}
          {visible.map((o) => (
            <tr key={o.id}>
              <td><span className="cell-primary">{o.item_name || "—"}</span></td>
              <td>{ruleCategoryLabel(o.item_category)}</td>
              <td className="num">
                <span className="amount">{fmt(o.provisional_amount)}</span>
                {o.rate_unit && <span className="cell-sub">{o.rate_unit === "per_kg" ? "Per kg" : "Per item"}</span>}
              </td>
              <td><StatusBadge status={o.offer_status} label={o.offer_status === "selected" ? "Won" : undefined} /></td>
              <td className="cell-date">{fmtDate(o.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
    </section>
  );
}

/* ── Dispatch (List / Index) ──────────────────────────────── */
// Why a collector can't be assigned any more, by pickup status
const ASSIGN_CLOSED = {
  in_transit: "Collector already on the job",
  arrived: "Collector already on the job",
  completed: "Pickup finished",
  cancelled: "Pickup cancelled",
};

function DispatchTab({ offers, employees, loaded, initialStage, onAssigned }) {
  const toast = useToast();
  const [selectedCollector, setSelectedCollector] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [assigning, setAssigning] = useState(null);
  const [changed, setChanged] = useState(null); // the row to point out after an update
  const [error, setError] = useState(null);
  const [stage, setStage] = useState(initialStage);
  const [search, setSearch] = useState("");

  const wonOffers = offers.filter((o) => o.offer_status === "selected");
  const collectors = employees.filter((e) => e.is_active && e.user?.role === "collector");

  const counts = useMemo(() => {
    const c = { all: wonOffers.length };
    wonOffers.forEach((o) => { const s = pickupStage(o); c[s] = (c[s] || 0) + 1; });
    return c;
  }, [wonOffers]);

  // Pre-select the current collector, or the only one there is.
  const chosenFor = (o) => selectedCollector[o.id] ?? (o.collector_id ? String(o.collector_id) : collectors.length === 1 ? String(collectors[0].user_id) : "");

  const handleAssign = async (o) => {
    const collectorUserId = chosenFor(o);
    if (!collectorUserId) {
      setRowErrors((e) => ({ ...e, [o.id]: "Choose a collector first." }));
      document.getElementById(`assign-${o.id}`)?.focus();
      return;
    }
    setAssigning(o.id);
    setChanged(null);
    setError(null);
    try {
      await assignCollector(o.collection_request_id, collectorUserId);
      const who = collectors.find((c) => String(c.user_id) === String(collectorUserId))?.user?.full_name || "the collector";
      toast(`Pickup of ${o.item_name || "the item"} assigned to ${who}.`);
      setChanged(o.id);
      onAssigned();
    } catch (err) {
      setError(friendlyError(err, "We couldn't assign the collector."));
    } finally {
      setAssigning(null);
    }
  };

  const visible = wonOffers
    .filter((o) => stage === "all" || pickupStage(o) === stage)
    .filter((o) => matchesSearch(search, o.item_name, o.pickup_address, o.collector_name));
  const tabs = [{ id: "all", label: "All" }, ...PICKUP_STAGES];

  return (
    <section className="section" aria-labelledby="dispatch-title">
      <div className="section-head">
        <div>
          <h2 id="dispatch-title" className="visually-hidden">Dispatch</h2>
          <p className="section-desc">Assign a collector once the customer has asked for a pickup. You can reassign until the collector sets off.</p>
        </div>
      </div>

      {error && <ErrorBanner message={error.message} details={error.details} onDismiss={() => setError(null)} />}
      {loaded && wonOffers.length > 0 && collectors.length === 0 && (
        <div className="banner banner-warning" role="status">
          <ToneIcon tone="warning" />
          <p className="banner-text">You have no active collectors. Add one before assigning pickups.</p>
        </div>
      )}

      <div className="seg-tabs" role="group" aria-label="Filter pickups by stage">
        {tabs.map((s) => (
          <button key={s.id} type="button" className="seg-tab" aria-pressed={stage === s.id} onClick={() => setStage(s.id)}>
            {s.label} <span className="seg-count">{loaded ? counts[s.id] || 0 : "–"}</span>
          </button>
        ))}
      </div>

      {wonOffers.length > 0 && (
        <ListToolbar search={search} onSearch={setSearch} searchLabel="Search pickups" placeholder="Item, address or collector" />
      )}

      <TableFrame className="table-cards" label="Won contracts for dispatch" footer={loaded && wonOffers.length > 0 ? `Showing ${visible.length} of ${wonOffers.length} won offers` : null}>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="num">Amount</th>
            <th scope="col">Pickup</th>
            <th scope="col">Assign collector</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={3} cols={4} />}
          {loaded && wonOffers.length === 0 && (
            <tr><td colSpan={4}>
              <EmptyState title="No won offers to dispatch" body="When a customer chooses your offer and asks for a pickup, you assign a collector here." />
            </td></tr>
          )}
          {loaded && wonOffers.length > 0 && visible.length === 0 && (
            <tr><td colSpan={4}>
              <EmptyState compact title="Nothing at this stage" body="No pickups match this stage and search."
                action={<button type="button" className="secondary-btn" onClick={() => { setStage("all"); setSearch(""); }}>Clear all filters</button>} />
            </td></tr>
          )}
          {visible.map((o) => {
            const canAssign = o.collection_request_id && ["requested", "assigned"].includes(o.collection_status);
            return (
              <tr key={o.id} className={changed === o.id ? "row-changed" : ""}>
                <td>
                  <span className="cell-primary">{o.item_name || "—"}</span>
                  {o.pickup_address && <span className="cell-sub">{o.pickup_address}</span>}
                </td>
                <td data-label="Amount" className="num"><span className="amount">{fmt(o.final_offer_amount ?? o.provisional_amount)}</span></td>
                <td data-label="Pickup">
                  {o.collection_status
                    ? <StatusBadge status={o.collection_status} />
                    : <span className="cell-sub">Waiting for the customer to request a pickup</span>}
                  {o.collector_name && <span className="cell-sub">Collector: {o.collector_name}</span>}
                </td>
                <td data-label="Collector">
                  {!canAssign ? (
                    <span className="cell-sub">{ASSIGN_CLOSED[o.collection_status] || "Not yet requested"}</span>
                  ) : collectors.length === 0 ? (
                    <span className="cell-sub">Add a collector first</span>
                  ) : (
                    <div className="stack-2">
                      <div className="btn-row">
                        <select
                          id={`assign-${o.id}`}
                          className="form-select inline-select"
                          value={chosenFor(o)}
                          aria-label={`Collector for ${o.item_name || "this pickup"}`}
                          aria-invalid={rowErrors[o.id] ? true : undefined}
                          onChange={(e) => {
                            setSelectedCollector({ ...selectedCollector, [o.id]: e.target.value });
                            setRowErrors((er) => ({ ...er, [o.id]: "" }));
                          }}
                        >
                          <option value="">Choose a collector</option>
                          {collectors.map((c) => (
                            <option key={c.user_id} value={String(c.user_id)}>
                              {c.user.full_name}{c.employee_code ? ` (${c.employee_code})` : ""}
                            </option>
                          ))}
                        </select>
                        <Button size="sm" busy={assigning === o.id} busyLabel="Assigning…" onClick={() => handleAssign(o)}>
                          {o.collector_id ? "Reassign" : "Assign"}
                        </Button>
                      </div>
                      {rowErrors[o.id] && <span className="field-error" role="alert">{rowErrors[o.id]}</span>}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableFrame>
    </section>
  );
}

/* ── Payments (List / Index) ──────────────────────────────── */
const PAYMENT_METHODS = [
  { id: "bank_transfer", label: "Bank transfer" },
  { id: "upi", label: "UPI" },
  { id: "cash", label: "Cash" },
];
const methodLabel = (id) => PAYMENT_METHODS.find((m) => m.id === id)?.label || id;
const METHOD_KEY = "ewaste:org-payment-method";

function PaidBadge({ paid }) {
  return <StatusBadge status={paid ? "completed" : "pending"} label={paid ? "Paid" : "Not paid"} />;
}

function RecordPaymentDialog({ payment, onClose, onDone }) {
  const toast = useToast();
  const [method, setMethod] = useState(() => {
    const saved = localStorage.getItem(METHOD_KEY);
    return PAYMENT_METHODS.some((m) => m.id === saved) ? saved : "bank_transfer";
  });
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await markPaymentPaid(payment.purchase_id, method, method === "cash" ? null : reference.trim());
      localStorage.setItem(METHOD_KEY, method);
      toast(`Recorded ${fmt(payment.amount)} paid to ${payment.customer_name || "the customer"}.`);
      onDone();
      onClose();
    } catch (err) {
      setError(friendlyError(err, "We couldn't record the payment."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={`Record payment for ${payment.item_name || "this item"}`}
      description={`Pay ${payment.customer_name || "the customer"} ${fmt(payment.amount)} the usual way first. The app doesn't send money; it records that you paid.`}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          <Button type="submit" form="pay-form" busy={busy} busyLabel="Recording…">Record {fmt(payment.amount)} paid</Button>
        </>
      }
    >
      <form id="pay-form" className="form-stack" onSubmit={submit}>
        {error && <ErrorBanner message={error.message} details={error.details} />}
        <Field id="pay-method" label="Payment method">
          <select className="form-select" value={method} onChange={(e) => setMethod(e.target.value)} data-autofocus>
            {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </Field>
        {method !== "cash" && (
          <Field id="pay-ref" label="Transaction reference" optional hint="The UTR or UPI reference, so the customer can match it.">
            <input type="text" className="form-input" maxLength={100} placeholder="UTR123456789"
              value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
        )}
      </form>
    </Dialog>
  );
}

function RecordIncentiveDialog({ incentive, onClose, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await markIncentivePaid(incentive.incentive_id);
      toast(`Recorded ${fmt(incentive.amount)} paid to ${incentive.collector_name || "the collector"}.`);
      onDone();
      onClose();
    } catch (err) {
      setError(friendlyError(err, "We couldn't record the payment."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={`Record incentive paid to ${incentive.collector_name || "this collector"}`}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose} data-autofocus>Cancel</button>
          <Button busy={busy} busyLabel="Recording…" onClick={confirm}>Record {fmt(incentive.amount)} paid</Button>
        </>
      }
    >
      <p className="dialog-text">
        For the pickup of {incentive.item_name || "an item"} on {fmtDate(incentive.recorded_at)}. Pay the collector first; this only records it.
      </p>
      {error && <ErrorBanner message={error.message} details={error.details} />}
    </Dialog>
  );
}

function PaymentsTab({ payouts, loaded, onPaid }) {
  const [show, setShow] = useState("unpaid");
  const [paying, setPaying] = useState(null);
  const [payingIncentive, setPayingIncentive] = useState(null);
  const [changed, setChanged] = useState(null); // the row to point out after an update
  const { payments = [], incentives = [] } = payouts || {};

  const owedCustomers = payments.filter((p) => p.payment_status !== "completed");
  const owedCollectors = incentives.filter((i) => i.incentive_status !== "paid");
  const sum = (rows) => rows.reduce((t, r) => t + Number(r.amount || 0), 0);

  const shownPayments = show === "unpaid" ? owedCustomers : payments;
  const shownIncentives = show === "unpaid" ? owedCollectors : incentives;

  return (
    <section className="section" aria-labelledby="payments-title">
      <div className="section-head">
        <div>
          <h2 id="payments-title" className="visually-hidden">Payments</h2>
          <p className="section-desc">Pay customers and collectors by bank transfer, UPI or cash, then record it here. The app doesn&apos;t send money itself.</p>
        </div>
      </div>

      <KpiStrip
        label="Payments summary"
        loading={!loaded}
        items={[
          { label: "Owed to customers", value: sum(owedCustomers), format: fmt, note: `${owedCustomers.length} unpaid` },
          { label: "Owed to collectors", value: sum(owedCollectors), format: fmt, note: `${owedCollectors.length} unpaid` },
        ]}
      />

      <div className="seg-tabs" role="group" aria-label="Which payments to show">
        <button type="button" className="seg-tab" aria-pressed={show === "unpaid"} onClick={() => setShow("unpaid")}>
          Still to pay <span className="seg-count">{loaded ? owedCustomers.length + owedCollectors.length : "–"}</span>
        </button>
        <button type="button" className="seg-tab" aria-pressed={show === "all"} onClick={() => setShow("all")}>
          All <span className="seg-count">{loaded ? payments.length + incentives.length : "–"}</span>
        </button>
      </div>

      <h3 className="section-title" id="pay-customers">Customers</h3>
      <TableFrame label="Payments to customers">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="num">Amount</th>
            <th scope="col">Status</th>
            <th scope="col">Payment</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={2} cols={4} />}
          {loaded && shownPayments.length === 0 && (
            <tr><td colSpan={4}>
              <EmptyState compact
                title={payments.length === 0 ? "Nothing to pay yet" : "All customers are paid"}
                body={payments.length === 0 ? "An item shows up here once its customer accepts your final offer." : "Every accepted offer has a recorded payment."}
                action={payments.length > 0 ? <button type="button" className="secondary-btn" onClick={() => setShow("all")}>Show all payments</button> : null}
              />
            </td></tr>
          )}
          {shownPayments.map((p) => {
            const paid = p.payment_status === "completed";
            return (
              <tr key={p.purchase_id} className={changed === p.purchase_id ? "row-changed" : ""}>
                <td>
                  <span className="cell-primary">{p.item_name || "—"}</span>
                  <span className="cell-sub">{p.customer_name || "Customer"}{p.accepted_at ? `, accepted ${fmtDate(p.accepted_at)}` : ""}</span>
                </td>
                <td className="num"><span className="amount">{fmt(p.amount)}</span></td>
                <td><PaidBadge paid={paid} /></td>
                <td>
                  {paid ? (
                    <>
                      <span className="cell-sub">{methodLabel(p.payment_method)} on {fmtDate(p.paid_at)}</span>
                      {p.transaction_reference && <span className="cell-sub">Ref. {p.transaction_reference}</span>}
                    </>
                  ) : (
                    <Button size="sm" onClick={() => setPaying(p)}>Record payment</Button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableFrame>

      <h3 className="section-title" id="pay-collectors">Collector incentives</h3>
      <TableFrame label="Collector incentives">
        <thead>
          <tr>
            <th scope="col">Collector</th>
            <th scope="col" className="num">Amount</th>
            <th scope="col">Status</th>
            <th scope="col">Payment</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={2} cols={4} />}
          {loaded && shownIncentives.length === 0 && (
            <tr><td colSpan={4}>
              <EmptyState compact
                title={incentives.length === 0 ? "No collector incentives yet" : "All collectors are paid"}
                body={incentives.length === 0 ? "A collector earns an incentive when a customer accepts after their pickup." : "Every incentive has been recorded as paid."}
                action={incentives.length > 0 ? <button type="button" className="secondary-btn" onClick={() => setShow("all")}>Show all payments</button> : null}
              />
            </td></tr>
          )}
          {shownIncentives.map((i) => {
            const paid = i.incentive_status === "paid";
            return (
              <tr key={i.incentive_id} className={changed === i.incentive_id ? "row-changed" : ""}>
                <td>
                  <span className="cell-primary">{i.collector_name || "—"}</span>
                  <span className="cell-sub">Pickup of {i.item_name || "an item"}, {fmtDate(i.recorded_at)}</span>
                </td>
                <td className="num"><span className="amount">{fmt(i.amount)}</span></td>
                <td><PaidBadge paid={paid} /></td>
                <td>
                  {paid ? <span className="cell-sub">Recorded</span>
                    : <Button size="sm" onClick={() => setPayingIncentive(i)}>Record payment</Button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableFrame>

      {paying && <RecordPaymentDialog payment={paying} onClose={() => setPaying(null)}
        onDone={() => { setChanged(paying.purchase_id); onPaid(); }} />}
      {payingIncentive && <RecordIncentiveDialog incentive={payingIncentive} onClose={() => setPayingIncentive(null)}
        onDone={() => { setChanged(payingIncentive.incentive_id); onPaid(); }} />}
    </section>
  );
}

/* ── Collectors (List / Index) ────────────────────────────── */
const EMPTY_EMPLOYEE = { email: "", full_name: "", phone: "", password: "", employee_code: "" };

function AddCollectorDialog({ onClose, onAdded }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_EMPLOYEE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const { errors, bind, validateAll, clear } = useFieldValidation(form, {
    full_name: (v) => (!v.trim() ? "Enter the collector's full name." : ""),
    email: (v) => (!/^\S+@\S+\.\S+$/.test(v.trim()) ? "Enter an email like name@company.com. It becomes their login." : ""),
    phone: (v) => (v && !/^[+\d][\d\s-]{6,}$/.test(v.trim()) ? "Enter a phone number like +91 98765 43210, or leave it empty." : ""),
    password: (v) => (v.length < 8 ? "Use at least 8 characters." : ""),
  });
  const set = (name, value) => { setForm((f) => ({ ...f, [name]: value })); clear(name); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { ok, firstBad } = validateAll();
    if (!ok) { focusField(`emp-${firstBad === "full_name" ? "name" : firstBad}`); return; }
    setSubmitting(true);
    setError(null);
    try {
      await addEmployee({
        email: form.email.trim(),
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        password: form.password,
        employee_code: form.employee_code.trim() || null,
      });
      toast(`${form.full_name.trim()} added. Share the temporary password with them directly.`);
      onAdded();
      onClose();
    } catch (err) {
      setError(friendlyError(err, "We couldn't add the collector."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      title="Add a collector"
      description="Creates a collector login for your field staff. They can change the password after signing in."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          <Button type="submit" form="emp-form" busy={submitting} busyLabel="Adding…">Add collector</Button>
        </>
      }
    >
      <form id="emp-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        {error && <ErrorBanner message={error.message} details={error.details} />}
        <Field id="emp-name" label="Full name" required error={errors.full_name}>
          <input type="text" className="form-input" autoComplete="off" value={form.full_name}
            onChange={(e) => set("full_name", e.target.value)} {...bind("full_name")} data-autofocus />
        </Field>
        <Field id="emp-email" label="Email" required error={errors.email} hint="They sign in with this address.">
          <input type="email" className="form-input" autoComplete="off" placeholder="name@company.com" value={form.email}
            onChange={(e) => set("email", e.target.value)} {...bind("email")} />
        </Field>
        <div className="form-row">
          <Field id="emp-phone" label="Phone" optional error={errors.phone}>
            <input type="tel" className="form-input" placeholder="+91 98765 43210" value={form.phone}
              onChange={(e) => set("phone", e.target.value)} {...bind("phone")} />
          </Field>
          <Field id="emp-code" label="Employee code" optional>
            <input type="text" className="form-input" placeholder="COL-014" value={form.employee_code}
              onChange={(e) => set("employee_code", e.target.value)} />
          </Field>
        </div>
        <Field id="emp-password" label="Temporary password" required error={errors.password} hint="At least 8 characters.">
          <input type="password" className="form-input" autoComplete="new-password" value={form.password}
            onChange={(e) => set("password", e.target.value)} {...bind("password")} />
        </Field>
      </form>
    </Dialog>
  );
}

function EmployeesTab({ employees, offers, loaded, onEmployeeAdded }) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const visible = employees.filter((e) => matchesSearch(search, e.user?.full_name, e.user?.email, e.employee_code));
  const addButton = <Button onClick={() => setShowAdd(true)}>Add a collector</Button>;
  const openPickups = (e) => offers.filter((o) =>
    String(o.collector_id) === String(e.user_id) && OPEN_PICKUP_STATUSES.includes(o.collection_status)).length;

  return (
    <section className="section" aria-labelledby="collectors-title">
      <div className="section-head">
        <div>
          <h2 id="collectors-title" className="visually-hidden">Collectors</h2>
          <p className="section-desc">Field staff who pick up items for your organisation. Only active collectors can be assigned.</p>
        </div>
        {addButton}
      </div>

      {employees.length > 0 && (
        <ListToolbar search={search} onSearch={setSearch} searchLabel="Search collectors" placeholder="Name, email or code" />
      )}

      <TableFrame label="Organisation collectors" footer={loaded && employees.length > 0 ? `Showing ${visible.length} of ${employees.length} collectors` : null}>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Role</th>
            <th scope="col">Status</th>
            <th scope="col" className="num">Open pickups</th>
            <th scope="col">Added</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={3} cols={6} />}
          {loaded && employees.length === 0 && (
            <tr><td colSpan={6}>
              <EmptyState title="No collectors yet" body="Add your field staff so you can assign them pickups." action={addButton} />
            </td></tr>
          )}
          {loaded && employees.length > 0 && visible.length === 0 && (
            <tr><td colSpan={6}>
              <EmptyState compact title="No collectors match" body="Try a shorter name or an email."
                action={<button type="button" className="secondary-btn" onClick={() => setSearch("")}>Clear all filters</button>} />
            </td></tr>
          )}
          {visible.map((e, idx) => (
            <tr key={e.id || idx}>
              <td>
                <span className="cell-primary">{e.user?.full_name || "—"}</span>
                {e.employee_code && <span className="cell-sub">{e.employee_code}</span>}
              </td>
              <td>{e.user?.email ? <a href={`mailto:${e.user.email}`}>{e.user.email}</a> : "—"}</td>
              <td>{humanize(e.designation || e.user?.role || "—")}</td>
              <td><StatusBadge status={e.is_active ? "active" : "suspended"} label={e.is_active ? "Active" : "Inactive"} /></td>
              <td className="num">{openPickups(e)}</td>
              <td className="cell-date">{fmtDate(e.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </TableFrame>

      {showAdd && <AddCollectorDialog onClose={() => setShowAdd(false)} onAdded={onEmployeeAdded} />}
    </section>
  );
}

/* ── OrgAdminDashboard ────────────────────────────────────── */
const SECTIONS = {
  overview: { label: "Overview" },
  pricing: { label: "Pricing rules" },
  offers: { label: "Issued offers" },
  dispatch: { label: "Dispatch" },
  payments: { label: "Payments" },
  employees: { label: "Collectors" },
};

// The navbar is the main section switcher; it passes the section to show.
export default function OrgAdminDashboard({ activeTab = "overview", onNavigate }) {
  const [profile, setProfile] = useState(null);
  const [rules, setRules] = useState([]);
  const [offers, setOffers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [payouts, setPayouts] = useState({ payments: [], incentives: [] });
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [dispatchStage, setDispatchStage] = useState("needs_collector");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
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
      setLoaded(true);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load your organisation's data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const verificationStatus = profile?.verification_status || "pending_verification";
  const section = SECTIONS[activeTab] ? activeTab : "overview";
  const verificationLabel = verificationStatus === "verified" ? "Verified"
    : verificationStatus === "suspended" ? "Suspended" : "Awaiting verification";

  return (
    <div className="view-container">
      <PageHeader
        title={section === "overview" ? (profile?.name || "Your organisation") : SECTIONS[section].label}
        description={section === "overview"
          ? "Pricing, offers, pickups and payments for your organisation at a glance."
          : profile?.name}
        actions={
          <>
            {profile && <StatusBadge status={verificationStatus} label={verificationLabel} />}
            <IconButton label="Refresh data" icon={RefreshCw} onClick={loadAll} aria-busy={loading || undefined} />
          </>
        }
      />

      {error && <ErrorBanner message={error.message} details={error.details} onRetry={loadAll} />}

      {profile && verificationStatus !== "verified" && (
        <div className={`banner ${verificationStatus === "suspended" ? "banner-error" : "banner-warning"}`} role="status">
          <ToneIcon tone={verificationStatus === "suspended" ? "error" : "warning"} />
          <p className="banner-text">
            {verificationStatus === "suspended"
              ? "Your organisation is suspended, so your rules can't make offers. Contact the platform administrator to reactivate it."
              : "A platform admin needs to verify your organisation before your pricing rules can make offers."}
          </p>
        </div>
      )}

      <div className="view-container page-enter" key={section}>
      {section === "overview"  && (
        <OverviewTab profile={profile} offers={offers} payouts={payouts} loaded={loaded}
          onNavigate={onNavigate && ((to) => { setDispatchStage("needs_collector"); onNavigate(to); })}
          onOpenStage={onNavigate && ((stage) => { setDispatchStage(stage); onNavigate("dispatch"); })} />
      )}
      {section === "pricing"   && <PricingRulesTab profile={profile} rules={rules} loaded={loaded} onRuleCreated={loadAll} />}
      {section === "offers"    && <IssuedOffersTab offers={offers} loaded={loaded} />}
      {section === "dispatch"  && <DispatchTab offers={offers} employees={employees} loaded={loaded} initialStage={dispatchStage} onAssigned={loadAll} />}
      {section === "payments"  && <PaymentsTab payouts={payouts} loaded={loaded} onPaid={loadAll} />}
      {section === "employees" && <EmployeesTab employees={employees} offers={offers} loaded={loaded} onEmployeeAdded={loadAll} />}
      </div>
    </div>
  );
}
