const API_BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_API_BASE) || "http://127.0.0.1:8000/api/v1";

export function getAuthToken() {
  return localStorage.getItem("ewaste_token");
}

export function setAuthToken(token) {
  localStorage.setItem("ewaste_token", token);
}

export function removeAuthToken() {
  localStorage.removeItem("ewaste_token");
}

// FastAPI validation errors (422) return detail as a list of {loc, msg}
function formatErrorDetail(detail) {
  if (!detail) return "";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc.filter((l) => l !== "body").join(".") : "";
        return field ? `${field}: ${d.msg}` : d.msg;
      })
      .join("; ");
  }
  return JSON.stringify(detail);
}

export async function apiRequest(endpoint, method = "GET", data = null, extraHeaders = {}) {
  const token = getAuthToken();
  const headers = { "Content-Type": "application/json", ...extraHeaders };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const options = { method, headers };
  if (data && method !== "GET") options.body = JSON.stringify(data);

  const res = await fetch(`${API_BASE}${endpoint}`, options);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(formatErrorDetail(errorData.detail) || `Request failed with status ${res.status}`);
  }
  return res.json();
}

export async function apiFormRequest(endpoint, formData) {
  const token = getAuthToken();
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: "POST",
    headers,
    body: formData
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(formatErrorDetail(errorData.detail) || `Request failed with status ${res.status}`);
  }
  return res.json();
}

// ── Customer ──────────────────────────────────────────────────────────────────
export const fetchMyItems = () => apiRequest("/items/");
export const fetchItemDetails = (itemId) => apiRequest(`/items/${itemId}`);
export const fetchItemOffers = (itemId) => apiRequest(`/items/${itemId}/offers`);
export const selectOffer = (itemId, offerId) =>
  apiRequest(`/items/${itemId}/select-offer`, "POST", { offer_id: offerId });
export const scheduleCollection = (itemId, formData) =>
  apiFormRequest(`/items/${itemId}/schedule-collection`, formData);
export const customerDecision = (itemId, approved) => {
  const fd = new FormData();
  fd.append("approved", approved);
  return apiFormRequest(`/items/${itemId}/customer-decision`, fd);
};

// ── Organization Admin ────────────────────────────────────────────────────────
export const fetchOrgProfile = () => apiRequest("/organizations/me");
export const fetchOrgPricingRules = () => apiRequest("/organizations/pricing-rules");
export const createPricingRule = (payload) =>
  apiRequest("/organizations/pricing-rules", "POST", payload);
export const fetchOrgEmployees = () => apiRequest("/organizations/employees");
export const addEmployee = (payload) =>
  apiRequest("/organizations/employees", "POST", payload);
export const fetchOrgOffers = () => apiRequest("/organizations/offers");
export const assignCollector = (collectionRequestId, collectorUserId) =>
  apiRequest("/organizations/assign-collector", "POST", {
    collection_request_id: collectionRequestId,
    collector_user_id: collectorUserId
  });

export const fetchOrgPayouts = () => apiRequest("/organizations/payouts");
export const markPaymentPaid = (purchaseId, paymentMethod, transactionReference) =>
  apiRequest(`/organizations/purchases/${purchaseId}/mark-paid`, "POST", {
    payment_method: paymentMethod,
    transaction_reference: transactionReference || null
  });
export const markIncentivePaid = (incentiveId) =>
  apiRequest(`/organizations/incentives/${incentiveId}/mark-paid`, "POST");

// ── Collector ─────────────────────────────────────────────────────────────────
export const fetchCollectorTasks = () => apiRequest("/collector/assigned-tasks");
export const fetchCollectorPartners = () => apiRequest("/collector/partners");
export const updateTaskStatus = (requestId, newStatus) =>
  apiRequest("/collector/update-status", "POST", { request_id: requestId, status: newStatus });
export const submitInspection = (itemId, formData) =>
  apiFormRequest(`/items/${itemId}/inspect-and-finalize`, formData);
export const submitHandover = (payload) =>
  apiRequest("/collector/partner-handover", "POST", payload);

// ── Platform Admin ────────────────────────────────────────────────────────────
export const fetchAdminStats = () => apiRequest("/admin/stats");
export const fetchAllOrganizations = () => apiRequest("/organizations/");
export const updateOrgVerification = (orgId, status) =>
  apiRequest(`/organizations/${orgId}/verification`, "PATCH", { verification_status: status });
// Legacy admin endpoints preserved
export const fetchAdminUsers = () => apiRequest("/admin/users");
export const fetchAdminItems = () => apiRequest("/items/");
export const fetchAdminCollectors = () => apiRequest("/admin/collectors");
export const fetchAdminCollectionRequests = () => apiRequest("/admin/collection-requests");
export const fetchAdminHandovers = () => apiRequest("/admin/handovers");
export const markHandoverReceived = (handoverId) =>
  apiRequest(`/admin/handovers/${handoverId}/received`, "POST");
export const fetchAdminPartners = () => apiRequest("/admin/partners");
export const createAdminPartner = (payload) => apiRequest("/admin/partners", "POST", payload);
export const setAdminPartnerActive = (partnerId, isActive) =>
  apiRequest(`/admin/partners/${partnerId}?is_active=${isActive}`, "PATCH");
export const updateUserRole = (userId, role) =>
  apiRequest(`/admin/users/${userId}/role`, "PATCH", { role });
