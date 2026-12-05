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
        # Serve index.html for SPA routes if file doesn't exist
        path = self.translate_path(self.path)
        if not os.path.exists(path) or os.path.isdir(path):
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, format, *args):
        pass  # Quiet logging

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
    print("[1] Starting Local Production Static Server on 127.0.0.1:4173...")
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), SPAHandler)
    server_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    server_thread.start()
    time.sleep(0.5)

    print("[2] Launching Headless Chrome on CDP port 9222...")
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

        # Contrast calculation
        contrast_res = await client.eval_js("""
        (() => {
            function getLuminance(r, g, b) {
                const a = [r, g, b].map(v => {
                    v /= 255;
                    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
                });
                return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
            }
            function ratio(rgb1, rgb2) {
                const l1 = getLuminance(...rgb1);
                const l2 = getLuminance(...rgb2);
                return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            }
            return {
                "text_primary_on_surface1": {
                    ratio: Number(ratio([241, 245, 249], [19, 25, 36]).toFixed(2)),
                    wcag_target: 4.5,
                    passes: ratio([241, 245, 249], [19, 25, 36]) >= 4.5
                },
                "text_primary_on_canvas": {
                    ratio: Number(ratio([241, 245, 249], [11, 15, 23]).toFixed(2)),
                    wcag_target: 4.5,
                    passes: ratio([241, 245, 249], [11, 15, 23]) >= 4.5
                },
                "text_secondary_on_surface1": {
                    ratio: Number(ratio([148, 163, 184], [19, 25, 36]).toFixed(2)),
                    wcag_target: 4.5,
                    passes: ratio([148, 163, 184], [19, 25, 36]) >= 4.5
                },
                "eco_accent_on_canvas": {
                    ratio: Number(ratio([5, 150, 105], [11, 15, 23]).toFixed(2)),
                    wcag_target: 3.0,
                    passes: ratio([5, 150, 105], [11, 15, 23]) >= 3.0
                }
            };
        })()
        """)
        print("[3] WCAG Contrast Validation:")
        print(json.dumps(contrast_res, indent=2))

        roles = ["customer", "org_admin", "collector", "admin"]
        vps = [
            ("desktop", 1280, 800),
            ("tablet", 768, 1024),
            ("mobile", 375, 812)
        ]

        results = {}

        for role in roles:
            mock_init = f"""
            localStorage.setItem("ewaste_token", "test-token-{role}");
            window.fetch = async (url) => {{
                const u = String(url);
                if (u.includes("/auth/me")) {{
                    return {{
                        ok: true,
                        json: async () => ({{
                            id: "u-{role}",
                            full_name: "{role.upper()} Verified User",
                            email: "{role}@smart-ewaste.org",
                            role: "{role}",
                            is_active: true
                        }})
                    }};
                }}
                if (u.includes("/items/")) return {{ ok: true, json: async () => ([{{ id: "it-1", item_name: "Dell Latitude 5490", item_category: "Laptop", status: "assessed", submitted_at: "2026-11-20T10:00:00Z" }}]) }};
                if (u.includes("/organizations/me")) return {{ ok: true, json: async () => ({{ id: "o-1", name: "Alpha Recyclers Ltd", verification_status: "verified", created_at: "2026-11-01T00:00:00Z" }}) }};
                if (u.includes("/organizations/pricing-rules")) return {{ ok: true, json: async () => ([{{ id: "pr-1", item_category: "Laptop", condition: "good", base_rate: 14500, rate_unit: "per_unit", margin_percentage: 5, version_number: 1, is_active: true, created_at: "2026-11-10T00:00:00Z" }}]) }};
                if (u.includes("/organizations/offers")) return {{ ok: true, json: async () => ([{{ id: "off-1", item_name: "Dell Latitude 5490", provisional_amount: 15225, rate_unit: "per_unit", offer_status: "issued", created_at: "2026-11-20T11:00:00Z" }}]) }};
                if (u.includes("/organizations/employees")) return {{ ok: true, json: async () => ([{{ id: "emp-1", full_name: "Vikram Collector", email: "vikram@alpha.org", created_at: "2026-11-05T00:00:00Z" }}]) }};
                if (u.includes("/collector/assigned-tasks")) return {{ ok: true, json: async () => ([{{ request_id: "req-1", item_id: "it-1", item_name: "Dell Latitude 5490", item_category: "Laptop", customer_name: "Anita Desai", customer_phone: "+91 9876543210", pickup_address: "124 Indiranagar, 100ft Rd, Bengaluru", status: "assigned", provisional_amount: 15225, rate_unit: "per_unit", requested_at: "2026-11-20T12:00:00Z" }}]) }};
                if (u.includes("/admin/stats")) return {{ ok: true, json: async () => ({{ users: {{ total: 142, customers: 110, collectors: 32 }}, items: {{ total: 310, submitted: 40, assessed: 120, inspected: 90, completed: 60 }}, financials: {{ total_provisional_value: 450200.0, total_final_value: 395000.0 }}, handovers_count: 58 }}) }};
                if (u.includes("/organizations/")) return {{ ok: true, json: async () => ([{{ id: "o-1", name: "Alpha Recyclers Ltd", registration_number: "REG-ALPHA-01", contact_email: "contact@alpha.org", verification_status: "verified", created_at: "2026-11-01T00:00:00Z" }}]) }};
                return {{ ok: true, json: async () => ([]) }};
            }};
            """

            for vp_name, width, height in vps:
                tag = f"{role}_{vp_name}"
                print(f"[*] Testing {tag} ({width}x{height})...")

                await client.call("Emulation.setDeviceMetricsOverride", {
                    "width": width, "height": height, "deviceScaleFactor": 1, "mobile": (vp_name == "mobile")
                })

                await client.call("Page.navigate", {"url": f"http://127.0.0.1:{PORT}"})
                await asyncio.sleep(0.8)

                await client.eval_js(mock_init)
                await client.call("Page.navigate", {"url": f"http://127.0.0.1:{PORT}"})
                await asyncio.sleep(1.2)

                # Capture real PNG
                shot = await client.call("Page.captureScreenshot", {"format": "png"})
                shot_path = os.path.join(OUT_DIR, f"{tag}.png")
                with open(shot_path, "wb") as f:
                    f.write(base64.b64decode(shot["data"]))

                # Evaluate layout & accessibility details
                layout_info = await client.eval_js("""
                (() => {
                    const clientW = document.documentElement.clientWidth;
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
                        viewportWidth: clientW,
                        scrollWidth: scrollW,
                        hasHorizontalOverflow: scrollW > clientW,
                        headingCount: headings.length,
                        renderedHeading: headings.length > 0 ? headings[0].text : "None",
                        buttonCount: buttons.length,
                        touchTargetUsability: buttons.filter(b => b.visible && (b.width < 24 || b.height < 24)).length === 0 ? "PASSED" : "REVIEW"
                    };
                })()
                """)

                results[tag] = {
                    "role": role,
                    "viewport": vp_name,
                    "resolution": f"{width}x{height}",
                    "screenshot": shot_path,
                    "layout": layout_info
                }
                print(f"    -> heading='{layout_info['renderedHeading']}', overflow={layout_info['hasHorizontalOverflow']}, touchTargets={layout_info['touchTargetUsability']}")

        # Keyboard Focus Sequence on Desktop Customer View
        print("\n[4] Auditing Keyboard Tab Navigation & Focus Indicators...")
        await client.call("Emulation.setDeviceMetricsOverride", {
            "width": 1280, "height": 800, "deviceScaleFactor": 1, "mobile": False
        })
        await client.call("Page.navigate", {"url": f"http://127.0.0.1:{PORT}"})
        await asyncio.sleep(1.0)

        focus_sequence = []
        for step in range(8):
            await client.call("Input.dispatchKeyEvent", {
                "type": "rawKeyDown", "windowsVirtualKeyCode": 9, "key": "Tab", "code": "Tab"
            })
            await client.call("Input.dispatchKeyEvent", {
                "type": "keyUp", "windowsVirtualKeyCode": 9, "key": "Tab", "code": "Tab"
            })
            await asyncio.sleep(0.08)

            step_data = await client.eval_js("""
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
            if step_data:
                focus_sequence.append(step_data)
                print(f"    Tab step {step+1}: <{step_data['tag']}> role='{step_data['role']}' text='{step_data['text']}', outline='{step_data['outlineStyle']}' ({step_data['outlineColor']})")

        report = {
            "color_contrast_audit": contrast_res,
            "viewport_audits": results,
            "keyboard_tab_chain": focus_sequence
        }

        with open(os.path.join(OUT_DIR, "final_verified_audit.json"), "w") as f:
            json.dump(report, f, indent=2)

        print(f"\n[5] Complete audit report written to: {os.path.join(OUT_DIR, 'final_verified_audit.json')}")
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
