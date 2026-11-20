import React, { useState } from "react";
import { apiRequest, setAuthToken } from "../services/api";
import { ShieldCheck, LogIn, UserPlus } from "lucide-react";

export default function AuthModal({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: ""
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isRegister) {
        await apiRequest("/auth/register", "POST", formData);
      }
      const tokenRes = await apiRequest("/auth/login", "POST", {
        email: formData.email,
        password: formData.password
      });

      setAuthToken(tokenRes.access_token);
      onLoginSuccess(tokenRes.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">
      <div className="auth-header">
        <ShieldCheck className="auth-icon" size={36} />
        <h2>{isRegister ? "Create Customer Account" : "Sign In to Your Account"}</h2>
        <p className="auth-subtitle">
          {isRegister
            ? "Register to submit e-waste and receive transparent provisional valuations."
            : "Access your e-waste submissions, valuations, and scheduled pickups."}
        </p>
      </div>

      {error && <div className="error-badge">{error}</div>}

      <form onSubmit={handleSubmit} className="auth-form">
        {isRegister && (
          <>
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Navaneeth M H"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Phone Number</label>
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
          <label>Email Address</label>
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>Password (min 8 characters)</label>
          <input
            type="password"
            required
            minLength={8}
            placeholder="••••••••"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
          />
        </div>

        <button type="submit" className="primary-btn full-width" disabled={loading}>
          {loading ? "Processing..." : isRegister ? "Create Account" : "Sign In"}
        </button>
      </form>

      <div className="auth-switch">
        {isRegister ? (
          <p>
            Already have an account?{" "}
            <button type="button" onClick={() => setIsRegister(false)}>
              Sign In
            </button>
          </p>
        ) : (
          <p>
            Need an account?{" "}
            <button type="button" onClick={() => setIsRegister(true)}>
              Register as Customer
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
