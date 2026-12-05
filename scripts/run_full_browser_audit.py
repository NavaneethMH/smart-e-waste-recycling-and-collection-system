import asyncio
import json
import os
import subprocess
import websockets
import urllib.request
import base64

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
OUT_DIR = os.path.abspath("browser_audit_evidence")
os.makedirs(OUT_DIR, exist_ok=True)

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
        val = res.get("result", {}).get("value")
        return val

async def main():
    print("[1] Starting Vite Preview Server on 4173...")
    preview_proc = subprocess.Popen(
        ["npm", "--prefix", "frontend", "run", "preview", "--", "--port", "4173"],
        shell=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL
    )
    await asyncio.sleep(2)

    print("[2] Starting Headless Chrome...")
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

        # 1. Color Contrast computation via browser JS engine
        print("[3] Computing WCAG 2.2 AA Contrast Ratios...")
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
            const pairs = {
                "text_primary_on_surface1": {
                    fg: "#F1F5F9", bg: "#131924",
                    ratio: Number(ratio([241, 245, 249], [19, 25, 36]).toFixed(2)),
                    wcag_aa_target: 4.5,
                    passes: ratio([241, 245, 249], [19, 25, 36]) >= 4.5
                },
                "text_primary_on_canvas": {
                    fg: "#F1F5F9", bg: "#0B0F17",
                    ratio: Number(ratio([241, 245, 249], [11, 15, 23]).toFixed(2)),
                    wcag_aa_target: 4.5,
                    passes: ratio([241, 245, 249], [11, 15, 23]) >= 4.5
                },
                "text_secondary_on_surface1": {
                    fg: "#94A3B8", bg: "#131924",
                    ratio: Number(ratio([148, 163, 184], [19, 25, 36]).toFixed(2)),
                    wcag_aa_target: 4.5,
                    passes: ratio([148, 163, 184], [19, 25, 36]) >= 4.5
                },
                "eco_accent_on_canvas": {
                    fg: "#059669", bg: "#0B0F17",
                    ratio: Number(ratio([5, 150, 105], [11, 15, 23]).toFixed(2)),
                    wcag_aa_target: 3.0,
                    passes: ratio([5, 150, 105], [11, 15, 23]) >= 3.0
                }
            };
            return pairs;
        })()
        """)
        print("    Contrast Results:", json.dumps(contrast_res, indent=2))

        # 2. Viewport and Role Audits
        roles = ["customer", "org_admin", "collector", "admin"]
        vps = [
            ("desktop", 1280, 800),
            ("tablet", 768, 1024),
            ("mobile", 375, 812)
        ]

        audit_results = {}

        for role in roles:
            # Set up mock auth script
            init_script = f"""
            localStorage.setItem("ewaste_token", "test-token-{role}");
            window.fetch = async (url) => {{
                const u = String(url);
                if (u.includes("/auth/me")) {{
                    return {{
                        ok: true,
                        json: async () => ({{
                            id: "u-{role}",
                            full_name: "{role.upper()} Verified",
                            email: "{role}@smart-ewaste.org",
                            role: "{role}",
                            is_active: true
                        }})
                    }};
                }}
                if (u.includes("/items/")) return {{ ok: true, json: async () => ([{{ id: "i-1", item_name: "ThinkPad T480", item_category: "Laptop", status: "assessed", submitted_at: "2026-11-20T10:00:00Z" }}]) }};
                if (u.includes("/organizations/me")) return {{ ok: true, json: async () => ({{ id: "o-1", name: "Alpha Recyclers Ltd", verification_status: "verified" }}) }};
                if (u.includes("/organizations/pricing-rules")) return {{ ok: true, json: async () => ([{{ id: "r-1", item_category: "Laptop", condition: "good", base_rate: 15000, rate_unit: "per_unit", margin_percentage: 5, version_number: 1, is_active: true }}]) }};
                if (u.includes("/organizations/offers")) return {{ ok: true, json: async () => ([{{ id: "off-1", item_name: "ThinkPad T480", provisional_amount: 15750, rate_unit: "per_unit", offer_status: "issued" }}]) }};
                if (u.includes("/organizations/employees")) return {{ ok: true, json: async () => ([{{ id: "e-1", full_name: "John Collector", email: "john@alpha.org" }}]) }};
                if (u.includes("/collector/assigned-tasks")) return {{ ok: true, json: async () => ([{{ request_id: "req-1", item_id: "i-1", item_name: "ThinkPad T480", item_category: "Laptop", customer_name: "Anita", customer_phone: "+91 9876543210", pickup_address: "MG Road, Bengaluru", status: "assigned", provisional_amount: 15750, rate_unit: "per_unit" }}]) }};
                if (u.includes("/admin/stats")) return {{ ok: true, json: async () => ({{ users: {{ total: 80, customers: 60, collectors: 20 }}, items: {{ total: 200, submitted: 30, assessed: 70, inspected: 50, completed: 50 }}, financials: {{ total_provisional_value: 300000.0, total_final_value: 275000.0 }}, handovers_count: 35 }}) }};
                if (u.includes("/organizations/")) return {{ ok: true, json: async () => ([{{ id: "o-1", name: "Alpha Recyclers Ltd", verification_status: "verified" }}]) }};
                return {{ ok: true, json: async () => ([]) }};
            }};
            """

            for vp_name, width, height in vps:
                tag = f"{role}_{vp_name}"
                print(f"[*] Testing {tag} ({width}x{height})...")

                # Metrics override
                await client.call("Emulation.setDeviceMetricsOverride", {
                    "width": width, "height": height, "deviceScaleFactor": 1, "mobile": (vp_name == "mobile")
                })

                # Navigate
                await client.call("Page.navigate", {"url": "http://127.0.0.1:4173"})
                await asyncio.sleep(1.2)

                # Inject state and re-render
                await client.eval_js(init_script)
                await client.call("Page.navigate", {"url": "http://127.0.0.1:4173"})
                await asyncio.sleep(1.5)

                # Capture Real PNG Screenshot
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
                        horizontalOverflow: scrollW > clientW,
                        headingList: headings,
                        renderedHeading: headings.length > 0 ? headings[0].text : "None",
                        buttonCount: buttons.length,
                        touchTargetUsability: buttons.filter(b => b.width < 24 || b.height < 24).length === 0 ? "PASSED" : "REVIEW"
                    };
                })()
                """)

                audit_results[tag] = {
                    "role": role,
                    "viewport": vp_name,
                    "resolution": f"{width}x{height}",
                    "screenshot": shot_path,
                    "layout": layout_info
                }
                print(f"    -> Status: heading='{layout_info['renderedHeading']}', overflow={layout_info['horizontalOverflow']}, touchTarget={layout_info['touchTargetUsability']}")

        # 3. Keyboard Tab Focus Order Audit on Desktop
        print("\n[4] Performing Keyboard Tab Navigation Sequence...")
        await client.call("Emulation.setDeviceMetricsOverride", {
            "width": 1280, "height": 800, "deviceScaleFactor": 1, "mobile": False
        })
        await client.call("Page.navigate", {"url": "http://127.0.0.1:4173"})
        await asyncio.sleep(1.2)

        focus_sequence = []
        for step in range(8):
            await client.call("Input.dispatchKeyEvent", {
                "type": "rawKeyDown", "windowsVirtualKeyCode": 9, "key": "Tab", "code": "Tab"
            })
            await client.call("Input.dispatchKeyEvent", {
                "type": "keyUp", "windowsVirtualKeyCode": 9, "key": "Tab", "code": "Tab"
            })
            await asyncio.sleep(0.1)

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
                print(f"    Tab step {step+1}: <{step_data['tag']}> text='{step_data['text']}', outline='{step_data['outlineStyle']}' ({step_data['outlineColor']})")

        # Save complete verified report
        final_summary = {
            "color_contrast_audit": contrast_res,
            "viewport_audits": audit_results,
            "keyboard_tab_chain": focus_sequence
        }

        with open(os.path.join(OUT_DIR, "final_verified_audit.json"), "w") as f:
            json.dump(final_summary, f, indent=2)

        print(f"\n[5] Complete audit report saved to {os.path.join(OUT_DIR, 'final_verified_audit.json')}")
        await client.close()

    finally:
        chrome_proc.terminate()
        try:
            chrome_proc.wait(timeout=2)
        except Exception:
            chrome_proc.kill()
        preview_proc.terminate()
        try:
            preview_proc.wait(timeout=2)
        except Exception:
            preview_proc.kill()

if __name__ == "__main__":
    asyncio.run(main())
