# URL Viewer (Frontend-only)

This is a **static frontend** that lets you:

- **Enter a URL**
- **Open it in a new tab**
- **Try to embed it in an iframe** (only if the target site allows embedding)

It is intentionally **not** a bypass tool for network/security policies.

## Run

You can open `index.html` directly, but some browsers behave better when served over HTTP.

### Option A: VS Code / Live Server

- Install the “Live Server” extension
- Right-click `index.html` → **Open with Live Server**

### Option B: Python (if installed)

```bash
python -m http.server 5173
```

Then open `http://localhost:5173`.

## Important limitations (normal browser security)

- **No bypass of Cisco / corporate filtering**: a frontend app runs inside your browser and must follow your browser + network rules.
- **Some sites won’t embed**: many websites block being framed via:
  - `X-Frame-Options: DENY` or `SAMEORIGIN`
  - CSP `frame-ancestors ...`
- **CORS / Same-Origin Policy**: the app cannot read or manipulate cross-site iframe contents.

If you need legitimate cross-site viewing/testing (screenshots, automation, QA), use an approved **remote browser service** or implement a **server-side** solution with proper authorization.

