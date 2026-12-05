import asyncio
import json
import urllib.request
import subprocess
import time
import os
import http.server
import socketserver
import threading
import websockets

PORT = 4173
DIST_DIR = os.path.abspath('frontend/dist')
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', PORT), lambda *a, **kw: http.server.SimpleHTTPRequestHandler(*a, directory=DIST_DIR, **kw))
t = threading.Thread(target=httpd.serve_forever, daemon=True)
t.start()

chrome = subprocess.Popen([r'C:\Program Files\Google\Chrome\Application\chrome.exe', '--headless=new', '--remote-debugging-port=9222', 'about:blank'])
time.sleep(2)

async def run():
    with urllib.request.urlopen('http://127.0.0.1:9222/json') as r:
        ws_url = json.loads(r.read().decode())[0]['webSocketDebuggerUrl']
    ws = await websockets.connect(ws_url)
    
    script = """
    localStorage.setItem("ewaste_token", "token-cust");
    window.fetch = async (url) => {
        if (String(url).includes("/auth/me")) return { ok: true, json: async () => ({ id: "u1", full_name: "Anita Desai", email: "a@ex.com", role: "customer", is_active: true }) };
        if (String(url).includes("/items/")) return { ok: true, json: async () => [{ id: "i1", item_name: "ThinkPad T480", item_category: "Laptop", status: "assessed", submitted_at: "2026-11-20T10:00:00Z" }] };
        return { ok: true, json: async () => [] };
    };
    """
    await ws.send(json.dumps({'id': 1, 'method': 'Page.addScriptToEvaluateOnNewDocument', 'params': {'source': script}}))
    await ws.recv()
    await ws.send(json.dumps({'id': 2, 'method': 'Emulation.setDeviceMetricsOverride', 'params': {'width': 375, 'height': 812, 'deviceScaleFactor': 1, 'mobile': True}}))
    await ws.recv()
    await ws.send(json.dumps({'id': 3, 'method': 'Page.navigate', 'params': {'url': f'http://127.0.0.1:{PORT}'}}))
    await ws.recv()
    await asyncio.sleep(1.5)
    
    query = """
    (() => {
        const docW = document.documentElement.clientWidth;
        return Array.from(document.querySelectorAll('*')).filter(el => {
            const r = el.getBoundingClientRect();
            return r.right > docW + 1;
        }).map(el => ({
            tag: el.tagName,
            className: el.className,
            right: Math.round(el.getBoundingClientRect().right),
            width: Math.round(el.getBoundingClientRect().width),
            docW
        }));
    })()
    """
    await ws.send(json.dumps({'id': 4, 'method': 'Runtime.evaluate', 'params': {'expression': query, 'returnByValue': True}}))
    res = json.loads(await ws.recv())
    overflowing = res.get('result', {}).get('result', {}).get('value', [])
    print(f'Overflowing on 375px mobile ({len(overflowing)} elements):', json.dumps(overflowing[:8], indent=2))
    await ws.close()

try:
    asyncio.run(run())
finally:
    chrome.kill()
    httpd.shutdown()
