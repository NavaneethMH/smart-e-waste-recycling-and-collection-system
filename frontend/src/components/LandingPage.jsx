import { lazy, Suspense, useEffect, useRef, useState } from "react";
import AuthModal from "./AuthModal";
import CircuitBackdrop from "./CircuitBackdrop";
import { scrollBehavior, usePrefersReducedMotion, useScrollFrame } from "./motion";
import { CATEGORIES, MATERIALS, TYPICAL_COMPONENTS, TYPICAL_COMPOSITION } from "../lib/impact";

// The six stages an item really goes through in this system, in order
const STEPS = [
  {
    title: "Add your item",
    body: "Say what it is and note any faults, then add up to four photos: front, back, side and a close-up of any damage. Only the front photo is required.",
  },
  {
    title: "AI identifies it",
    body: "An image model suggests the category and the visible condition, and shows how confident it is. Uncertain results are flagged for a person to review.",
  },
  {
    title: "See a first estimate",
    body: "You get a provisional reference value for the item. Use it to judge the offers that follow. It isn't a final price.",
  },
  {
    title: "Compare offers",
    body: "Verified recycling organisations price the item by their own rules. Their offers sit side by side and you choose one.",
  },
  {
    title: "Collection and inspection",
    body: "The organisation you chose sends one of its own collectors. They inspect the item in person, confirm its condition and settle the final offer.",
  },
  {
    title: "Recycling, on record",
    body: "The item is handed over to a recycling facility, and the facility confirms when it arrives. You can follow each step from your account.",
  },
];

const FIRST_FIELD = { login: "auth-f10", customer: "auth-f8", organization: "auth-f1" };

const DEVICES = [{ id: "phone", label: "Phone" }, { id: "laptop", label: "Laptop" }];

function LaptopStill() {
  const layers = [
    { y: 342, fill: "#566163", label: "base" },
    { y: 290, fill: "#4C5557", label: "battery" },
    { y: 238, fill: "#1D6B4C", label: "board" },
    { y: 186, fill: "#B9C0C1", label: "deck" },
  ];
  return (
    <svg className="device-still" viewBox="0 0 480 420" aria-hidden="true">
      {layers.map(({ y, fill, label }) => (
        <g key={label} transform={`translate(146 ${y}) skewX(-30)`}>
          <rect width="230" height="66" rx="6" fill={fill} stroke="#B9C0C1" strokeWidth="1.5" />
          {label === "battery" && <rect x="24" y="28" width="182" height="28" rx="3" fill="#B9C0C1" />}
          {label === "board" && (
            <>
              <path d="M12 14H70L80 24H216M12 50H90L100 40H216" stroke="#E0A27C" strokeWidth="2" fill="none" />
              <rect x="96" y="20" width="34" height="26" rx="2" fill="#1C2123" />
            </>
          )}
          {label === "deck" && (
            <>
              <rect x="16" y="8" width="198" height="30" rx="2" fill="#2B3032" />
              <rect x="86" y="44" width="58" height="16" rx="2" fill="#566163" />
            </>
          )}
        </g>
      ))}
      <rect x="146" y="22" width="230" height="146" rx="8" fill="#1A2124" stroke="#B9C0C1" strokeWidth="5" />
    </svg>
  );
}

// Same device, drawn flat: shown while the 3D scene loads, without WebGL, and for reduced motion
function DeviceStill({ device = "phone" }) {
  if (device === "laptop") return <LaptopStill />;
  const layers = [
    { x: 40, fill: "#B8734A", label: "cover" },
    { x: 112, fill: "#4C5557", label: "battery" },
    { x: 184, fill: "#1D6B4C", label: "board" },
    { x: 256, fill: "none", label: "frame" },
    { x: 328, fill: "#1A2124", label: "glass" },
  ];
  return (
    <svg className="device-still" viewBox="0 0 480 420" aria-hidden="true">
      {layers.map(({ x, fill, label }) => (
        <g key={label} transform={`translate(${x} ${130 - x * 0.18}) skewY(14)`}>
          <rect width="112" height="236" rx="16" fill={fill} stroke="#B9C0C1" strokeWidth={label === "frame" ? 7 : 1.5} />
          {label === "cover" && <><circle cx="84" cy="30" r="11" fill="#2B3032" /><circle cx="84" cy="62" r="11" fill="#2B3032" /></>}
          {label === "battery" && <rect x="14" y="96" width="84" height="104" rx="5" fill="#B9C0C1" />}
          {label === "board" && (
            <>
              <g stroke="#E0A27C" strokeWidth="2" fill="none">
                <path d="M14 40H50L62 52H98M14 120H40L52 108H98M14 190H70L82 178H98M30 60V100M80 70V104" />
              </g>
              <rect x="20" y="62" width="34" height="32" rx="2" fill="#1C2123" />
              <rect x="62" y="130" width="34" height="38" rx="2" fill="#B9C0C1" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

// If the 3D code can't be downloaded, the drawing stays and the page carries on
const DeviceScene = lazy(() => import("./DeviceScene").catch(() => ({ default: DeviceStill })));

function supports3D() {
  if (navigator.connection?.saveData) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

// Holds the device still while a step is being read and moves it between steps
const settle = (t) => {
  const x = Math.min(1, Math.max(0, (t - 0.22) / 0.56));
  return x * x * (3 - 2 * x);
};

function Materials() {
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const mix = TYPICAL_COMPOSITION[category];
  const chosen = CATEGORIES.find((c) => c.id === category);
  const barRef = useRef(null);
  const [seen, setSeen] = useState(false);

  // The bar fills the first time it comes into view
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      watch.disconnect();
    }, { threshold: 0.4 });
    watch.observe(barRef.current);
    return () => watch.disconnect();
  }, []);

  return (
    <section className="landing-section materials" aria-labelledby="materials-title">
      <div className="landing-intro">
        <h2 id="materials-title">What&rsquo;s inside is worth recovering</h2>
        <p>Pick a type of device to see what it&rsquo;s usually made of and which parts can be taken out.</p>
      </div>

      <fieldset className="material-picks">
        <legend className="visually-hidden">Type of device</legend>
        {CATEGORIES.map((c) => (
          <label key={c.id} className="material-pick">
            <input type="radio" name="material-category" value={c.id} checked={c.id === category} onChange={() => setCategory(c.id)} />
            <span>{c.label}</span>
          </label>
        ))}
      </fieldset>

      <div ref={barRef} className={`material-bar ${seen ? "seen" : ""}`} aria-hidden="true">
        {MATERIALS.map((m) => (
          <span key={m} className={`material-fill material-${m.toLowerCase()}`} style={{ flexGrow: mix[m] }} />
        ))}
      </div>

      <div className="material-detail">
        <div>
          <h3>Share by weight</h3>
          <dl className="material-key" aria-live="polite">
            {MATERIALS.filter((m) => mix[m] > 0).map((m) => (
              <div key={m}>
                <dt><span className={`material-swatch material-${m.toLowerCase()}`} aria-hidden="true" />{m}</dt>
                <dd>{Math.round(mix[m] * 100)}%</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3>Recoverable parts</h3>
          <ul className="material-parts" key={category} aria-label={`Recoverable parts in ${chosen.label.toLowerCase()}`}>
            {TYPICAL_COMPONENTS[category].map((part) => <li key={part}>{part}</li>)}
          </ul>
        </div>
      </div>
      <p className="material-note">Typical figures for this type of device, rounded. They aren&rsquo;t measurements of your item.</p>
    </section>
  );
}

export default function LandingPage({ access, onOpenAccess, onLoginSuccess }) {
  const reduced = usePrefersReducedMotion();
  const [can3D, setCan3D] = useState(supports3D);
  const show3D = can3D && !reduced;

  const benchRef = useRef(null);
  const stageBoxRef = useRef(null);
  const markersRef = useRef([]);
  const stageRef = useRef(0);
  const [step, setStep] = useState(0);
  const [device, setDevice] = useState("phone");

  useScrollFrame(() => {
    const bench = benchRef.current;
    if (!bench) return;
    // On phones the device sits above the text, so read from the middle of what's left
    const box = stageBoxRef.current.getBoundingClientRect();
    const stacked = box.width > bench.clientWidth * 0.8;
    const top = stacked ? box.bottom : 0;
    const line = top + (window.innerHeight - top) / 2;
    const centres = markersRef.current.map((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    const lastIndex = centres.length - 1;
    let raw = 0;
    let eased = 0;
    if (line >= centres[lastIndex]) {
      raw = lastIndex;
      eased = lastIndex;
    } else if (line > centres[0]) {
      const i = centres.findIndex((c, n) => line >= c && line < centres[n + 1]);
      const t = (line - centres[i]) / (centres[i + 1] - centres[i]);
      raw = i + t;
      eased = i + settle(t);
    }
    stageRef.current = eased;
    bench.style.setProperty("--story", (raw / lastIndex).toFixed(4));
    bench.style.setProperty("--steps", Math.max(0, (raw - 1) / (lastIndex - 1)).toFixed(4));
    const next = Math.round(raw);
    setStep((current) => (current === next ? current : next));
  });

  // A request to sign in or register brings the form into view, ready to type in
  useEffect(() => {
    if (!access.n) return;
    document.getElementById("access")?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    document.getElementById(FIRST_FIELD[access.mode])?.focus({ preventScroll: true });
  }, [access]);

  const marker = (i) => (el) => { if (el) markersRef.current[i] = el; };

  return (
    <div className="landing">
      <section className="bench" ref={benchRef} aria-labelledby="landing-title">
        <CircuitBackdrop />
        <div className="bench-inner">
          <div className="bench-text">
            <header className="hero" ref={marker(0)}>
              <h1 id="landing-title">Get an offer for your old electronics, and see where they end up.</h1>
              <p>
                Photograph a phone, laptop, TV or small appliance. Verified recycling organisations make you an offer,
                one of them collects it, and you follow it to the recycling facility.
              </p>
              <div className="hero-actions">
                <button type="button" className="bench-btn bench-btn-solid" onClick={() => onOpenAccess("customer")}>Create an account</button>
                <button type="button" className="bench-btn" onClick={() => onOpenAccess("login")}>Sign in</button>
              </div>
            </header>

            <div className="story">
              <h2 className="visually-hidden">How it works</h2>
              <ol className="story-steps">
                {STEPS.map((s, i) => (
                  <li key={s.title} ref={marker(i + 1)} className={`story-step ${step > i ? "reached" : ""} ${step === i + 1 ? "current" : ""}`}>
                    <span className="story-node" aria-hidden="true">{i + 1}</span>
                    <h3>{s.title}</h3>
                    <p>{s.body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="bench-stage" ref={stageBoxRef}>
            {show3D ? (
              <Suspense fallback={<DeviceStill device={device} />}>
                <DeviceScene stageRef={stageRef} device={device} onFail={() => setCan3D(false)} />
              </Suspense>
            ) : (
              <DeviceStill device={device} />
            )}
            <fieldset className="device-pick">
              <legend className="visually-hidden">Device to take apart</legend>
              {DEVICES.map((d) => (
                <label key={d.id}>
                  <input type="radio" name="bench-device" value={d.id} checked={device === d.id} onChange={() => setDevice(d.id)} />
                  <span>{d.label}</span>
                </label>
              ))}
            </fieldset>
            {show3D && <p className={`bench-hint ${step === 0 ? "" : "gone"}`} aria-hidden="true">Drag to turn the {device}</p>}
          </div>
        </div>
      </section>
      <div className="edge-connector" aria-hidden="true" />

      <Materials />

      <section id="access" className="landing-section access" aria-label="Sign in or create an account">
        <div className="access-intro">
          <div>
            <h2>Have something to recycle?</h2>
            <p>An account keeps your items, offers and pickups in one place.</p>
            <button type="button" className="secondary-btn" onClick={() => onOpenAccess("customer")}>Create an account</button>
          </div>
          <div>
            <h2>Run a recycling organisation?</h2>
            <p>Set your own pricing, make offers on submitted items and send your own collectors. A platform admin verifies each organisation first.</p>
            <button type="button" className="secondary-btn" onClick={() => onOpenAccess("organization")}>Register your organisation</button>
          </div>
        </div>
        <AuthModal key={`${access.mode}-${access.n}`} initialMode={access.mode} headingLevel="h2" onLoginSuccess={onLoginSuccess} />
      </section>
    </div>
  );
}
