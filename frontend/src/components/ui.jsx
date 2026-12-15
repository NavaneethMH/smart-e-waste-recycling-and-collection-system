import React, {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState
} from "react";
import { Check, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { CountUp, scrollBehavior } from "./motion";

/* ============================================================
   Shared UI primitives: one implementation of each pattern so
   every screen behaves the same way.
   ============================================================ */

/* ── Formatting ──────────────────────────────────────────────── */
export const fmtMoney = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtDate = (s) =>
  s ? new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
export const fmtDateTime = (s) =>
  s ? new Date(s).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
/** Review notes without the processing log the server puts in front of them. */
export const readableNote = (note) =>
  String(note || "").replace(/AI inference on \d+ images?\.\s*/i, "").replace(/Outcome: \w+\.\s*/i, "").trim();
export const humanize = (s) =>
  String(s || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/* ── Status badge ────────────────────────────────────────────── */
export function StatusBadge({ status, label }) {
  if (!status) return null;
  return <span className={`status-badge status-${status}`}>{label || humanize(status)}</span>;
}

/* ── Delayed flag: loaders never flash for fast responses ────── */
export function useDelayedFlag(active, delay = 100) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!active) { setShown(false); return undefined; }
    const t = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(t);
  }, [active, delay]);
  return shown;
}

/* ── Button with inline busy state (never disabled to block) ─── */
export function Button({ variant = "primary", busy = false, busyLabel, children, className = "", size, ...props }) {
  const showSpinner = useDelayedFlag(busy);
  const cls = { primary: "primary-btn", secondary: "secondary-btn", danger: "danger-btn", ghost: "ghost-btn" }[variant];
  return (
    <button
      type="button"
      {...props}
      className={`${cls} ${size === "sm" ? "btn-sm" : ""} ${className}`}
      aria-busy={busy || undefined}
      onClick={busy ? (e) => e.preventDefault() : props.onClick}
    >
      {showSpinner && <span className="btn-spinner" aria-hidden="true" />}
      {busy && busyLabel ? busyLabel : children}
    </button>
  );
}

/* ── Icon button with a real tooltip (hover + focus) ─────────── */
export function IconButton({ label, icon: Icon, onClick, className = "", wrapClassName = "", tooltipSide = "bottom", ...props }) {
  const tipId = useId();
  return (
    <span className={`tip-wrap tip-${tooltipSide} ${wrapClassName}`}>
      <button
        type="button"
        className={`icon-btn ${className}`}
        aria-label={label}
        aria-describedby={tipId}
        onClick={onClick}
        {...props}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
      <span role="tooltip" id={tipId} className="tooltip">{label}</span>
    </span>
  );
}

/* ── Dialog: focus trap, Escape, focus restore ───────────────── */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Dialog({ title, description, onClose, children, footer, size = "md", initialFocusRef, labelledBy }) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    const trigger = document.activeElement;
    const panel = panelRef.current;
    const first = initialFocusRef?.current || panel.querySelector("[data-autofocus]") || panel.querySelector(FOCUSABLE);
    (first || panel).focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      if (trigger && typeof trigger.focus === "function" && document.contains(trigger)) trigger.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onCloseRef.current?.();
      return;
    }
    if (e.key !== "Tab") return;
    const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!nodes.length) { e.preventDefault(); return; }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <div className="dialog-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div
        ref={panelRef}
        className={`dialog dialog-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy || titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <header className="dialog-header">
          <div>
            <h2 id={titleId} className="dialog-title">{title}</h2>
            {description && <p id={descId} className="dialog-desc">{description}</p>}
          </div>
          {onClose && <IconButton label="Close dialog" icon={X} onClick={onClose} tooltipSide="left" />}
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-footer">{footer}</footer>}
      </div>
    </div>
  );
}

/* ── Named destructive confirmation (Cancel focused) ─────────── */
export function ConfirmDialog({ title, body, confirmLabel, onConfirm, onCancel, busy = false, error }) {
  const cancelRef = useRef(null);
  return (
    <Dialog
      title={title}
      onClose={busy ? undefined : onCancel}
      size="sm"
      initialFocusRef={cancelRef}
      footer={
        <>
          <button ref={cancelRef} type="button" className="secondary-btn" onClick={onCancel}>Cancel</button>
          <Button variant="danger" busy={busy} onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      {body && <p className="dialog-text">{body}</p>}
      {error && <ErrorBanner message={error} />}
    </Dialog>
  );
}

/* ── One icon per message tone, so colour never carries it alone ─ */
const TONE_ICONS = { success: CircleCheck, info: Info, warning: TriangleAlert, error: TriangleAlert };

export function ToneIcon({ tone }) {
  const Icon = TONE_ICONS[tone] || Info;
  return <Icon size={20} className="tone-icon" aria-hidden="true" />;
}

/* ── Errors: plain message, recovery step, copyable details ──── */
export function friendlyError(err, fallback = "Something went wrong.") {
  const raw = err?.message || String(err || "");
  if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) {
    return { message: "We couldn't reach the server. Check your connection, then try again.", details: raw, network: true };
  }
  return { message: raw || fallback, details: raw };
}

export function ErrorBanner({ message, details, onRetry, retryLabel = "Try again", onDismiss }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const payload = JSON.stringify({ message, details, at: new Date().toISOString(), page: window.location.href }, null, 2);
    try { await navigator.clipboard.writeText(payload); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setCopied(false); }
  };
  if (!message) return null;
  return (
    <div className="banner banner-error" role="alert">
      <ToneIcon tone="error" />
      <p className="banner-text">{message}</p>
      <div className="banner-actions">
        {onRetry && <button type="button" className="secondary-btn btn-sm" onClick={onRetry}>{retryLabel}</button>}
        {details && details !== message && (
          <button type="button" className="ghost-btn btn-sm" onClick={copy}>{copied ? "Copied" : "Copy error details"}</button>
        )}
        {onDismiss && <button type="button" className="ghost-btn btn-sm" onClick={onDismiss}>Dismiss</button>}
      </div>
    </div>
  );
}

/* ── Empty state: what belongs here, why, one action ─────────── */
export function EmptyState({ title, body, action, secondary, compact = false }) {
  return (
    <section className={`empty-state ${compact ? "compact" : ""}`} aria-label={title}>
      <h3 className="empty-title">{title}</h3>
      {body && <p className="empty-body">{body}</p>}
      {(action || secondary) && <div className="empty-actions">{action}{secondary}</div>}
    </section>
  );
}

/* ── Skeleton rows for a table that is still loading ─────────── */
export function SkeletonRows({ rows = 4, cols = 4 }) {
  return Array.from({ length: rows }).map((_, r) => (
    <tr key={r} aria-hidden="true">
      {Array.from({ length: cols }).map((__, c) => (
        <td key={c}><span className="skeleton" style={{ width: c === 0 ? "70%" : "50%" }} /></td>
      ))}
    </tr>
  ));
}

export function SkeletonBlock({ height = 96 }) {
  return <div className="skeleton skeleton-block" style={{ height }} aria-hidden="true" />;
}

/* ── Form field with blur-first validation ───────────────────── */
export function Field({ id, label, hint, error, required, children, optional }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-error` : undefined;
  const control = React.Children.only(children);
  return (
    <div className={`field ${error ? "has-error" : ""}`}>
      <label htmlFor={id} className="field-label">
        {label}{optional && <span className="field-optional"> (optional)</span>}
      </label>
      {React.cloneElement(control, {
        id,
        required,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": [errId || hintId, control.props["aria-describedby"]].filter(Boolean).join(" ") || undefined,
      })}
      {error
        ? <p id={errId} className="field-error">{error}</p>
        : hint ? <p id={hintId} className="field-hint">{hint}</p> : null}
    </div>
  );
}

/**
 * Validation state for a set of fields: errors appear on first blur,
 * clear as soon as the user focuses or types, and every field is
 * checked when the form is submitted.
 */
export function useFieldValidation(values, rules) {
  const [errors, setErrors] = useState({});
  const rulesRef = useRef(rules);
  rulesRef.current = rules;

  const check = useCallback((name, v = values) => {
    const rule = rulesRef.current[name];
    return rule ? rule(v[name], v) || "" : "";
  }, [values]);

  const bind = (name) => ({
    onBlur: () => setErrors((e) => ({ ...e, [name]: check(name) })),
    onFocus: () => setErrors((e) => (e[name] ? { ...e, [name]: "" } : e)),
  });

  const validateAll = () => {
    const next = {};
    Object.keys(rulesRef.current).forEach((k) => { next[k] = check(k); });
    setErrors(next);
    const firstBad = Object.keys(next).find((k) => next[k]);
    return { ok: !firstBad, firstBad };
  };

  const clear = (name) => setErrors((e) => (e[name] ? { ...e, [name]: "" } : e));
  return { errors, bind, validateAll, clear, setErrors };
}

export function focusField(id) {
  const el = document.getElementById(id);
  if (el) { el.scrollIntoView({ block: "center", behavior: scrollBehavior() }); el.focus({ preventScroll: true }); }
}

/* ── Toasts: short confirmation of what just happened ────────── */
const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, tone = "success") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <ToneIcon tone={t.tone} />
            <span className="toast-text">{t.message}</span>
            <button type="button" className="toast-close" aria-label="Dismiss notification"
              onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ── Page header: title, one-line purpose, actions ───────────── */
export function PageHeader({ title, description, actions }) {
  return (
    <header className="page-header">
      <div className="page-heading">
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-desc">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

/* ── KPI strip: a ruled row of figures. Numbers count up; pass
   `format` for money or weight. Text values show as they are. ── */
export function KpiStrip({ items, loading = false, label = "Summary" }) {
  return (
    <dl className="kpi-strip" aria-label={label}>
      {items.map((k) => (
        <div key={k.label} className="kpi">
          <dt className="kpi-label">{k.label}</dt>
          <dd className="kpi-value">
            {loading ? <span className="skeleton skeleton-figure" />
              : typeof k.value === "number" ? <CountUp value={k.value} format={k.format} />
              : k.value}
          </dd>
          {k.note && <dd className="kpi-note">{k.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/* ── Search + filter + sort toolbar for list pages ───────────── */
export function ListToolbar({ search, onSearch, searchLabel = "Search", placeholder, filters = [], sort, children }) {
  const searchId = useId();
  return (
    <div className="list-toolbar" role="search">
      <div className="toolbar-field toolbar-search">
        <label htmlFor={searchId} className="toolbar-label">{searchLabel}</label>
        <input id={searchId} type="search" className="form-input" value={search}
          placeholder={placeholder} onChange={(e) => onSearch(e.target.value)} />
      </div>
      {filters.map((f) => (
        <div key={f.id} className="toolbar-field">
          <label htmlFor={f.id} className="toolbar-label">{f.label}</label>
          <select id={f.id} className="form-select" value={f.value} onChange={(e) => f.onChange(e.target.value)}>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      ))}
      {sort && (
        <div className="toolbar-field">
          <label htmlFor={sort.id} className="toolbar-label">Sort by</label>
          <select id={sort.id} className="form-select" value={sort.value} onChange={(e) => sort.onChange(e.target.value)}>
            {sort.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      )}
      {children}
    </div>
  );
}

/* ── Table frame (L1 surface + hairlines). "table-cards" stacks each
   row into a card on phones, using the data-label on every cell. ── */
export function TableFrame({ label, children, footer, className = "" }) {
  return (
    <div className={`table-frame ${className}`}>
      <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
        <table className="data-table">{children}</table>
      </div>
      {footer && <div className="table-footer">{footer}</div>}
    </div>
  );
}

/* ── Bar chart: one measure, compared by length. `detail` shows when
   a row is pointed at; `onSelect` turns each row into a button. ── */
export function BarChart({ items, format = String, labelledBy, wide = false, onSelect }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  return (
    <ul className={`bar-chart ${wide ? "bar-chart-wide" : ""}`} aria-labelledby={labelledBy}>
      {items.map((item, i) => {
        const row = (
          <>
            <span className="bar-label">{item.label}</span>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ width: `${max > 0 ? (item.value / max) * 100 : 0}%`, "--i": Math.min(i, 6) }} />
            </span>
            <span className="bar-value">{format(item.value)}</span>
            {item.detail && <span className="bar-detail">{item.detail}</span>}
          </>
        );
        return (
          <li key={item.key}>
            {onSelect
              ? <button type="button" className="bar-row bar-row-btn" onClick={() => onSelect(item.key)}>{row}</button>
              : <div className="bar-row">{row}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/* ── Step tracker: steps are { label, state }, where state is
   "done", "current", "halted" or "" for not reached yet ───────── */
const STEP_WORDS = { done: " (done)", current: " (next)", halted: " (stopped)" };

export function StepTrack({ label, steps }) {
  return (
    <ol className="progress-tracker" aria-label={label}>
      {steps.map(({ label: name, state }, i) => (
        <li key={name} className={`progress-step ${state}`} style={{ "--i": i }} aria-current={state === "current" ? "step" : undefined}>
          <span className="progress-dot" aria-hidden="true">
            {state === "done" ? <Check size={14} strokeWidth={2.5} />
              : state === "halted" ? <X size={14} strokeWidth={2.5} />
              : state === "current" ? null : i + 1}
          </span>
          <span className="progress-label">
            {name}
            <span className="visually-hidden">{STEP_WORDS[state] || ""}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ── Simple sorted/filtered list helper ──────────────────────── */
export function matchesSearch(query, ...fields) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => String(f ?? "").toLowerCase().includes(q));
}
