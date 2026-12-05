import assert from "node:assert";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Mock localStorage
const storage = new Map();
global.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
  clear: () => storage.clear(),
};

// Import api module
const apiModule = await import("../src/services/api.js");

test("Authentication token lifecycle", () => {
  storage.clear();
  assert.strictEqual(apiModule.getAuthToken(), null);
  apiModule.setAuthToken("jwt-token-xyz");
  assert.strictEqual(apiModule.getAuthToken(), "jwt-token-xyz");
  apiModule.removeAuthToken();
  assert.strictEqual(apiModule.getAuthToken(), null);
});

test("apiRequest attaches Bearer token to headers", async () => {
  storage.clear();
  apiModule.setAuthToken("mock-token-abc");

  let interceptedHeaders = null;
  global.fetch = async (url, options) => {
    interceptedHeaders = options.headers;
    return {
      ok: true,
      json: async () => ({ status: "ok" }),
    };
  };

  const res = await apiModule.apiRequest("/test-endpoint");
  assert.strictEqual(res.status, "ok");
  assert.strictEqual(interceptedHeaders["Authorization"], "Bearer mock-token-abc");
  assert.strictEqual(interceptedHeaders["Content-Type"], "application/json");
});

test("apiRequest correctly parses FastAPI error detail on non-ok status", async () => {
  storage.clear();

  global.fetch = async (url, options) => {
    return {
      ok: false,
      status: 403,
      json: async () => ({ detail: "Access denied: Collector role cannot view pricing lineage" }),
    };
  };

  await assert.rejects(
    async () => {
      await apiModule.apiRequest("/organizations/offers");
    },
    {
      name: "Error",
      message: "Access denied: Collector role cannot view pricing lineage",
    }
  );
});

test("apiFormRequest handles FormData payload without hardcoded Content-Type", async () => {
  storage.clear();
  apiModule.setAuthToken("token-form");

  let interceptedHeaders = null;
  let interceptedBody = null;
  global.fetch = async (url, options) => {
    interceptedHeaders = options.headers;
    interceptedBody = options.body;
    return {
      ok: true,
      json: async () => ({ success: true }),
    };
  };

  const dummyForm = { kind: "FormData" };
  const res = await apiModule.apiFormRequest("/items/123/inspect-and-finalize", dummyForm);
  assert.strictEqual(res.success, true);
  assert.strictEqual(interceptedHeaders["Authorization"], "Bearer token-form");
  assert.strictEqual(interceptedHeaders["Content-Type"], undefined); // Browser sets multipart boundary
  assert.strictEqual(interceptedBody, dummyForm);
});

test("Design Tokens & Contrast audit in index.css and App.css", () => {
  const indexCss = fs.readFileSync(path.join(__dirname, "../src/index.css"), "utf-8");
  const appCss = fs.readFileSync(path.join(__dirname, "../src/App.css"), "utf-8");

  // Check required color tokens
  assert.ok(indexCss.includes("--color-canvas:        #F2F3EF;"), "Canvas token #F2F3EF present");
  assert.ok(indexCss.includes("--color-surface-1:     #FFFFFF;"), "Surface-1 token #FFFFFF present");
  assert.ok(indexCss.includes("--color-surface-2:     #F7F8F5;"), "Surface-2 token #F7F8F5 present");
  assert.ok(indexCss.includes("--color-eco-accent:    #1D6B4C;"), "Eco-accent token #1D6B4C present");
  assert.ok(indexCss.includes("--color-text-primary:  #17201B;"), "Text primary #17201B present");

  // Verify responsive breakpoints
  assert.ok(appCss.includes("@media (max-width: 1200px)"), "Desktop/Laptop responsive breakpoint present");
  assert.ok(appCss.includes("@media (max-width: 768px)"), "Tablet responsive breakpoint present");
  assert.ok(appCss.includes("@media (max-width: 375px)"), "Mobile responsive breakpoint present");

  // Verify WCAG 2.2 AA focus visible
  assert.ok(indexCss.includes(":focus-visible"), "WCAG focus-visible styling defined");
});

test("Role navigation contract in Navbar.jsx", () => {
  const navbarSrc = fs.readFileSync(path.join(__dirname, "../src/components/Navbar.jsx"), "utf-8");

  // Customer links
  assert.ok(navbarSrc.includes("role === \"customer\""), "Customer navigation block exists");
  assert.ok(navbarSrc.includes("My Submissions"), "Customer My Submissions link exists");
  assert.ok(navbarSrc.includes("Submit E-Waste"), "Customer Submit E-Waste link exists");

  // Collector links
  assert.ok(navbarSrc.includes("role === \"collector\""), "Collector navigation block exists");
  assert.ok(navbarSrc.includes("Field Pickups"), "Collector Field Pickups link exists");

  // Org Admin links
  assert.ok(navbarSrc.includes("role === \"org_admin\""), "Org Admin navigation block exists");
  assert.ok(navbarSrc.includes("Pricing Rules"), "Org Admin Pricing Rules link exists");
  assert.ok(navbarSrc.includes("Issued Offers"), "Org Admin Issued Offers link exists");
  assert.ok(navbarSrc.includes("Dispatch"), "Org Admin Dispatch link exists");

  // Platform Admin links
  assert.ok(navbarSrc.includes("role === \"admin\""), "Admin navigation block exists");
  assert.ok(navbarSrc.includes("Organisations"), "Admin Organisations link exists");
});

test("Role routing contract in App.jsx", () => {
  const appSrc = fs.readFileSync(path.join(__dirname, "../src/App.jsx"), "utf-8");

  // Role default tabs
  assert.ok(appSrc.includes('if (role === "admin")     return "admin-overview";'), "Admin default tab defined");
  assert.ok(appSrc.includes('if (role === "collector") return "collector-tasks";'), "Collector default tab defined");
  assert.ok(appSrc.includes('if (role === "org_admin") return "org-overview";'), "Org Admin default tab defined");
  assert.ok(appSrc.includes('return "dashboard";'), "Customer default tab defined");

  // Role dashboards mounted
  assert.ok(appSrc.includes("<CustomerDashboard"), "CustomerDashboard mounted");
  assert.ok(appSrc.includes("<CollectorDashboard"), "CollectorDashboard mounted");
  assert.ok(appSrc.includes("<OrgAdminDashboard"), "OrgAdminDashboard mounted");
  assert.ok(appSrc.includes("<AdminDashboard"), "AdminDashboard mounted");
});

test("Customer Dashboard offer comparison and empty state contracts", () => {
  const customerSrc = fs.readFileSync(path.join(__dirname, "../src/components/CustomerDashboard.jsx"), "utf-8");

  // Must import selectOffer and fetchItemOffers
  assert.ok(customerSrc.includes("fetchItemOffers"), "fetchItemOffers imported");
  assert.ok(customerSrc.includes("selectOffer"), "selectOffer imported");

  // Must render provisional disclaimer
  assert.ok(customerSrc.includes("provisional commercial offer"), "Provisional disclaimer notice present");
  assert.ok(customerSrc.includes("Not a legally binding commitment"), "Non-binding notice present");

  // Empty state handling
  assert.ok(customerSrc.includes("No organisation offers generated yet"), "Offer empty state message present");
});

test("Collector Dashboard physical inspection and weight enforcement contracts", () => {
  const collectorSrc = fs.readFileSync(path.join(__dirname, "../src/components/CollectorDashboard.jsx"), "utf-8");

  // Must enforce weight when per_kg
  assert.ok(collectorSrc.includes("isPerKg"), "Rate unit check exists");
  assert.ok(
    collectorSrc.includes("Weight is required for per-kg pricing"),
    "Weight validation error message enforced"
  );

  // Must include partner handover
  assert.ok(collectorSrc.includes("submitHandover"), "submitHandover imported and bound");
  assert.ok(collectorSrc.includes("fetchCollectorPartners"), "fetchCollectorPartners imported and bound");
  assert.ok(collectorSrc.includes("Authorized Partner Facility"), "Authorized Partner Facility input present");
});

test("Org Admin Dashboard pricing rules and employee binding contracts", () => {
  const orgSrc = fs.readFileSync(path.join(__dirname, "../src/components/OrgAdminDashboard.jsx"), "utf-8");

  assert.ok(orgSrc.includes("createPricingRule"), "createPricingRule imported");
  assert.ok(orgSrc.includes("addEmployee"), "addEmployee imported");
  assert.ok(orgSrc.includes("assignCollector"), "assignCollector imported");
  assert.ok(orgSrc.includes("verification_status !== \"verified\""), "Verification requirement check enforced");
  assert.ok(orgSrc.includes("Margin Percentage (%)"), "Margin field supported with policy notice");
});

test("Admin Dashboard organization verification actions contract", () => {
  const adminSrc = fs.readFileSync(path.join(__dirname, "../src/components/AdminDashboard.jsx"), "utf-8");

  assert.ok(adminSrc.includes("updateOrgVerification"), "updateOrgVerification imported");
  assert.ok(adminSrc.includes("handleOrgVerification"), "handleOrgVerification handler defined");
  assert.ok(adminSrc.includes("Verify"), "Verify action button present");
  assert.ok(adminSrc.includes("Suspend"), "Suspend action button present");
  assert.ok(adminSrc.includes("Reactivate"), "Reactivate action button present");
});
