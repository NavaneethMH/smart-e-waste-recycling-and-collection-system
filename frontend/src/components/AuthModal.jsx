import React, { useRef, useState } from "react";
import { apiRequest, setAuthToken } from "../services/api";
import { ShieldCheck, Building2 } from "lucide-react";
import TurnstileWidget, { TURNSTILE_SITEKEY } from "./TurnstileWidget";

// Turnstile action per form; the backend checks the token was issued for that action
const TURNSTILE_ACTION = { login: "login", customer: "signup", organization: "org_signup" };

const EMPTY_CUSTOMER = { full_name: "", email: "", phone: "", password: "" };
const EMPTY_ORG = {
  name: "",
  registration_number: "",
  contact_email: "",
  phone: "",
  address: "",
  admin_full_name: "",
  admin_password: ""
};

const HEADINGS = {
  login: {
    title: "Sign in",
    subtitle: "See your items, their valuations and your pickups."
  },
  customer: {
    title: "Create an account",
    subtitle: "Hand in old electronics and get a price estimate for each one."
  },
  organization: {
    title: "Register a recycling organisation",
    subtitle: "Make offers on items people hand in and send your own collectors. A platform admin checks new organisations before they can publish prices."
  }
};

export default function AuthModal({ onLoginSuccess }) {
  // "login" | "customer" | "organization"
  const [mode, setMode] = useState("login");
  const [formData, setFormData] = useState(EMPTY_CUSTOMER);
  const [orgData, setOrgData] = useState(EMPTY_ORG);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const turnstileRef = useRef(null);
  const needsCaptcha = Boolean(TURNSTILE_SITEKEY);

  const isRegister = mode === "customer";
  const isOrg = mode === "organization";

  const switchMode = (next) => {
    setError("");
    setCaptchaToken("");
    setMode(next);
  };

  const finish = (accessToken, user) => {
    setAuthToken(accessToken);
    onLoginSuccess(user);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (needsCaptcha && !captchaToken) {
      setError("Please complete the human verification check.");
      return;
    }
    setLoading(true);
    const headers = needsCaptcha ? { "X-Turnstile-Token": captchaToken } : {};

    try {
      // Sign-up responses include a session token, so one check covers sign-up and sign-in
      if (isOrg) {
        const res = await apiRequest("/organizations/register", "POST", {
          ...orgData,
          phone: orgData.phone || null,
          address: orgData.address || null
        }, headers);
        finish(res.access_token, res.user);
        return;
      }
      if (isRegister) {
        const { access_token, token_type, ...user } = await apiRequest("/auth/register", "POST", formData, headers);
        finish(access_token, user);
        return;
      }
      const res = await apiRequest("/auth/login", "POST", {
        email: formData.email,
        password: formData.password
      }, headers);
      finish(res.access_token, res.user);
    } catch (err) {
      setError(err.message);
      // Turnstile tokens are single-use: get a fresh one before any retry
      turnstileRef.current?.reset();
    } finally {
      setLoading(false);
    }
  };

  const setOrg = (field) => (e) => setOrgData({ ...orgData, [field]: e.target.value });
  const heading = HEADINGS[mode];

  return (
    <div className="auth-card">
      <div className="auth-header">
        {isOrg ? <Building2 className="auth-icon" size={36} /> : <ShieldCheck className="auth-icon" size={36} />}
        <h2>{heading.title}</h2>
        <p className="auth-subtitle">{heading.subtitle}</p>
      </div>

      {mode !== "login" && (
        <div className="auth-mode-tabs" role="tablist" aria-label="Account type">
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            className={isRegister ? "active" : ""}
            onClick={() => switchMode("customer")}
          >
            Customer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isOrg}
            className={isOrg ? "active" : ""}
            onClick={() => switchMode("organization")}
          >
            Organisation
          </button>
        </div>
      )}

      {error && <div className="error-badge">{error}</div>}

      <form onSubmit={handleSubmit} className="auth-form">
        {isOrg ? (
          <>
            <div className="auth-fieldset-title">Organisation</div>
            <div className="form-group">
              <label>Organisation name</label>
              <input type="text" required minLength={2} placeholder="e.g. GreenCycle Recyclers"
                value={orgData.name} onChange={setOrg("name")} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Registration number</label>
                <input type="text" required minLength={3} placeholder="e.g. KA-EW-2026-014"
                  value={orgData.registration_number} onChange={setOrg("registration_number")} />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" placeholder="+919876543210"
                  value={orgData.phone} onChange={setOrg("phone")} />
              </div>
            </div>
            <div className="form-group">
              <label>Address</label>
              <input type="text" placeholder="Facility address"
                value={orgData.address} onChange={setOrg("address")} />
            </div>

            <div className="auth-fieldset-title">Your sign-in</div>
            <div className="form-group">
              <label>Your full name</label>
              <input type="text" required minLength={2} placeholder="Your name"
                value={orgData.admin_full_name} onChange={setOrg("admin_full_name")} />
            </div>
            <div className="form-group">
              <label>Email (you sign in with this)</label>
              <input type="email" required placeholder="admin@organisation.com"
                value={orgData.contact_email} onChange={setOrg("contact_email")} />
            </div>
            <div className="form-group">
              <label>Password, at least 8 characters</label>
              <input type="password" required minLength={8} placeholder="••••••••"
                value={orgData.admin_password} onChange={setOrg("admin_password")} />
            </div>
          </>
        ) : (
          <>
            {isRegister && (
              <>
                <div className="form-group">
                  <label>Full name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Asha Kumar"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="tel"
                    placeholder="+919876543210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
              </>
            )}

            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>{isRegister ? "Password, at least 8 characters" : "Password"}</label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>
          </>
        )}

        {needsCaptcha && (
          <TurnstileWidget
            key={mode}
            ref={turnstileRef}
            action={TURNSTILE_ACTION[mode]}
            onToken={setCaptchaToken}
            onError={setError}
          />
        )}

        <button type="submit" className="primary-btn full-width" disabled={loading || (needsCaptcha && !captchaToken)}>
          {loading
            ? "Please wait…"
            : isOrg
              ? "Register organisation"
              : isRegister
                ? "Create account"
                : "Sign in"}
        </button>
      </form>

      <div className="auth-switch">
        {mode === "login" ? (
          <>
            <span>
              New here?{" "}
              <button type="button" onClick={() => switchMode("customer")}>
                Create an account
              </button>
            </span>
            <span>
              Run a recycling business?{" "}
              <button type="button" onClick={() => switchMode("organization")}>
                Register your organisation
              </button>
            </span>
          </>
        ) : (
          <span>
            Already have an account?{" "}
            <button type="button" onClick={() => switchMode("login")}>
              Sign in
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
