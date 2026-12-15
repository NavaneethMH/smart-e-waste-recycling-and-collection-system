import React, { useRef, useState } from "react";
import { Recycle, User } from "lucide-react";
import { apiRequest, setAuthToken } from "../services/api";
import { ErrorBanner, friendlyError } from "./ui";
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

// `initialMode` and `headingLevel` only change which form opens first and its heading tag
export default function AuthModal({ onLoginSuccess, initialMode = "login", headingLevel: Heading = "h1" }) {
  // "login" | "customer" | "organization"
  const [mode, setMode] = useState(initialMode);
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
    if (loading) return;
    setError("");
    if (needsCaptcha && !captchaToken) {
      setError("Complete the human verification check below, then sign in again.");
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
      const f = friendlyError(err);
      setError(f.message);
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
        <Heading>{heading.title}</Heading>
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
            <User size={18} aria-hidden="true" />
            Customer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isOrg}
            className={isOrg ? "active" : ""}
            onClick={() => switchMode("organization")}
          >
            <Recycle size={18} aria-hidden="true" />
            Organisation
          </button>
        </div>
      )}

      {error && <ErrorBanner message={error} />}

      <form onSubmit={handleSubmit} className="auth-form">
        {isOrg ? (
          <>
            <div className="auth-fieldset-title">Organisation</div>
            <div className="form-group">
              <label htmlFor="auth-f1">Organisation name</label>
              <input id="auth-f1" type="text" required minLength={2} placeholder="e.g. GreenCycle Recyclers"
                value={orgData.name} onChange={setOrg("name")} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="auth-f2">Registration number</label>
                <input id="auth-f2" type="text" required minLength={3} placeholder="e.g. KA-EW-2026-014"
                  value={orgData.registration_number} onChange={setOrg("registration_number")} />
              </div>
              <div className="form-group">
                <label htmlFor="auth-f3">Phone</label>
                <input id="auth-f3" type="tel" placeholder="+919876543210"
                  value={orgData.phone} onChange={setOrg("phone")} />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="auth-f4">Address</label>
              <input id="auth-f4" type="text" placeholder="Facility address"
                value={orgData.address} onChange={setOrg("address")} />
            </div>

            <div className="auth-fieldset-title">Your sign-in</div>
            <div className="form-group">
              <label htmlFor="auth-f5">Your full name</label>
              <input id="auth-f5" type="text" required minLength={2} autoComplete="name"
                value={orgData.admin_full_name} onChange={setOrg("admin_full_name")} />
            </div>
            <div className="form-group">
              <label htmlFor="auth-f6">Email (you sign in with this)</label>
              <input id="auth-f6" type="email" required autoComplete="email" placeholder="admin@organisation.com"
                value={orgData.contact_email} onChange={setOrg("contact_email")} />
            </div>
            <div className="form-group">
              <label htmlFor="auth-f7">Password, at least 8 characters</label>
              <input id="auth-f7" type="password" required minLength={8} 
                value={orgData.admin_password} onChange={setOrg("admin_password")} />
            </div>
          </>
        ) : (
          <>
            {isRegister && (
              <>
                <div className="form-group">
                  <label htmlFor="auth-f8">Full name</label>
                  <input id="auth-f8"
                    type="text"
                    required
                    placeholder="e.g. Asha Kumar"
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="auth-f9">Phone</label>
                  <input id="auth-f9"
                    type="tel"
                    placeholder="+919876543210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
              </>
            )}

            <div className="form-group">
              <label htmlFor="auth-f10">Email</label>
              <input id="auth-f10"
                type="email"
                required
                placeholder="you@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="auth-f11">{isRegister ? "Password, at least 8 characters" : "Password"}</label>
              <input id="auth-f11"
                type="password"
                required
                minLength={8}
                autoComplete={isRegister ? "new-password" : "current-password"}
                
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

        <button type="submit" className="primary-btn full-width" aria-busy={loading || undefined}>
          {loading
            ? (isOrg ? "Registering…" : isRegister ? "Creating account…" : "Signing in…")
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
              <button type="button" className="link-btn" onClick={() => switchMode("customer")}>
                Create an account
              </button>
            </span>
            <span>
              Run a recycling business?{" "}
              <button type="button" className="link-btn" onClick={() => switchMode("organization")}>
                Register your organisation
              </button>
            </span>
          </>
        ) : (
          <span>
            Already have an account?{" "}
            <button type="button" className="link-btn" onClick={() => switchMode("login")}>
              Sign in
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
