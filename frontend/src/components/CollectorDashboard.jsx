import React, { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import {
  Truck, CheckCircle, MapPin, ClipboardCheck,
  AlertTriangle, RefreshCw, ArrowRight
} from "lucide-react";

export default function CollectorDashboard() {
  const [tasks, setTasks] = useState([]);
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Physical Inspection Modal State
  const [activeInspectionItem, setActiveInspectionItem] = useState(null);
  const [inspectionCondition, setInspectionCondition] = useState("good");
  const [finalOfferAmount, setFinalOfferAmount] = useState("");
  const [inspectionFindings, setInspectionFindings] = useState("");
  const [submittingInspection, setSubmittingInspection] = useState(false);

  // Handover Modal State
  const [activeHandoverItem, setActiveHandoverItem] = useState(null);
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [handoverNotes, setHandoverNotes] = useState("");
  const [submittingHandover, setSubmittingHandover] = useState(false);

  const loadCollectorData = async () => {
    setLoading(true);
    setError("");
    try {
      const [tasksData, partnersData] = await Promise.all([
        apiRequest("/collector/assigned-tasks"),
        apiRequest("/collector/partners")
      ]);
      setTasks(tasksData);
      setPartners(partnersData);
    } catch (err) {
      setError(err.message || "Failed to load field tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCollectorData();
  }, []);

  const handleStatusUpdate = async (requestId, newStatus) => {
    try {
      await apiRequest("/collector/update-status", "POST", {
        request_id: requestId,
        status: newStatus
      });
      setTasks(tasks.map(t => t.request_id === requestId ? { ...t, status: newStatus } : t));
    } catch (err) {
      alert("Error updating status: " + err.message);
    }
  };

  const submitPhysicalInspection = async (e) => {
    e.preventDefault();
    if (!activeInspectionItem || !finalOfferAmount) return;
    setSubmittingInspection(true);

    try {
      const formData = new FormData();
      formData.append("inspected_condition", inspectionCondition);
      formData.append("final_amount", finalOfferAmount);
      formData.append("findings", inspectionFindings || "Physical verification complete.");

      const res = await fetch(`http://127.0.0.1:8000/api/v1/items/${activeInspectionItem.item_id}/inspect-and-finalize`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("ewaste_token")}`
        },
        body: formData
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Inspection submission failed");
      }

      alert("Physical inspection and final offer recorded!");
      setActiveInspectionItem(null);
      loadCollectorData();
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setSubmittingInspection(false);
    }
  };

  const submitHandover = async (e) => {
    e.preventDefault();
    if (!activeHandoverItem || !selectedPartnerId) return;
    setSubmittingHandover(true);

    try {
      await apiRequest("/collector/partner-handover", "POST", {
        item_id: activeHandoverItem.item_id,
        partner_id: selectedPartnerId,
        handover_notes: handoverNotes
      });

      alert("Item successfully handed over to partner facility!");
      setActiveHandoverItem(null);
      loadCollectorData();
    } catch (err) {
      alert("Error recording handover: " + err.message);
    } finally {
      setSubmittingHandover(false);
    }
  };

  if (loading) {
    return <div className="loading-state">Loading assigned field pickups & inspections...</div>;
  }

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div>
          <h2>Field Operations Desk (Collector)</h2>
          <p className="subtitle">
            Execute doorstep collections, perform physical verification, issue final pricing, and transfer to recycling partners.
          </p>
        </div>
        <button className="secondary-btn" onClick={loadCollectorData}>
          <RefreshCw size={16} /> Refresh Tasks
        </button>
      </div>

      {error && <div className="error-badge">{error}</div>}

      <div className="items-table-card">
        <table className="items-table">
          <thead>
            <tr>
              <th>Item Name</th>
              <th>Customer Contact</th>
              <th>Pickup Address</th>
              <th>Provisional Price</th>
              <th>Pickup Status</th>
              <th>Update Status</th>
              <th>Field Actions</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                  No collection requests currently assigned to your profile. Check back shortly.
                </td>
              </tr>
            ) : (
              tasks.map((task) => (
                <tr key={task.request_id}>
                  <td>
                    <strong>{task.item_name}</strong>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{task.item_category}</div>
                  </td>
                  <td>
                    <div>{task.customer_name}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{task.customer_phone}</div>
                  </td>
                  <td style={{ maxWidth: "200px" }}>{task.pickup_address}</td>
                  <td>
                    {task.final_offer_amount ? (
                      <span style={{ color: "#10b981", fontWeight: 600 }}>₹{task.final_offer_amount.toFixed(2)} (Final)</span>
                    ) : task.provisional_amount ? (
                      <span>₹{task.provisional_amount.toFixed(2)} (Prov)</span>
                    ) : (
                      "N/A"
                    )}
                  </td>
                  <td>
                    <span className={`status-badge status-${task.status}`}>{task.status}</span>
                  </td>
                  <td>
                    <select
                      className="role-select"
                      value={task.status}
                      onChange={(e) => handleStatusUpdate(task.request_id, e.target.value)}
                    >
                      <option value="assigned">Assigned</option>
                      <option value="in_transit">In Transit</option>
                      <option value="arrived">Arrived</option>
                      <option value="completed">Completed</option>
                    </select>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        className="secondary-btn"
                        style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}
                        onClick={() => {
                          setActiveInspectionItem(task);
                          setFinalOfferAmount(task.provisional_amount || "");
                        }}
                      >
                        <ClipboardCheck size={14} /> Inspect
                      </button>
                      <button
                        className="primary-btn"
                        style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}
                        onClick={() => setActiveHandoverItem(task)}
                      >
                        <ArrowRight size={14} /> Handover
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Physical Inspection Modal */}
      {activeInspectionItem && (
        <div className="auth-overlay">
          <div className="auth-card" style={{ maxWidth: "500px" }}>
            <h3>Physical Inspection: {activeInspectionItem.item_name}</h3>
            <p className="auth-subtitle">Verify device condition and set final purchase offer.</p>
            <form onSubmit={submitPhysicalInspection} className="auth-form">
              <div className="form-group">
                <label>Verified Physical Condition</label>
                <select
                  className="role-select full-width"
                  value={inspectionCondition}
                  onChange={(e) => setInspectionCondition(e.target.value)}
                >
                  <option value="good">Good (Fully Intact)</option>
                  <option value="mild">Mild (Minor cosmetic scratches)</option>
                  <option value="damaged">Damaged (Broken screen/chassis)</option>
                </select>
              </div>

              <div className="form-group">
                <label>Final Offer Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={finalOfferAmount}
                  onChange={(e) => setFinalOfferAmount(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Inspection Findings & Notes</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={inspectionFindings}
                  onChange={(e) => setInspectionFindings(e.target.value)}
                  placeholder="Battery condition, screen test, internal components check..."
                />
              </div>

              <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                <button type="submit" className="primary-btn full-width" disabled={submittingInspection}>
                  {submittingInspection ? "Recording..." : "Finalize & Record Offer"}
                </button>
                <button type="button" className="secondary-btn" onClick={() => setActiveInspectionItem(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Partner Handover Modal */}
      {activeHandoverItem && (
        <div className="auth-overlay">
          <div className="auth-card" style={{ maxWidth: "500px" }}>
            <h3>Transfer to Partner: {activeHandoverItem.item_name}</h3>
            <p className="auth-subtitle">Log physical handover to certified recycling/refurbishment partner.</p>
            <form onSubmit={submitHandover} className="auth-form">
              <div className="form-group">
                <label>Select Authorized Facility</label>
                <select
                  className="role-select full-width"
                  required
                  value={selectedPartnerId}
                  onChange={(e) => setSelectedPartnerId(e.target.value)}
                >
                  <option value="">Select Partner...</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.partner_name} ({p.partner_type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Handover Documentation Notes</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  placeholder="Batch number, consignment ID, seal status..."
                />
              </div>

              <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
                <button type="submit" className="primary-btn full-width" disabled={submittingHandover}>
                  {submittingHandover ? "Logging..." : "Confirm Facility Handover"}
                </button>
                <button type="button" className="secondary-btn" onClick={() => setActiveHandoverItem(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
