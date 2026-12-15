import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  fetchAdminStats, fetchAdminUsers, fetchAdminItems,
  fetchAdminCollectors, fetchAdminCollectionRequests, fetchAdminHandovers,
  fetchAllOrganizations, updateOrgVerification, updateUserRole,
  fetchAdminPartners, createAdminPartner, setAdminPartnerActive, markHandoverReceived
} from "../services/api";
import { RefreshCw } from "lucide-react";
import {
  fmtMoney as fmt, fmtDate, humanize, StatusBadge, Button, IconButton, Dialog, ConfirmDialog,
  friendlyError, ErrorBanner, EmptyState, SkeletonRows, SkeletonBlock, Field, useFieldValidation,
  focusField, useToast, PageHeader, KpiStrip, ListToolbar, TableFrame, BarChart, matchesSearch
} from "./ui";
import { CATEGORIES, categoryLabel, summariseImpact, isCollected, isHandedOver, isRecycled } from "../lib/impact";
import ImpactPanel from "./ImpactPanel";
import { CountUp } from "./motion";

const ROLE_LABELS = { customer: "Customer", collector: "Collector", admin: "Administrator", org_admin: "Organisation admin" };
const OPEN_REQUEST = ["requested", "assigned", "in_transit", "arrived"];

const clearBtn = (onClick) => <button type="button" className="secondary-btn" onClick={onClick}>Clear all filters</button>;

/* ── How far items have travelled, counted from their records ── */
function TraceabilityFlow({ items }) {
  const stages = [
    { label: "Submitted", count: items.length, note: "Entered by customers" },
    { label: "Collected", count: items.filter(isCollected).length, note: "Inspected by a collector" },
    { label: "Handed over", count: items.filter(isHandedOver).length, note: "Given to a recycling partner" },
    { label: "Received", count: items.filter(isRecycled).length, note: "Confirmed by the partner" },
  ];
  const share = (n) => Math.round((n / items.length) * 100);
  return (
    <ol className="trace">
      {stages.map((s, i) => (
        <li key={s.label} className="trace-stage" style={{ "--i": i }}>
          <span className="trace-count"><CountUp value={s.count} /></span>
          <span className="trace-label">{s.label}</span>
          <span className="trace-track" aria-hidden="true"><span style={{ width: `${share(s.count)}%` }} /></span>
          <span className="trace-note">{s.note}{i > 0 && `, ${share(s.count)}% of submitted`}</span>
        </li>
      ))}
    </ol>
  );
}

/* ── Overview (Dashboard) ─────────────────────────────────── */
function OverviewSubTab({ stats, items, orgs, requests, handovers, loaded, onNavigate }) {
  const summary = useMemo(() => summariseImpact(items), [items]);
  const [groupBy, setGroupBy] = useState("status");
  // Grouped from the real item list: /admin/stats only counts four of the statuses
  const groups = useMemo(() => {
    const counts = {};
    items.forEach((i) => {
      const key = groupBy === "status" ? i.status : i.item_category || "";
      counts[key] = (counts[key] || 0) + 1;
    });
    const name = (key) => (groupBy === "status" ? humanize(key) : key ? categoryLabel(key) : "Not declared");
    return Object.entries(counts)
      .map(([key, count]) => ({ key, label: name(key), value: count, detail: `${Math.round((count / items.length) * 100)}% of all items` }))
      .sort((a, b) => b.value - a.value);
  }, [items, groupBy]);

  const pendingOrgs = orgs.filter((o) => o.verification_status === "pending_verification").length;
  const unassigned = requests.filter((r) => r.status === "requested" && !r.collector_id).length;
  const inTransfer = handovers.filter((h) => h.transfer_status === "in_transfer").length;
  const attention = [
    pendingOrgs > 0 && { key: "orgs", text: `${pendingOrgs} ${pendingOrgs === 1 ? "organisation is" : "organisations are"} waiting for verification.`, action: "Review organisations", to: "orgs" },
    inTransfer > 0 && { key: "handovers", text: `${inTransfer} ${inTransfer === 1 ? "handover is" : "handovers are"} on the way to a partner and not yet received.`, action: "Review handovers", to: "logistics" },
    unassigned > 0 && { key: "requests", text: `${unassigned} pickup ${unassigned === 1 ? "request has" : "requests have"} no collector yet.`, action: "Review pickups", to: "logistics" },
  ].filter(Boolean);

  return (
    <>
      <KpiStrip
        label="Platform summary"
        loading={!stats}
        items={[
          { label: "Users", value: stats?.users?.total ?? "—", note: `${stats?.users?.customers ?? 0} customers, ${stats?.users?.collectors ?? 0} collectors` },
          { label: "Items submitted", value: stats?.items?.total ?? "—", note: `${stats?.items?.completed ?? 0} completed` },
          { label: "Provisional value offered", value: Number(stats?.financials?.total_provisional_value || 0), format: fmt, note: "Sum of all provisional offers" },
          { label: "Final value agreed", value: Number(stats?.financials?.total_final_value || 0), format: fmt, note: `${stats?.handovers_count ?? 0} partner handovers` },
        ]}
      />

      <section className="section" aria-labelledby="trace-title">
        <div className="section-head">
          <div>
            <h2 id="trace-title" className="section-title">From submission to recycler</h2>
            <p className="section-desc">How many items have reached each recorded point of the chain.</p>
          </div>
        </div>
        <div className="panel">
          {!loaded ? <SkeletonBlock height={120} /> : items.length === 0
            ? <p className="muted">No items yet. The chain fills in as customers submit items and collectors hand them over.</p>
            : <TraceabilityFlow items={items} />}
        </div>
      </section>

      <div className="grid-2">
        <section className="section" aria-labelledby="admin-attention-title">
          <div className="section-head"><h2 id="admin-attention-title" className="section-title">Needs your attention</h2></div>
          {!loaded ? <SkeletonBlock height={96} /> : attention.length === 0 ? (
            <div className="panel"><p className="muted">Nothing is waiting on you. Verifications, unassigned pickups and open handovers show up here.</p></div>
          ) : (
            <ul className="activity activity-actions">
              {attention.map((a) => (
                <li key={a.key} className="activity-item">
                  <span className="activity-text">{a.text}</span>
                  {onNavigate && <button type="button" className="secondary-btn btn-sm" onClick={() => onNavigate(a.to)}>{a.action}</button>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="section" aria-labelledby="admin-status-title">
          <div className="section-head">
            <div>
              <h2 id="admin-status-title" className="section-title">Items by {groupBy}</h2>
              <p className="section-desc">
                {groupBy === "status" ? "Where every submitted item is in its lifecycle." : "What customers said they were handing in."}
              </p>
            </div>
            <div className="seg-tabs" role="group" aria-label="Group items by">
              <button type="button" className="seg-tab" aria-pressed={groupBy === "status"} onClick={() => setGroupBy("status")}>Status</button>
              <button type="button" className="seg-tab" aria-pressed={groupBy === "category"} onClick={() => setGroupBy("category")}>Category</button>
            </div>
          </div>
          <div className="panel">
            {!loaded ? <SkeletonBlock height={140} /> : groups.length === 0 ? (
              <p className="muted">No items yet. Each status appears here once customers submit items.</p>
            ) : (
              <BarChart key={groupBy} wide labelledBy="admin-status-title" items={groups} />
            )}
          </div>
        </section>
      </div>

      <ImpactPanel
        summary={summary}
        loading={!loaded}
        title="Platform environmental impact"
        description="Counts and weights come from item records across the platform. Carbon and materials are estimates."
        emptyBody="Once collectors inspect items and record their weight, platform-wide impact appears here."
      />
    </>
  );
}

/* ── Users (List / Index) ─────────────────────────────────── */
function UsersSubTab({ users, loaded, onRoleChange, currentUserId }) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [pending, setPending] = useState(null); // { user, role }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const visible = users
    .filter((u) => role === "all" || u.role === role)
    .filter((u) => matchesSearch(search, u.full_name, u.email, u.phone));
  const clear = () => { setSearch(""); setRole("all"); };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onRoleChange(pending.user, pending.role);
      setPending(null);
    } catch (err) {
      setError(friendlyError(err, "We couldn't change the role.").message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section" aria-labelledby="users-title">
      <div className="section-head">
        <div>
          <h2 id="users-title" className="section-title">Users and roles</h2>
          <p className="section-desc">Change a person&apos;s role here. Organisation admins are managed through their organisation, and you can&apos;t change your own role.</p>
        </div>
      </div>

      {users.length > 0 && (
        <ListToolbar
          search={search} onSearch={setSearch} searchLabel="Search users" placeholder="Name, email or phone"
          filters={[{
            id: "user-role", label: "Role", value: role, onChange: setRole,
            options: [{ value: "all", label: "All roles" }, ...Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))],
          }]}
        />
      )}

      <TableFrame label="User accounts" footer={loaded && users.length > 0 ? `Showing ${visible.length} of ${users.length} users` : null}>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Registered</th>
            <th scope="col">Status</th>
            <th scope="col">Role</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={5} cols={5} />}
          {loaded && users.length === 0 && (
            <tr><td colSpan={5}><EmptyState title="No users yet" body="People appear here as soon as they register." /></td></tr>
          )}
          {loaded && users.length > 0 && visible.length === 0 && (
            <tr><td colSpan={5}><EmptyState compact title="No users match" body="Try a broader search or another role." action={clearBtn(clear)} /></td></tr>
          )}
          {visible.map((u) => (
            <tr key={u.id}>
              <td>
                <span className="cell-primary">{u.full_name}</span>
                {u.phone && <span className="cell-sub">{u.phone}</span>}
              </td>
              <td>{u.email}</td>
              <td className="cell-date">{fmtDate(u.created_at)}</td>
              <td><StatusBadge status={u.is_active ? "active" : "suspended"} label={u.is_active ? "Active" : "Inactive"} /></td>
              <td>
                {u.id === currentUserId || u.role === "org_admin" ? (
                  <>
                    <span>{ROLE_LABELS[u.role] || humanize(u.role)}</span>
                    <span className="cell-sub">{u.id === currentUserId ? "Your account" : "Managed by organisation"}</span>
                  </>
                ) : (
                  <select
                    className="form-select inline-select"
                    value={u.role}
                    onChange={(e) => setPending({ user: u, role: e.target.value })}
                    aria-label={`Role for ${u.full_name}`}
                  >
                    <option value="customer">Customer</option>
                    <option value="collector">Collector</option>
                    <option value="admin">Administrator</option>
                  </select>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </TableFrame>

      {pending && (
        <Dialog
          title={`Change ${pending.user.full_name}'s role to ${ROLE_LABELS[pending.role]}?`}
          onClose={busy ? undefined : () => { setPending(null); setError(null); }}
          size="sm"
          footer={
            <>
              <button type="button" className="secondary-btn" data-autofocus onClick={() => { setPending(null); setError(null); }}>Cancel</button>
              <Button variant={pending.role === "admin" ? "danger" : "primary"} busy={busy} busyLabel="Changing…" onClick={confirm}>
                Make {ROLE_LABELS[pending.role].toLowerCase()}
              </Button>
            </>
          }
        >
          <p className="dialog-text">
            {pending.role === "admin"
              ? "Administrators can see every account and change roles, verifications and partners across the platform."
              : `They will see the ${ROLE_LABELS[pending.role].toLowerCase()} screens the next time they load the app.`}
          </p>
          {error && <ErrorBanner message={error} />}
        </Dialog>
      )}
    </section>
  );
}

/* ── Submissions (List / Index) ───────────────────────────── */
function ItemsSubTab({ items, loaded }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("newest");

  const statuses = [...new Set(items.map((i) => i.status).filter(Boolean))];
  const visible = items
    .filter((i) => status === "all" || i.status === status)
    .filter((i) => category === "all" || (category === "none" ? !i.item_category : i.item_category === category))
    .filter((i) => matchesSearch(search, i.item_name, i.brand, i.model))
    .sort((a, b) => sort === "oldest"
      ? new Date(a.submitted_at || 0) - new Date(b.submitted_at || 0)
      : sort === "name" ? String(a.item_name).localeCompare(String(b.item_name))
      : new Date(b.submitted_at || 0) - new Date(a.submitted_at || 0));
  const clear = () => { setSearch(""); setStatus("all"); setCategory("all"); };

  return (
    <section className="section" aria-labelledby="items-title">
      <div className="section-head">
        <div>
          <h2 id="items-title" className="visually-hidden">Submissions</h2>
          <p className="section-desc">Every item customers have submitted, across all organisations.</p>
        </div>
      </div>

      {items.length > 0 && (
        <ListToolbar
          search={search} onSearch={setSearch} searchLabel="Search submissions" placeholder="Item, brand or model"
          filters={[
            { id: "item-status", label: "Status", value: status, onChange: setStatus,
              options: [{ value: "all", label: "All statuses" }, ...statuses.map((s) => ({ value: s, label: humanize(s) }))] },
            { id: "item-category", label: "Category", value: category, onChange: setCategory,
              options: [{ value: "all", label: "All categories" }, ...CATEGORIES.filter((c) => c.id).map((c) => ({ value: c.id, label: c.label })), { value: "none", label: "Not declared" }] },
          ]}
          sort={{ id: "item-sort", value: sort, onChange: setSort, options: [
            { value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "name", label: "Name" },
          ] }}
        />
      )}

      <TableFrame label="All submitted items" footer={loaded && items.length > 0 ? `Showing ${visible.length} of ${items.length} items` : null}>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Category</th>
            <th scope="col">Status</th>
            <th scope="col">Submitted</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={5} cols={4} />}
          {loaded && items.length === 0 && (
            <tr><td colSpan={4}><EmptyState title="No items submitted yet" body="Items appear here as soon as customers submit them for assessment." /></td></tr>
          )}
          {loaded && items.length > 0 && visible.length === 0 && (
            <tr><td colSpan={4}><EmptyState compact title="No items match" body="Try a broader search or fewer filters." action={clearBtn(clear)} /></td></tr>
          )}
          {visible.map((item) => (
            <tr key={item.id}>
              <td>
                <span className="cell-primary">{item.item_name}</span>
                {(item.brand || item.model) && <span className="cell-sub">{[item.brand, item.model].filter(Boolean).join(" ")}</span>}
              </td>
              <td>{item.item_category ? categoryLabel(item.item_category) : "Not declared"}</td>
              <td><StatusBadge status={item.status} /></td>
              <td className="cell-date">{fmtDate(item.submitted_at)}</td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
    </section>
  );
}

/* ── Logistics: pickups, agents, handovers, partners ──────── */
function RequestsSection({ requests, loaded }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("open");
  const statuses = [...new Set(requests.map((r) => r.status).filter(Boolean))];
  const visible = requests
    .filter((r) => status === "all" || (status === "open" ? OPEN_REQUEST.includes(r.status) : r.status === status))
    .filter((r) => matchesSearch(search, r.item_name, r.pickup_address, r.collector_name));
  const clear = () => { setSearch(""); setStatus("all"); };

  return (
    <section className="section" aria-labelledby="requests-title">
      <div className="section-head">
        <div>
          <h2 id="requests-title" className="section-title">Doorstep pickups</h2>
          <p className="section-desc">Every pickup customers have requested, and who is collecting it.</p>
        </div>
      </div>
      {requests.length > 0 && (
        <ListToolbar
          search={search} onSearch={setSearch} searchLabel="Search pickups" placeholder="Item, address or collector"
          filters={[{ id: "req-status", label: "Status", value: status, onChange: setStatus, options: [
            { value: "open", label: "Open pickups" }, { value: "all", label: "All statuses" },
            ...statuses.map((s) => ({ value: s, label: humanize(s) })),
          ] }]}
        />
      )}
      <TableFrame label="Collection requests" footer={loaded && requests.length > 0 ? `Showing ${visible.length} of ${requests.length} pickups` : null}>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Pickup address</th>
            <th scope="col">Status</th>
            <th scope="col">Collector</th>
            <th scope="col">Requested</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={3} cols={5} />}
          {loaded && requests.length === 0 && (
            <tr><td colSpan={5}><EmptyState compact title="No pickups requested yet" body="Pickups appear here once a customer accepts an offer and asks for collection." /></td></tr>
          )}
          {loaded && requests.length > 0 && visible.length === 0 && (
            <tr><td colSpan={5}><EmptyState compact title="No pickups match" body={status === "open" ? "There are no open pickups right now." : "Try a broader search."} action={clearBtn(clear)} /></td></tr>
          )}
          {visible.map((r) => (
            <tr key={r.id}>
              <td><span className="cell-primary">{r.item_name}</span></td>
              <td style={{ minWidth: 200 }}>{r.pickup_address}</td>
              <td><StatusBadge status={r.status} /></td>
              <td>{r.collector_id ? r.collector_name : <span className="cell-sub">Not assigned</span>}</td>
              <td className="cell-date">{fmtDate(r.requested_at)}</td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
    </section>
  );
}

function AgentsSection({ collectors, requests, loaded }) {
  const [search, setSearch] = useState("");
  const load = useMemo(() => {
    const m = {};
    requests.forEach((r) => {
      if (!r.collector_id) return;
      const k = String(r.collector_id);
      m[k] = m[k] || { open: 0, done: 0 };
      if (OPEN_REQUEST.includes(r.status)) m[k].open += 1; else m[k].done += 1;
    });
    return m;
  }, [requests]);
  const visible = collectors.filter((c) => matchesSearch(search, c.full_name, c.email, c.phone));

  return (
    <section className="section" aria-labelledby="agents-title">
      <div className="section-head">
        <div>
          <h2 id="agents-title" className="section-title">Collection agents</h2>
          <p className="section-desc">Everyone with the collector role, and how many pickups each has open.</p>
        </div>
      </div>
      {collectors.length > 0 && (
        <ListToolbar search={search} onSearch={setSearch} searchLabel="Search agents" placeholder="Name, email or phone" />
      )}
      <TableFrame label="Collection agents" footer={loaded && collectors.length > 0 ? `Showing ${visible.length} of ${collectors.length} agents` : null}>
        <thead>
          <tr>
            <th scope="col">Agent</th>
            <th scope="col">Contact</th>
            <th scope="col" className="num">Open pickups</th>
            <th scope="col" className="num">Past pickups</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={3} cols={4} />}
          {loaded && collectors.length === 0 && (
            <tr><td colSpan={4}><EmptyState compact title="No collection agents yet" body="Organisations add collectors from their own dashboard, or you can give a user the collector role under Users." /></td></tr>
          )}
          {loaded && collectors.length > 0 && visible.length === 0 && (
            <tr><td colSpan={4}><EmptyState compact title="No agents match" body="Try a shorter name." action={clearBtn(() => setSearch(""))} /></td></tr>
          )}
          {visible.map((c) => (
            <tr key={c.id}>
              <td><span className="cell-primary">{c.full_name}</span></td>
              <td>
                {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
                {c.phone && <a className="cell-sub" href={`tel:${c.phone}`}>{c.phone}</a>}
              </td>
              <td className="num">{load[String(c.id)]?.open || 0}</td>
              <td className="num">{load[String(c.id)]?.done || 0}</td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
    </section>
  );
}

function HandoversSection({ handovers, loaded, onMarkReceived }) {
  const [busy, setBusy] = useState(null);
  const [show, setShow] = useState("in_transfer");
  const visible = handovers.filter((h) => show === "all" || h.transfer_status === show);
  const inTransfer = handovers.filter((h) => h.transfer_status === "in_transfer").length;

  const receive = async (h) => {
    setBusy(h.id);
    try { await onMarkReceived(h); } finally { setBusy(null); }
  };

  return (
    <section className="section" aria-labelledby="handovers-title">
      <div className="section-head">
        <div>
          <h2 id="handovers-title" className="section-title">Partner handovers</h2>
          <p className="section-desc">Items collectors have handed to a recycling partner. Mark each one received once the partner confirms it.</p>
        </div>
      </div>
      <div className="seg-tabs" role="group" aria-label="Which handovers to show">
        <button type="button" className="seg-tab" aria-pressed={show === "in_transfer"} onClick={() => setShow("in_transfer")}>
          Awaiting receipt <span className="seg-count">{loaded ? inTransfer : "–"}</span>
        </button>
        <button type="button" className="seg-tab" aria-pressed={show === "all"} onClick={() => setShow("all")}>
          All <span className="seg-count">{loaded ? handovers.length : "–"}</span>
        </button>
      </div>
      <TableFrame label="Partner handover records">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Partner facility</th>
            <th scope="col">Collector</th>
            <th scope="col">Status</th>
            <th scope="col">Handed over</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={2} cols={6} />}
          {loaded && visible.length === 0 && (
            <tr><td colSpan={6}>
              <EmptyState compact
                title={handovers.length === 0 ? "No handovers yet" : "Nothing awaiting receipt"}
                body={handovers.length === 0 ? "Handovers appear here once a collector delivers an item to a partner facility." : "Every handover has been marked received."}
                action={handovers.length > 0 ? <button type="button" className="secondary-btn" onClick={() => setShow("all")}>Show all handovers</button> : null}
              />
            </td></tr>
          )}
          {visible.map((h) => (
            <tr key={h.id}>
              <td><span className="cell-primary">{h.item_name}</span></td>
              <td>{h.partner_name}</td>
              <td>{h.collector_name}</td>
              <td><StatusBadge status={h.transfer_status} /></td>
              <td className="cell-date">{fmtDate(h.handed_over_at)}</td>
              <td>
                {h.transfer_status === "in_transfer" ? (
                  <Button variant="secondary" size="sm" busy={busy === h.id} busyLabel="Saving…" onClick={() => receive(h)}>Mark received</Button>
                ) : (
                  <span className="cell-sub">Received {fmtDate(h.received_at)}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
    </section>
  );
}

const EMPTY_PARTNER = { partner_name: "", partner_type: "recycler", address: "", contact_person: "", phone: "", email: "" };

function AddPartnerDialog({ onClose, onCreate }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_PARTNER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const { errors, bind, validateAll, clear } = useFieldValidation(form, {
    partner_name: (v) => (v.trim().length < 2 ? "Enter the facility's name, at least 2 characters." : ""),
    email: (v) => (v && !/^\S+@\S+\.\S+$/.test(v.trim()) ? "Enter an email like name@company.com, or leave it empty." : ""),
  });
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); clear(k); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { ok, firstBad } = validateAll();
    if (!ok) { focusField(`partner-${firstBad}`); return; }
    setSaving(true);
    setError(null);
    try {
      const payload = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, typeof v === "string" && v.trim() === "" ? null : (typeof v === "string" ? v.trim() : v)])
      );
      await onCreate(payload);
      toast(`${form.partner_name.trim()} added. Collectors can now hand items to it.`);
      onClose();
    } catch (err) {
      setError(friendlyError(err, "We couldn't add the partner."));
    } finally {
      setSaving(false);
    }
  };

  const text = (key, label, props = {}) => (
    <Field id={`partner-${key}`} label={label} optional={!props.required} required={props.required} error={errors[key]}>
      <input className="form-input" value={form[key]} onChange={(e) => set(key, e.target.value)} {...bind(key)} {...props} required={undefined} />
    </Field>
  );

  return (
    <Dialog
      title="Add a recycling partner"
      description="Collectors can only hand items over to active partners."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
          <Button type="submit" form="partner-form" busy={saving} busyLabel="Adding…">Add partner</Button>
        </>
      }
    >
      <form id="partner-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        {error && <ErrorBanner message={error.message} details={error.details} />}
        {text("partner_name", "Facility name", { required: true, "data-autofocus": true })}
        <Field id="partner-type" label="Type">
          <select className="form-select" value={form.partner_type} onChange={(e) => set("partner_type", e.target.value)}>
            <option value="recycler">Recycler</option>
            <option value="refurbisher">Refurbisher</option>
          </select>
        </Field>
        {text("address", "Address")}
        <div className="form-row">
          {text("contact_person", "Contact person")}
          {text("phone", "Phone", { type: "tel", placeholder: "+91 80 1234 5678" })}
        </div>
        {text("email", "Email", { type: "email", placeholder: "name@company.com" })}
      </form>
    </Dialog>
  );
}

function PartnersSection({ partners, loaded, onCreate, onToggle }) {
  const toast = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  const toggle = async (p, active) => {
    setBusy(p.id);
    setError(null);
    try {
      await onToggle(p.id, active);
      toast(active ? `${p.partner_name} is active again.` : `${p.partner_name} deactivated.`);
      setConfirming(null);
    } catch (err) {
      setError(friendlyError(err, "We couldn't update the partner.").message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="section" aria-labelledby="partners-title">
      <div className="section-head">
        <div>
          <h2 id="partners-title" className="section-title">Authorised recycling partners</h2>
          <p className="section-desc">Collectors can only hand items over to active partners listed here.</p>
        </div>
        <Button onClick={() => setShowAdd(true)}>Add a partner</Button>
      </div>
      {error && !confirming && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      <TableFrame label="Recycling partners">
        <thead>
          <tr>
            <th scope="col">Facility</th>
            <th scope="col">Type</th>
            <th scope="col">Contact</th>
            <th scope="col">Status</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={2} cols={5} />}
          {loaded && partners.length === 0 && (
            <tr><td colSpan={5}>
              <EmptyState title="No recycling partners yet" body="Add the facilities you work with so collectors can hand items over to them."
                action={<Button onClick={() => setShowAdd(true)}>Add a partner</Button>} />
            </td></tr>
          )}
          {partners.map((p) => (
            <tr key={p.id}>
              <td>
                <span className="cell-primary">{p.partner_name}</span>
                {p.address && <span className="cell-sub">{p.address}</span>}
              </td>
              <td>{humanize(p.partner_type)}</td>
              <td>
                {p.contact_person && <span>{p.contact_person}</span>}
                {p.phone && <a className="cell-sub" href={`tel:${p.phone}`}>{p.phone}</a>}
                {p.email && <a className="cell-sub" href={`mailto:${p.email}`}>{p.email}</a>}
                {!p.contact_person && !p.phone && !p.email && "—"}
              </td>
              <td><StatusBadge status={p.is_active ? "active" : "suspended"} label={p.is_active ? "Active" : "Inactive"} /></td>
              <td>
                {p.is_active
                  ? <Button variant="secondary" size="sm" onClick={() => setConfirming(p)}>Deactivate</Button>
                  : <Button variant="secondary" size="sm" busy={busy === p.id} busyLabel="Saving…" onClick={() => toggle(p, true)}>Activate</Button>}
              </td>
            </tr>
          ))}
        </tbody>
      </TableFrame>

      {showAdd && <AddPartnerDialog onClose={() => setShowAdd(false)} onCreate={onCreate} />}
      {confirming && (
        <ConfirmDialog
          title={`Deactivate ${confirming.partner_name}?`}
          body="Collectors won't be able to hand new items to this facility. Past handovers stay on record, and you can activate it again later."
          confirmLabel="Deactivate partner"
          busy={busy === confirming.id}
          error={error}
          onConfirm={() => toggle(confirming, false)}
          onCancel={() => { setConfirming(null); setError(null); }}
        />
      )}
    </section>
  );
}

/* ── Organisations (List / Index) ─────────────────────────── */
const ORG_FILTERS = [
  { id: "all", label: "All" },
  { id: "pending_verification", label: "Awaiting verification" },
  { id: "verified", label: "Verified" },
  { id: "suspended", label: "Suspended" },
];

function OrgsSubTab({ orgs, loaded, onVerificationChange }) {
  const toast = useToast();
  const [updating, setUpdating] = useState(null);
  const [error, setError] = useState(null);
  const [suspending, setSuspending] = useState(null);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const handleAction = async (org, status) => {
    setUpdating(org.id + status);
    setError(null);
    try {
      await onVerificationChange(org.id, status);
      toast(status === "verified" ? `${org.name} verified. Its pricing rules can now make offers.`
        : status === "suspended" ? `${org.name} suspended.`
        : `${org.name} reactivated and back in the verification queue.`);
      setSuspending(null);
    } catch (err) {
      setError(friendlyError(err, "We couldn't update the organisation."));
    } finally {
      setUpdating(null);
    }
  };

  const counts = useMemo(() => {
    const c = { all: orgs.length };
    orgs.forEach((o) => { c[o.verification_status] = (c[o.verification_status] || 0) + 1; });
    return c;
  }, [orgs]);
  const visible = orgs
    .filter((o) => filter === "all" || o.verification_status === filter)
    .filter((o) => matchesSearch(search, o.name, o.registration_number, o.contact_email));

  return (
    <section className="section" aria-labelledby="orgs-title">
      <div className="section-head">
        <div>
          <h2 id="orgs-title" className="section-title">Registered organisations</h2>
          <p className="section-desc">Verify an organisation before its pricing rules can make offers. Suspending stops new offers straight away.</p>
        </div>
      </div>

      {error && !suspending && <ErrorBanner message={error.message} details={error.details} onDismiss={() => setError(null)} />}

      <div className="seg-tabs" role="group" aria-label="Filter organisations by verification">
        {ORG_FILTERS.map((f) => (
          <button key={f.id} type="button" className="seg-tab" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label} <span className="seg-count">{loaded ? counts[f.id] || 0 : "–"}</span>
          </button>
        ))}
      </div>

      {orgs.length > 0 && (
        <ListToolbar search={search} onSearch={setSearch} searchLabel="Search organisations" placeholder="Name, registration number or email" />
      )}

      <TableFrame label="Registered organisations" footer={loaded && orgs.length > 0 ? `Showing ${visible.length} of ${orgs.length} organisations` : null}>
        <thead>
          <tr>
            <th scope="col">Organisation</th>
            <th scope="col">Registration number</th>
            <th scope="col">Contact email</th>
            <th scope="col">Verification</th>
            <th scope="col">Registered</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {!loaded && <SkeletonRows rows={3} cols={6} />}
          {loaded && orgs.length === 0 && (
            <tr><td colSpan={6}><EmptyState title="No organisations registered" body="Organisations appear here once they register, ready for you to verify." /></td></tr>
          )}
          {loaded && orgs.length > 0 && visible.length === 0 && (
            <tr><td colSpan={6}><EmptyState compact title="No organisations match" body="Try a broader search or another status."
              action={clearBtn(() => { setFilter("all"); setSearch(""); })} /></td></tr>
          )}
          {visible.map((org) => (
            <tr key={org.id}>
              <td><span className="cell-primary">{org.name}</span></td>
              <td><code className="code-id">{org.registration_number || "—"}</code></td>
              <td>{org.contact_email ? <a href={`mailto:${org.contact_email}`}>{org.contact_email}</a> : "—"}</td>
              <td>
                <StatusBadge status={org.verification_status}
                  label={org.verification_status === "pending_verification" ? "Awaiting verification" : undefined} />
              </td>
              <td className="cell-date">{fmtDate(org.created_at)}</td>
              <td>
                <div className="btn-row">
                  {org.verification_status !== "verified" && org.verification_status !== "suspended" && (
                    <Button size="sm" busy={updating === org.id + "verified"} busyLabel="Verifying…"
                      onClick={() => handleAction(org, "verified")} aria-label={`Verify ${org.name}`}>
                      Verify
                    </Button>
                  )}
                  {org.verification_status !== "suspended" && (
                    <Button variant="secondary" size="sm" onClick={() => setSuspending(org)} aria-label={`Suspend ${org.name}`}>
                      Suspend
                    </Button>
                  )}
                  {org.verification_status === "suspended" && (
                    <Button variant="secondary" size="sm" busy={updating === org.id + "pending_verification"} busyLabel="Reactivating…"
                      onClick={() => handleAction(org, "pending_verification")} aria-label={`Reactivate ${org.name}`}>
                      Reactivate
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </TableFrame>

      {suspending && (
        <ConfirmDialog
          title={`Suspend ${suspending.name}?`}
          body="Its pricing rules stop making offers straight away and its admins see a suspension notice. Offers and pickups already agreed are not cancelled. You can reactivate it later."
          confirmLabel="Suspend organisation"
          busy={updating === suspending.id + "suspended"}
          error={error?.message}
          onConfirm={() => handleAction(suspending, "suspended")}
          onCancel={() => { setSuspending(null); setError(null); }}
        />
      )}
    </section>
  );
}

/* ── AdminDashboard ───────────────────────────────────────── */
const SUB_TABS = {
  overview: { title: "Platform overview", desc: "Users, items, money and impact across the whole platform." },
  users: { title: "Users", desc: "Accounts and roles." },
  items: { title: "Submissions", desc: "Every item in the system." },
  logistics: { title: "Logistics", desc: "Pickups, collection agents, partner handovers and recycling partners." },
  orgs: { title: "Organisations", desc: "Verification and suspension of buyer organisations." },
};

export default function AdminDashboard({ currentSubTab = "overview", currentUserId, onNavigate }) {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [collectors, setCollectors] = useState([]);
  const [requests, setRequests] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [partial, setPartial] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const failed = [];
    const soft = (p, name) => p.catch(() => { failed.push(name); return []; });
    try {
      const [statsData, usersData, itemsData, collectorsData, requestsData, handoversData, orgsData, partnersData] =
        await Promise.all([
          fetchAdminStats(),
          soft(fetchAdminUsers(), "users"),
          soft(fetchAdminItems(), "submissions"),
          soft(fetchAdminCollectors(), "collection agents"),
          soft(fetchAdminCollectionRequests(), "pickups"),
          soft(fetchAdminHandovers(), "handovers"),
          soft(fetchAllOrganizations(), "organisations"),
          soft(fetchAdminPartners(), "partners"),
        ]);
      setStats(statsData);
      setUsers(Array.isArray(usersData) ? usersData : []);
      setItems(Array.isArray(itemsData) ? itemsData : []);
      setCollectors(Array.isArray(collectorsData) ? collectorsData : []);
      setRequests(Array.isArray(requestsData) ? requestsData : []);
      setHandovers(Array.isArray(handoversData) ? handoversData : []);
      setOrgs(Array.isArray(orgsData) ? orgsData : []);
      setPartners(Array.isArray(partnersData) ? partnersData : []);
      setPartial(failed);
      setLoaded(true);
    } catch (err) {
      setError(friendlyError(err, "We couldn't load the platform data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRoleChange = async (user, newRole) => {
    await updateUserRole(user.id, newRole);
    setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, role: newRole } : u));
    toast(`${user.full_name} is now ${newRole === "admin" ? "an administrator" : `a ${ROLE_LABELS[newRole].toLowerCase()}`}.`);
  };

  const handleMarkReceived = async (h) => {
    try {
      const res = await markHandoverReceived(h.id);
      setHandovers((prev) => prev.map((x) => x.id === h.id
        ? { ...x, transfer_status: res.transfer_status, received_at: res.received_at } : x));
      toast(`${h.item_name} marked received at ${h.partner_name}.`);
    } catch (err) {
      toast(friendlyError(err, "We couldn't mark the handover received.").message, "error");
    }
  };

  const handleCreatePartner = async (payload) => {
    const created = await createAdminPartner(payload);
    setPartners((prev) => [created, ...prev]);
  };

  const handleTogglePartner = async (partnerId, isActive) => {
    const updated = await setAdminPartnerActive(partnerId, isActive);
    setPartners((prev) => prev.map((p) => (p.id === partnerId ? updated : p)));
  };

  const handleOrgVerification = async (orgId, status) => {
    await updateOrgVerification(orgId, status);
    setOrgs((prev) => prev.map((o) => o.id === orgId ? { ...o, verification_status: status } : o));
  };

  const tab = SUB_TABS[currentSubTab] ? currentSubTab : "overview";

  return (
    <div className="view-container">
      <PageHeader
        title={SUB_TABS[tab].title}
        description={SUB_TABS[tab].desc}
        actions={<IconButton label="Refresh data" icon={RefreshCw} onClick={loadData} aria-busy={loading || undefined} />}
      />

      {error && <ErrorBanner message={error.message} details={error.details} onRetry={loadData} />}
      {partial.length > 0 && !error && (
        <ErrorBanner
          message={`Some data didn't load: ${partial.join(", ")}. Those lists may look empty.`}
          onRetry={loadData}
          retryLabel="Reload data"
        />
      )}

      {tab === "overview" && (
        <OverviewSubTab stats={stats} items={items} orgs={orgs} requests={requests} handovers={handovers}
          loaded={loaded} onNavigate={onNavigate} />
      )}
      {tab === "users" && (
        <UsersSubTab users={users} loaded={loaded} onRoleChange={handleRoleChange} currentUserId={currentUserId} />
      )}
      {tab === "items" && <ItemsSubTab items={items} loaded={loaded} />}
      {tab === "logistics" && (
        <>
          <RequestsSection requests={requests} loaded={loaded} />
          <AgentsSection collectors={collectors} requests={requests} loaded={loaded} />
          <HandoversSection handovers={handovers} loaded={loaded} onMarkReceived={handleMarkReceived} />
          <PartnersSection partners={partners} loaded={loaded} onCreate={handleCreatePartner} onToggle={handleTogglePartner} />
        </>
      )}
      {tab === "orgs" && <OrgsSubTab orgs={orgs} loaded={loaded} onVerificationChange={handleOrgVerification} />}
    </div>
  );
}
