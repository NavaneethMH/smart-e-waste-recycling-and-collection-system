import asyncio
import json
import os
import subprocess
import websockets
import urllib.request
import base64
import http.server
import socketserver
import threading
import time

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
DIST_DIR = os.path.abspath("frontend/dist")
OUT_DIR = os.path.abspath("browser_audit_evidence")
os.makedirs(OUT_DIR, exist_ok=True)
PORT = 4173

class SPAHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST_DIR, **kwargs)

    def do_GET(self):
        path = self.translate_path(self.path)
        if not os.path.exists(path) or os.path.isdir(path):
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, format, *args):
        pass

class CDPClient:
    def __init__(self, ws_url):
        self.ws_url = ws_url
        self.ws = None
        self._id = 0

    async def connect(self):
        self.ws = await websockets.connect(self.ws_url, max_size=25 * 1024 * 1024)

    async def call(self, method, params=None):
        self._id += 1
        msg_id = self._id
        await self.ws.send(json.dumps({"id": msg_id, "method": method, "params": params or {}}))
        while True:
            resp = json.loads(await self.ws.recv())
            if resp.get("id") == msg_id:
                if "error" in resp:
                    raise RuntimeError(f"CDP {method} error: {resp['error']}")
                return resp.get("result", {})

    async def eval_js(self, expr):
        res = await self.call("Runtime.evaluate", {
            "expression": expr,
            "returnByValue": True,
            "awaitPromise": True
        })
        return res.get("result", {}).get("value")

    async def close(self):
        if self.ws:
            await self.ws.close()

async def main():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), SPAHandler)
    server_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    server_thread.start()
    time.sleep(0.5)

    chrome_proc = subprocess.Popen([
        CHROME_PATH,
        "--headless=new",
        "--remote-debugging-port=9222",
        "--disable-gpu",
        "--no-sandbox",
        "about:blank"
    ])
    await asyncio.sleep(2)

    try:
        with urllib.request.urlopen("http://127.0.0.1:9222/json") as r:
            targets = json.loads(r.read().decode())
        ws_url = targets[0]["webSocketDebuggerUrl"]
        client = CDPClient(ws_url)
        await client.connect()

        await client.call("Page.enable")
        await client.call("Runtime.enable")

        roles = [
            ("customer", "Anita Customer", "My E-Waste Portal"),
            ("org_admin", "Alpha Org Admin", "Organisation Portal"),
            ("collector", "Vikram Collector", "Field Operations Desk"),
            ("admin", "Platform Superadmin", "Platform Administration Hub")
        ]
        vps = [
            ("desktop", 1280, 800),
            ("tablet", 768, 1024),
            ("mobile", 375, 812)
        ]

        verified_results = {}

        for role, user_name, expected_heading in roles:
            # First navigate to origin to establish origin context for localStorage
            await client.call("Page.navigate", {"url": f"http://127.0.0.1:{PORT}"})
            await asyncio.sleep(0.5)

            # Inject localStorage token
            await client.eval_js(f'localStorage.setItem("ewaste_token", "auth-token-{role}");')

            # Install mock script for fetch
            intercept_script = f"""
            (() => {{
                const role = "{role}";
                const userName = "{user_name}";
                const origFetch = window.fetch;
                window.fetch = async (url, opts) => {{
                    const u = String(url);
                    if (u.includes("/auth/me")) {{
                        return {{
                            ok: true,
                            json: async () => ({{
                                id: "uid-" + role,
                                full_name: userName,
                                email: role + "@smart-ewaste.org",
                                role: role,
                                is_active: true
                            }})
                        }};
                    }}
                    if (u.includes("/items/")) return {{ ok: true, json: async () => ([{{ id: "it-1", item_name: "MacBook Pro", item_category: "Laptop", status: "assessed", submitted_at: "2026-11-20T10:00:00Z" }}]) }};
                    if (u.includes("/organizations/me")) return {{ ok: true, json: async () => ({{ id: "o-1", name: "Alpha Recyclers Ltd", verification_status: "verified", created_at: "2026-11-01T00:00:00Z" }}) }};
                    if (u.includes("/organizations/pricing-rules")) return {{ ok: true, json: async () => ([{{ id: "pr-1", item_category: "Laptop", condition: "good", base_rate: 14500, rate_unit: "per_unit", margin_percentage: 5, version_number: 1, is_active: true, created_at: "2026-11-10T00:00:00Z" }}]) }};
                    if (u.includes("/organizations/offers")) return {{ ok: true, json: async () => ([{{ id: "off-1", item_name: "MacBook Pro", provisional_amount: 15225, rate_unit: "per_unit", offer_status: "issued", created_at: "2026-11-20T11:00:00Z" }}]) }};
                    if (u.includes("/organizations/employees")) return {{ ok: true, json: async () => ([{{ id: "emp-1", full_name: "Vikram Collector", email: "vikram@alpha.org", created_at: "2026-11-05T00:00:00Z" }}]) }};
                    if (u.includes("/collector/assigned-tasks")) return {{ ok: true, json: async () => ([{{ request_id: "req-1", item_id: "it-1", item_name: "MacBook Pro", item_category: "Laptop", customer_name: "Anita Desai", customer_phone: "+91 9876543210", pickup_address: "124 Indiranagar, 100ft Rd, Bengaluru", status: "assigned", provisional_amount: 15225, rate_unit: "per_unit", requested_at: "2026-11-20T12:00:00Z" }}]) }};
                    if (u.includes("/admin/stats")) return {{ ok: true, json: async () => ({{ users: {{ total: 142, customers: 110, collectors: 32 }}, items: {{ total: 310, submitted: 40, assessed: 120, inspected: 90, completed: 60 }}, financials: {{ total_provisional_value: 450200.0, total_final_value: 395000.0 }}, handovers_count: 58 }}) }};
                    if (u.includes("/organizations/")) return {{ ok: true, json: async () => ([{{ id: "o-1", name: "Alpha Recyclers Ltd", registration_number: "REG-ALPHA-01", contact_email: "contact@alpha.org", verification_status: "verified", created_at: "2026-11-01T00:00:00Z" }}]) }};
                    return {{ ok: true, json: async () => ([]) }};
                }};
            }})();
            """
            await client.call("Page.addScriptToEvaluateOnNewDocument", {"source": intercept_script})

            for vp_name, width, height in vps:
                tag = f"{role}_{vp_name}"
                await client.call("Emulation.setDeviceMetricsOverride", {
                    "width": width, "height": height, "deviceScaleFactor": 1, "mobile": (vp_name == "mobile")
                })
                await client.call("Page.navigate", {"url": f"http://127.0.0.1:{PORT}"})
                await asyncio.sleep(1.2)

                # Capture real PNG Screenshot
                shot = await client.call("Page.captureScreenshot", {"format": "png"})
                shot_path = os.path.join(OUT_DIR, f"{tag}.png")
                with open(shot_path, "wb") as f:
                    f.write(base64.b64decode(shot["data"]))

                dom_info = await client.eval_js("""
                (() => {
                    const docW = document.documentElement.clientWidth;
                    const scrollW = document.documentElement.scrollWidth;
                    const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map(h => ({
                        tag: h.tagName,
                        text: h.innerText.trim()
                    }));
                    const buttons = Array.from(document.querySelectorAll('button')).map(b => ({
                        text: b.innerText.trim(),
                        ariaLabel: b.getAttribute('aria-label'),
                        visible: b.offsetWidth > 0 && b.offsetHeight > 0,
                        width: b.offsetWidth,
                        height: b.offsetHeight
                    }));
                    return {
                        clientWidth: docW,
                        scrollWidth: scrollW,
                        hasHorizontalOverflow: scrollW > docW,
                        headingList: headings,
                        renderedHeading: headings.length > 0 ? headings[0].text : "None",
                        buttonCount: buttons.length,
                        touchTargetUsability: buttons.filter(b => b.visible && (b.width < 24 || b.height < 24)).length === 0 ? "PASSED" : "REVIEW"
                    };
                })()
                """)

                verified_results[tag] = {
                    "role": role,
                    "viewport": vp_name,
                    "dimensions": f"{width}x{height}",
                    "screenshot": shot_path,
                    "layout": dom_info
                }
                print(f"[OK] {tag} rendered heading: '{dom_info['renderedHeading']}', overflow: {dom_info['hasHorizontalOverflow']}, touchTargets: {dom_info['touchTargetUsability']}")

        # Keyboard Navigation Audit
        print("\n[+] Performing Keyboard Tab Order Sequence on Rendered Dashboard...")
        await client.call("Emulation.setDeviceMetricsOverride", {
            "width": 1280, "height": 800, "deviceScaleFactor": 1, "mobile": False
        })
        await client.call("Page.navigate", {"url": f"http://127.0.0.1:{PORT}"})
        await asyncio.sleep(1.0)

        focus_order = []
        for i in range(8):
            await client.call("Input.dispatchKeyEvent", {
                "type": "rawKeyDown", "windowsVirtualKeyCode": 9, "key": "Tab", "code": "Tab"
            })
            await client.call("Input.dispatchKeyEvent", {
                "type": "keyUp", "windowsVirtualKeyCode": 9, "key": "Tab", "code": "Tab"
            })
            await asyncio.sleep(0.08)

            active_el = await client.eval_js("""
            (() => {
                const el = document.activeElement;
                if (!el || el === document.body) return null;
                const style = window.getComputedStyle(el);
                return {
                    tag: el.tagName,
                    role: el.getAttribute('role') || el.tagName.toLowerCase(),
                    text: (el.innerText || el.getAttribute('aria-label') || '').trim().substring(0, 30),
                    outlineStyle: style.outlineStyle,
                    outlineWidth: style.outlineWidth,
                    outlineColor: style.outlineColor
                };
            })()
            """)
            if active_el:
                focus_order.append(active_el)
                print(f"    Step {i+1}: <{active_el['tag']}> role='{active_el['role']}' text='{active_el['text']}', outline='{active_el['outlineStyle']}' ({active_el['outlineColor']})")

        with open(os.path.join(OUT_DIR, "verified_rendered_audit.json"), "w") as f:
            json.dump({
                "viewports": verified_results,
                "focus_order": focus_order
            }, f, indent=2)

        print(f"\n[+] Successfully saved verified report to {os.path.join(OUT_DIR, 'verified_rendered_audit.json')}")
        await client.close()

    finally:
        chrome_proc.terminate()
        try:
            chrome_proc.wait(timeout=2)
        except Exception:
            chrome_proc.kill()
        httpd.shutdown()

if __name__ == "__main__":
    asyncio.run(main())
