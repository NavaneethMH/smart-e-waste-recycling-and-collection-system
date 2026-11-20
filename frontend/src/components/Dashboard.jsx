import React, { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import { Package, Clock, CheckCircle, AlertTriangle, ArrowRight } from "lucide-react";

export default function Dashboard({ onNavigateSubmit }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadItems = async () => {
    try {
      setLoading(true);
      const data = await apiRequest("/items/");
      setItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <div>
          <h2>My E-Waste Submissions</h2>
          <p className="subtitle">Track submission status, provisional valuation, and collection requests.</p>
        </div>
        <button className="primary-btn" onClick={onNavigateSubmit}>
          + Submit New Item
        </button>
      </div>

      {loading && <div className="loading-state">Loading your submissions...</div>}
      {error && <div className="error-badge">{error}</div>}

      {!loading && items.length === 0 && (
        <div className="empty-state">
          <Package size={48} className="empty-icon" />
          <h3>No e-waste items submitted yet</h3>
          <p>Submit discarded electronics to receive provisional pricing and schedule collection.</p>
          <button className="secondary-btn" onClick={onNavigateSubmit}>
            Submit Discarded Device
          </button>
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="items-table-card">
          <table className="items-table">
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Category</th>
                <th>Brand / Model</th>
                <th>Quantity</th>
                <th>Status</th>
                <th>Submitted Date</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="item-name-cell">
                    <strong>{item.item_name}</strong>
                  </td>
                  <td>
                    <span className="category-pill">{item.item_category}</span>
                  </td>
                  <td>{item.brand ? `${item.brand} ${item.model || ""}` : "Unspecified"}</td>
                  <td>{item.quantity}</td>
                  <td>
                    <span className={`status-badge status-${item.status}`}>
                      {item.status}
                    </span>
                  </td>
                  <td>{new Date(item.submitted_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
