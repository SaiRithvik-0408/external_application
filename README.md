# URL Viewer (Frontend-only)

This is a **static frontend** that lets you:

- **Enter a URL**
- **Open it in a new tab**
- **Try to embed it in an iframe** (only if the target site allows embedding)
- **Use “YouTube mode”** to search and play videos inside the app (via official APIs)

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

## YouTube mode (search + play inside the app)

You **cannot** embed the full YouTube website homepage inside an iframe. Instead, this app provides a **YouTube mode**
that uses:

- **YouTube Data API v3**: for search/results/related
- **YouTube embed player** (`youtube-nocookie.com/embed/...`): for playback inside the page

### Setup API key

1. In Google Cloud Console, create a project
2. Enable **YouTube Data API v3**
3. Create an **API key**
4. (Recommended) Restrict the key to your local dev origin, e.g. `http://127.0.0.1:5173`
5. Paste the key into the app’s **YouTube API key** field and click **Save**

### Notes / limitations

- Some videos still won’t play embedded if the owner disables embedding (“Playback on other websites has been disabled…”).
- This does not bypass any network/corporate filtering.

## Important limitations (normal browser security)

- **No bypass of Cisco / corporate filtering**: a frontend app runs inside your browser and must follow your browser + network rules.
- **Some sites won’t embed**: many websites block being framed via:
  - `X-Frame-Options: DENY` or `SAMEORIGIN`
  - CSP `frame-ancestors ...`
- **CORS / Same-Origin Policy**: the app cannot read or manipulate cross-site iframe contents.

If you need legitimate cross-site viewing/testing (screenshots, automation, QA), use an approved **remote browser service** or implement a **server-side** solution with proper authorization.

