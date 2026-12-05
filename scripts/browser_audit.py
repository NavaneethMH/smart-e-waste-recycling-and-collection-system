"""
Browser Audit & Accessibility Verification Suite
Uses native Chrome DevTools Protocol (CDP) via websockets to drive headless Chrome,
render all 4 role portals across Desktop (1280x800), Tablet (768x1024), and Mobile (375x812),
capture real PNG screenshots, and inspect accessibility, focus, and DOM layouts.
"""

import asyncio
import json
import os
import subprocess
import time
import urllib.request
import websockets
import base64

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
VIEWPORTS = [
    ("desktop", 1280, 800, False),
    ("tablet", 768, 1024, True),
    ("mobile", 375, 812, True),
]

ROLES = ["customer", "org_admin", "collector", "admin"]

OUT_DIR = os.path.abspath("browser_audit_evidence")
os.makedirs(OUT_DIR, exist_ok=True)

class CDPClient:
    def __init__(self, ws_url):
        self.ws_url = ws_url
        self.ws = None
        self._id = 0

    async def connect(self):
        self.ws = await websockets.connect(self.ws_url, max_size=25 * 1024 * 1024)

    async def send(self, method, params=None):
        self._id += 1
        msg_id = self._id
        payload = {"id": msg_id, "method": method, "params": params or {}}
        await self.ws.send(json.dumps(payload))
        while True:
            resp_raw = await self.ws.recv()
            resp = json.loads(resp_raw)
            if resp.get("id") == msg_id:
                if "error" in resp:
                    raise RuntimeError(f"CDP Error in {method}: {resp['error']}")
                return resp.get("result", {})

    async def close(self):
        if self.ws:
            await self.ws.close()

async def run_audit():
    print("[1/5] Launching Chrome Headless on CDP port 9222...")
    chrome_proc = subprocess.Popen([
        CHROME_PATH,
        "--headless=new",
        "--remote-debugging-port=9222",
        "--disable-gpu",
        "--no-sandbox",
        "--hide-scrollbars",
        "about:blank"
    ])
    
    await asyncio.sleep(2.5)

    try:
        # Get target websocket URL
        with urllib.request.urlopen("http://127.0.0.1:9222/json") as res:
            targets = json.loads(res.read().decode())
        page_target = next(t for t in targets if t.get("type") == "page")
        ws_url = page_target["webSocketDebuggerUrl"]
        print(f"[2/5] Connected to CDP Target: {ws_url}")

        client = CDPClient(ws_url)
        await client.connect()

        await client.send("Page.enable")
        await client.send("DOM.enable")
        await client.send("Runtime.enable")

        results = {}

        # Loop over viewports and roles
        for role in ROLES:
            for vp_name, width, height, is_mobile in VIEWPORTS:
                tag = f"{role}_{vp_name}"
                print(f"[*] Auditing {tag} ({width}x{height})...")

                # Set Device Metrics
                await client.send("Emulation.setDeviceMetricsOverride", {
                    "width": width,
                    "height": height,
                    "deviceScaleFactor": 1,
                    "mobile": is_mobile
                })
                await client.send("Emulation.setVisibleSize", {"width": width, "height": height})

                # Navigate to local preview
                await client.send("Page.navigate", {"url": "http://127.0.0.1:4173"})
                await asyncio.sleep(1.2)

                # Inject mock authenticated user session for role
                eval_script = f"""
                (() => {{
                    const userMap = {{
                        customer: {{ id: "cust-1", full_name: "Anita Desai", email: "anita@example.com", role: "customer" }},
                        org_admin: {{ id: "orgadm-1", full_name: "Rajesh Sharma", email: "admin@greentech.org", role: "org_admin" }},
                        collector: {{ id: "coll-1", full_name: "Vikram Singh", email: "vikram@greentech.org", role: "collector" }},
                        admin: {{ id: "adm-1", full_name: "Platform Admin", email: "superadmin@platform.com", role: "admin" }}
                    }};
                    localStorage.setItem("ewaste_token", "mock-audit-token-" + "{role}");
                    // Patch fetch to return mock role responses for clean view rendering
                    window.__mockRole = "{role}";
                    window.location.reload();
                }})()
                """
                # We can inject localStorage then reload
                await client.send("Runtime.evaluate", {
                    "expression": f'localStorage.setItem("ewaste_token", "token-{role}");'
                })

                # Inject mock API fetch interceptor before reload so the UI hydrates as the given role
                setup_script = f"""
                (() => {{
                    const role = "{role}";
                    window.fetch = async (url, opts) => {{
                        const u = String(url);
                        if (u.includes("/auth/me")) {{
                            return {{
                                ok: true,
                                json: async () => ({{
                                    id: "user-" + role,
                                    full_name: role.toUpperCase() + " User",
                                    email: role + "@smart-ewaste.org",
                                    role: role,
                                    is_active: true
                                }})
                            }};
                        }}
                        if (u.includes("/items/")) {{
                            return {{
                                ok: true,
                                json: async () => ([
                                    {{
                                        id: "item-101",
                                        item_name: "Dell Latitude 5490",
                                        item_category: "Laptop",
                                        status: "assessed",
                                        quantity: 1,
                                        submitted_at: "2026-11-20T10:00:00Z"
                                    }}
                                ])
                            }};
                        }}
                        if (u.includes("/organizations/me")) {{
                            return {{
                                ok: true,
                                json: async () => ({{
                                    id: "org-1",
                                    name: "EcoRecycle Systems Ltd",
                                    registration_number: "REG-ECO-2026",
                                    contact_email: "contact@ecorecycle.org",
                                    verification_status: "verified",
                                    created_at: "2026-11-01T00:00:00Z"
                                }})
                            }};
                        }}
                        if (u.includes("/organizations/pricing-rules")) {{
                            return {{
                                ok: true,
                                json: async () => ([
                                    {{
                                        id: "rule-1",
                                        item_category: "Laptop",
                                        condition: "good",
                                        base_rate: 14500.0,
                                        rate_unit: "per_unit",
                                        margin_percentage: 5.0,
                                        version_number: 1,
                                        is_active: true,
                                        created_at: "2026-11-10T00:00:00Z"
                                    }}
                                ])
                            }};
                        }}
                        if (u.includes("/organizations/offers")) {{
                            return {{
                                ok: true,
                                json: async () => ([
                                    {{
                                        id: "off-1",
                                        item_name: "Dell Latitude 5490",
                                        item_category: "Laptop",
                                        provisional_amount: 15225.0,
                                        rate_unit: "per_unit",
                                        offer_status: "issued",
                                        created_at: "2026-11-20T11:00:00Z"
                                    }}
                                ])
                            }};
                        }}
                        if (u.includes("/organizations/employees")) {{
                            return {{
                                ok: true,
                                json: async () => ([
                                    {{
                                        id: "emp-1",
                                        collector_user_id: "col-1",
                                        full_name: "Ramesh Collector",
                                        email: "ramesh@ecorecycle.org",
                                        created_at: "2026-11-05T00:00:00Z"
                                    }}
                                ])
                            }};
                        }}
                        if (u.includes("/collector/assigned-tasks")) {{
                            return {{
                                ok: true,
                                json: async () => ([
                                    {{
                                        request_id: "req-1",
                                        item_id: "item-101",
                                        item_name: "Dell Latitude 5490",
                                        item_category: "Laptop",
                                        customer_name: "Anita Desai",
                                        customer_phone: "+91 9876543210",
                                        pickup_address: "124 Indiranagar, 100ft Rd, Bengaluru",
                                        status: "assigned",
                                        provisional_amount: 15225.0,
                                        final_offer_amount: null,
                                        rate_unit: "per_unit",
                                        requested_at: "2026-11-20T12:00:00Z"
                                    }}
                                ])
                            }};
                        }}
                        if (u.includes("/admin/stats")) {{
                            return {{
                                ok: true,
                                json: async () => ({{
                                    users: {{ total: 142, customers: 110, collectors: 32 }},
                                    items: {{ total: 310, submitted: 40, assessed: 120, inspected: 90, completed: 60 }},
                                    financials: {{ total_provisional_value: 450200.0, total_final_value: 395000.0 }},
                                    handovers_count: 58
                                }})
                            }};
                        }}
                        if (u.includes("/organizations/")) {{
                            return {{
                                ok: true,
                                json: async () => ([
                                    {{
                                        id: "org-1",
                                        name: "EcoRecycle Systems Ltd",
                                        registration_number: "REG-ECO-2026",
                                        contact_email: "contact@ecorecycle.org",
                                        verification_status: "verified",
                                        created_at: "2026-11-01T00:00:00Z"
                                    }}
                                ])
                            }};
                        }}
                        return {{ ok: true, json: async () => ([]) }};
                    }};
                }})();
                """

                # Inject before script execution on reload
                await client.send("Page.addScriptToEvaluateOnNewDocument", {"source": setup_script})
                await client.send("Page.reload")
                await asyncio.sleep(1.5)

                # Capture Metrics and DOM checks
                dom_metrics = await client.send("Runtime.evaluate", {
                    "expression": """
                    (() => {
                        const root = document.getElementById('root');
                        const body = document.body;
                        const scrollW = document.documentElement.scrollWidth;
                        const clientW = document.documentElement.clientWidth;
                        const hasOverflow = scrollW > clientW;
                        const focusables = Array.from(document.querySelectorAll('button, a, input, select, textarea, [tabindex="0"]'));
                        const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map(h => ({
                            tag: h.tagName, text: h.innerText.trim()
                        }));
                        return {
                            scrollWidth: scrollW,
                            clientWidth: clientW,
                            hasHorizontalOverflow: hasOverflow,
                            focusableCount: focusables.length,
                            headingCount: headings.length,
                            headings: headings.slice(0, 5),
                            title: document.title
                        };
                    })()
                    """,
                    "returnByValue": True
                })

                # Capture Real Screenshot
                shot_data = await client.send("Page.captureScreenshot", {"format": "png"})
                img_bytes = base64.b64decode(shot_data["data"])
                shot_path = os.path.join(OUT_DIR, f"{tag}.png")
                with open(shot_path, "wb") as f:
                    f.write(img_bytes)

                results[tag] = {
                    "role": role,
                    "viewport": vp_name,
                    "dimensions": f"{width}x{height}",
                    "screenshot": shot_path,
                    "metrics": dom_metrics.get("value", {})
                }
                print(f"  -> Captured {shot_path} (Overflow: {dom_metrics.get('value', {}).get('hasHorizontalOverflow')})")

        # Accessibility Keyboard Audit on Desktop Customer view
        print("\n[3/5] Performing Keyboard Navigation & Focus Order Audit...")
        await client.send("Emulation.setDeviceMetricsOverride", {
            "width": 1280, "height": 800, "deviceScaleFactor": 1, "mobile": False
        })
        await client.send("Page.reload")
        await asyncio.sleep(1.5)

        tab_results = []
        for tab_idx in range(8):
            # Send Tab key
            await client.send("Input.dispatchKeyEvent", {
                "type": "rawKeyDown",
                "windowsVirtualKeyCode": 9,
                "nativeVirtualKeyCode": 9,
                "key": "Tab",
                "code": "Tab"
            })
            await client.send("Input.dispatchKeyEvent", {
                "type": "keyUp",
                "windowsVirtualKeyCode": 9,
                "nativeVirtualKeyCode": 9,
                "key": "Tab",
                "code": "Tab"
            })
            await asyncio.sleep(0.1)

            focused_info = await client.send("Runtime.evaluate", {
                "expression": """
                (() => {
                    const el = document.activeElement;
                    if (!el || el === document.body) return null;
                    const style = window.getComputedStyle(el);
                    const rect = el.getBoundingClientRect();
                    return {
                        tagName: el.tagName,
                        role: el.getAttribute('role') || el.tagName.toLowerCase(),
                        ariaLabel: el.getAttribute('aria-label') || el.innerText.trim(),
                        outlineStyle: style.outlineStyle,
                        outlineWidth: style.outlineWidth,
                        outlineColor: style.outlineColor,
                        x: Math.round(rect.x),
                        y: Math.round(rect.y),
                        width: Math.round(rect.width),
                        height: Math.round(rect.height)
                    };
                })()
                """,
                "returnByValue": True
            })
            if focused_info.get("value"):
                tab_results.append(focused_info["value"])

        # Write output summary json
        summary_path = os.path.join(OUT_DIR, "audit_summary.json")
        with open(summary_path, "w") as f:
            json.dump({
                "viewport_audits": results,
                "keyboard_navigation": tab_results
            }, f, indent=2)

        print(f"[4/5] Audit summary written to {summary_path}")
        await client.close()

    finally:
        print("[5/5] Terminating Headless Chrome...")
        chrome_proc.terminate()
        try:
            chrome_proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            chrome_proc.kill()

if __name__ == "__main__":
    asyncio.run(run_audit())
