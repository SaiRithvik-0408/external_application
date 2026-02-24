const form = document.getElementById("url-form");
const urlInput = document.getElementById("url-input");
const messageEl = document.getElementById("message");

const iframe = document.getElementById("viewer-iframe");
const placeholder = document.getElementById("viewer-placeholder");
const quickPicksEl = document.getElementById("quick-picks");

const openBtn = document.getElementById("open-btn");
const openCurrentBtn = document.getElementById("open-current-btn");
const reloadBtn = document.getElementById("reload-btn");
const clearBtn = document.getElementById("clear-btn");

let currentUrl = "";
let lastRequestedUrl = "";

// YouTube mode elements
const ytApiKeyInput = document.getElementById("yt-api-key");
const ytSaveKeyBtn = document.getElementById("yt-save-key");
const ytQueryInput = document.getElementById("yt-query");
const ytSearchBtn = document.getElementById("yt-search-btn");
const ytStatusEl = document.getElementById("yt-status");
const ytTypeSelect = document.getElementById("yt-type");
const ytResultsEl = document.getElementById("yt-results");
const ytRelatedEl = document.getElementById("yt-related");
const ytPlayer = document.getElementById("yt-player");
const ytPlayerPlaceholder = document.getElementById("yt-player-placeholder");
const ytClearBtn = document.getElementById("yt-clear-btn");
const ytOpenBtn = document.getElementById("yt-open-btn");

let ytCurrentId = "";
let ytCurrentKind = "video"; // "video" | "playlist"

const QUICK_PICKS = [
  // Embed-friendly examples
  { label: "YouTube (sample video)", url: "https://www.youtube.com/watch?v=jNQXAC9IVRw", tag: "video", hint: "embeds" },
  { label: "Wikipedia", url: "https://en.wikipedia.org/wiki/Main_Page", tag: "reference", hint: "embeds" },
  { label: "OpenStreetMap", url: "https://www.openstreetmap.org/", tag: "maps", hint: "embeds" },
  { label: "MDN Web Docs", url: "https://developer.mozilla.org/", tag: "docs", hint: "embeds" },
  { label: "W3Schools", url: "https://www.w3schools.com/", tag: "docs", hint: "embeds" },

  // Often blocked in iframes (still useful for quick open)
  { label: "YouTube (home)", url: "https://www.youtube.com/", tag: "video", hint: "open-tab" },
  { label: "IMDb", url: "https://www.imdb.com/", tag: "entertainment", hint: "open-tab" },
  { label: "Myntra", url: "https://www.myntra.com/", tag: "shopping", hint: "open-tab" },
  { label: "Amazon", url: "https://www.amazon.com/", tag: "shopping", hint: "open-tab" },
  { label: "Flipkart", url: "https://www.flipkart.com/", tag: "shopping", hint: "open-tab" },
];

function setMessage(kind, text) {
  messageEl.classList.remove("ok", "warn");
  if (kind) messageEl.classList.add(kind);
  messageEl.textContent = text || "";
}

function setYtStatus(kind, text) {
  if (!ytStatusEl) return;
  ytStatusEl.classList.remove("ok", "warn");
  if (kind) ytStatusEl.classList.add(kind);
  ytStatusEl.textContent = text || "";
}

function normalizeUrl(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return { ok: false, error: "Enter a URL." };

  // If user types "example.com", assume https://
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;

  let u;
  try {
    u = new URL(withScheme);
  } catch {
    return { ok: false, error: "That doesn’t look like a valid URL." };
  }

  if (!["http:", "https:"].includes(u.protocol)) {
    return { ok: false, error: "Only http(s) URLs are supported in a browser viewer." };
  }

  return { ok: true, url: u.toString(), parsed: u };
}

function toYouTubeEmbedUrl(u) {
  const host = (u.hostname || "").toLowerCase().replace(/^www\./, "");

  // youtu.be/<id>
  if (host === "youtu.be") {
    const id = u.pathname.split("/").filter(Boolean)[0];
    if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
    return null;
  }

  if (host !== "youtube.com" && host !== "m.youtube.com") return null;

  // /watch?v=<id>
  if (u.pathname === "/watch") {
    const id = u.searchParams.get("v");
    if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
    return null;
  }

  // /shorts/<id>
  if (u.pathname.startsWith("/shorts/")) {
    const id = u.pathname.split("/").filter(Boolean)[1];
    if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
    return null;
  }

  // /embed/<id> already
  if (u.pathname.startsWith("/embed/")) {
    return u.toString();
  }

  return null;
}

function isYouTubeHost(u) {
  const host = (u.hostname || "").toLowerCase().replace(/^www\./, "");
  return host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be";
}

function parseYouTubeTarget(u) {
  const host = (u.hostname || "").toLowerCase().replace(/^www\./, "");
  if (host !== "youtube.com" && host !== "m.youtube.com" && host !== "youtu.be") return null;

  let videoId = null;
  let playlistId = null;

  const segments = u.pathname.split("/").filter(Boolean);

  // youtu.be/<id>
  if (host === "youtu.be") {
    videoId = segments[0] || null;
  }

  // /watch?v=<id>&list=<listId>
  if (host === "youtube.com" || host === "m.youtube.com") {
    if (u.pathname === "/watch") {
      const v = u.searchParams.get("v");
      if (v) videoId = v;
      const list = u.searchParams.get("list");
      if (list) playlistId = list;
    }

    // /shorts/<id>
    if (u.pathname.startsWith("/shorts/")) {
      videoId = segments[1] || segments[0] || null;
    }

    // /playlist?list=<listId>
    if (u.pathname === "/playlist") {
      const list = u.searchParams.get("list");
      if (list) playlistId = list;
    }

    // /embed/<id>
    if (u.pathname.startsWith("/embed/")) {
      videoId = segments[1] || segments[0] || null;
    }
  }

  if (playlistId) {
    return { kind: "playlist", id: playlistId };
  }
  if (videoId) {
    return { kind: "video", id: videoId };
  }
  return null;
}

function getStoredYtApiKey() {
  try {
    return localStorage.getItem("ytApiKey") || "";
  } catch {
    return "";
  }
}

function storeYtApiKey(key) {
  try {
    localStorage.setItem("ytApiKey", key);
  } catch {
    // ignore
  }
}

async function ytApi(path, params) {
  const key = getStoredYtApiKey();
  if (!key) throw new Error("Missing API key. Paste your YouTube Data API v3 key and click Save.");

  const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  Object.entries({ ...params, key }).forEach(([k, v]) => url.searchParams.set(k, String(v)));

  const res = await fetch(url.toString(), { method: "GET" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `YouTube API request failed (${res.status}).`;
    throw new Error(msg);
  }
  return data;
}

function ytSetPlayer(id, kind = "video") {
  ytCurrentId = id || "";
  ytCurrentKind = kind;
  if (!ytPlayer || !ytPlayerPlaceholder) return;
  if (!id) {
    ytPlayer.removeAttribute("src");
    ytPlayerPlaceholder.style.display = "grid";
    return;
  }
  ytPlayerPlaceholder.style.display = "none";
  if (kind === "playlist") {
    ytPlayer.src = `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(id)}&rel=0`;
  } else {
    ytPlayer.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
  }
}

function ytCard(item, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "ytCard";
  btn.addEventListener("click", onClick);

  const thumbUrl =
    item?.snippet?.thumbnails?.medium?.url ||
    item?.snippet?.thumbnails?.high?.url ||
    item?.snippet?.thumbnails?.default?.url ||
    "";

  const img = document.createElement("img");
  img.className = "ytThumb";
  img.alt = item?.snippet?.title || "Video thumbnail";
  if (thumbUrl) img.src = thumbUrl;

  const meta = document.createElement("div");
  meta.className = "ytMeta";

  const title = document.createElement("div");
  title.className = "ytTitle";
  title.textContent = item?.snippet?.title || "Untitled";

  const channel = document.createElement("div");
  channel.className = "ytChannel";
  channel.textContent = item?.snippet?.channelTitle || "";

  meta.appendChild(title);
  meta.appendChild(channel);
  btn.appendChild(img);
  btn.appendChild(meta);
  return btn;
}

function ytRenderList(container, items, pick) {
  if (!container) return;
  container.innerHTML = "";
  for (const it of items || []) {
    const videoId = it?.id?.videoId;
    const playlistId = it?.id?.playlistId;
    const idString = typeof it?.id === "string" ? it.id : "";
    const id = videoId || playlistId || idString;
    if (!id) continue;

    const kind = playlistId || it?.id?.kind === "youtube#playlist" ? "playlist" : "video";

    container.appendChild(
      ytCard(it, () => {
        pick(id, kind);
      }),
    );
  }
}

async function ytSearch(query) {
  setYtStatus("", "Searching…");
  const typeValue = ytTypeSelect?.value || "video";
  const apiType = typeValue === "mixed" ? "video,playlist" : typeValue;
  const data = await ytApi("search", {
    part: "snippet",
    type: apiType,
    maxResults: 12,
    q: query,
    safeSearch: "none",
  });
  return data.items || [];
}

async function ytRelated(videoId) {
  const data = await ytApi("search", {
    part: "snippet",
    type: "video",
    maxResults: 10,
    relatedToVideoId: videoId,
  });
  return data.items || [];
}

async function ytPlay(id, kind) {
  ytSetPlayer(id, kind);
  setYtStatus("ok", "Playing in-app. (Some videos may still disable embedding by owner settings.)");
  if (kind !== "video") {
    ytRelatedEl && (ytRelatedEl.innerHTML = "");
    return;
  }
  try {
    const rel = await ytRelated(id);
    ytRenderList(ytRelatedEl, rel, ytPlay);
  } catch (e) {
    ytRelatedEl && (ytRelatedEl.innerHTML = "");
    setYtStatus("warn", String(e?.message || e));
  }
}

function renderQuickPicks() {
  if (!quickPicksEl) return;
  quickPicksEl.innerHTML = "";

  for (const p of QUICK_PICKS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.title = p.url;
    btn.addEventListener("click", () => {
      urlInput.value = p.url;
      urlInput.focus();
      setMessage("", `Selected: ${p.label}`);
    });

    const label = document.createElement("span");
    label.textContent = p.label;

    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = p.hint ? `${p.tag} • ${p.hint}` : p.tag;

    btn.appendChild(label);
    btn.appendChild(tag);
    quickPicksEl.appendChild(btn);
  }
}

function setViewerEnabled(enabled) {
  reloadBtn.disabled = !enabled;
  clearBtn.disabled = !enabled;
}

function setOpenCurrentEnabled(enabled) {
  if (!openCurrentBtn) return;
  openCurrentBtn.disabled = !enabled;
}

function showPlaceholder(show) {
  placeholder.style.display = show ? "grid" : "none";
}

function clearViewer() {
  currentUrl = "";
  lastRequestedUrl = "";
  iframe.removeAttribute("src");
  showPlaceholder(true);
  setViewerEnabled(false);
  setOpenCurrentEnabled(false);
  setMessage("", "Cleared.");
}

function embedUrl(url) {
  lastRequestedUrl = url;
  currentUrl = url;
  // Kick the iframe to a blank page first to make reload behavior consistent.
  iframe.src = "about:blank";
  // Then set to the new URL on next tick.
  setTimeout(() => {
    iframe.src = url;
  }, 0);

  showPlaceholder(false);
  setViewerEnabled(true);
  setOpenCurrentEnabled(true);
  setMessage(
    "ok",
    "Trying to embed… If it stays blank or errors, the website likely blocks embedding (X-Frame-Options / CSP).",
  );
}

function openInNewTab(url) {
  // Using noopener/noreferrer is safer; some corporate policies may still block.
  window.open(url, "_blank", "noopener,noreferrer");
  setMessage("ok", "Opened in a new tab (subject to your browser/network policies).");
}

// Some blocked iframe loads don’t surface good errors. We can still provide a hint.
iframe.addEventListener("load", () => {
  if (!currentUrl) return;
  // If the page blocks framing (XFO/CSP), browsers often keep the iframe at about:blank (same-origin),
  // so we *can* detect that case.
  try {
    const href = iframe.contentWindow?.location?.href;
    if (href === "about:blank") {
      showPlaceholder(true);
      setViewerEnabled(false);
      setOpenCurrentEnabled(true);
      setMessage(
        "warn",
        "Embedding was blocked by the website’s security policy (X-Frame-Options / CSP frame-ancestors). Use Open in new tab or the button here if you still want to visit it.",
      );
      return;
    }
  } catch {
    // Cross-origin navigation succeeded (or at least left same-origin). We can't inspect contents due to SOP.
  }

  setMessage("ok", "Loaded (or attempted). If you see an error banner, the site is refusing to be framed.");
});

iframe.addEventListener("error", () => {
  setMessage("warn", "The embed failed. Try opening in a new tab instead.");
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const { ok, url, parsed, error } = normalizeUrl(urlInput.value);
  if (!ok) {
    setMessage("warn", error);
    return;
  }

  // Special-case YouTube: the main site (youtube.com) refuses framing via X-Frame-Options SAMEORIGIN,
  // but the official /embed/<id> URL is meant for iframes.
  const embed = parsed ? toYouTubeEmbedUrl(parsed) : null;
  if (embed) {
    // Route YouTube video-style URLs to YouTube mode instead of the generic iframe,
    // so you still get search + related videos.
    const target = parsed ? parseYouTubeTarget(parsed) : null;
    if (target && target.kind === "video") {
      setActiveTab("yt");
      ytPlay(target.id, "video");
      setMessage("ok", "Detected YouTube video. Switched to YouTube mode and playing it in-app.");
      return;
    }

    // Fallback: embed directly if we somehow can't parse it for YouTube mode.
    embedUrl(embed);
    setMessage("ok", "Detected YouTube. Using the official embed URL (youtube-nocookie.com).");
    return;
  }

  if (parsed && isYouTubeHost(parsed)) {
    // If it's the homepage, channel, or any non-video/playlist URL we can't convert,
    // iframe embedding is blocked. Just explain and let the user decide to open in a new tab.
    setMessage(
      "warn",
      "YouTube homepage can’t be embedded (X-Frame-Options SAMEORIGIN). To see YouTube here, paste a video link (watch/shorts), or use Open in new tab.",
    );
    return;
  }

  embedUrl(url);
});

openBtn.addEventListener("click", () => {
  const { ok, url, parsed, error } = normalizeUrl(urlInput.value);
  if (!ok) {
    setMessage("warn", error);
    return;
  }

  // For YouTube, open the original URL (not the embed one) since that's usually what users want.
  if (parsed && toYouTubeEmbedUrl(parsed)) {
    openInNewTab(url);
    return;
  }

  openInNewTab(url);
});

openCurrentBtn?.addEventListener("click", () => {
  const url = lastRequestedUrl || currentUrl;
  if (!url) {
    setMessage("warn", "Nothing to open yet.");
    return;
  }
  openInNewTab(url);
});

reloadBtn.addEventListener("click", () => {
  if (!currentUrl) return;
  // Re-assigning src triggers a reload
  iframe.src = currentUrl;
  setMessage("ok", "Reloaded.");
});

clearBtn.addEventListener("click", () => {
  clearViewer();
});

// Initial state
setViewerEnabled(false);
setOpenCurrentEnabled(false);
showPlaceholder(true);
setMessage("", "Enter a URL to embed or open.");
renderQuickPicks();

// YouTube mode initial state + handlers
if (ytApiKeyInput) ytApiKeyInput.value = getStoredYtApiKey();
setYtStatus("", "Paste your API key to enable search, then search for videos.");
ytSetPlayer("");

ytSaveKeyBtn?.addEventListener("click", () => {
  const key = (ytApiKeyInput?.value || "").trim();
  if (!key) {
    setYtStatus("warn", "Paste an API key first.");
    return;
  }
  storeYtApiKey(key);
  setYtStatus("ok", "Saved API key in this browser.");
});

async function doYtSearch() {
  const q = (ytQueryInput?.value || "").trim();
  if (!q) {
    setYtStatus("warn", "Enter a search query.");
    return;
  }
  try {
    const items = await ytSearch(q);
    ytRenderList(ytResultsEl, items, ytPlay);
    setYtStatus("ok", `Found ${items.length} videos.`);
  } catch (e) {
    ytResultsEl && (ytResultsEl.innerHTML = "");
    ytRelatedEl && (ytRelatedEl.innerHTML = "");
    setYtStatus("warn", String(e?.message || e));
  }
}

ytSearchBtn?.addEventListener("click", () => {
  doYtSearch();
});

ytQueryInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") doYtSearch();
});

ytClearBtn?.addEventListener("click", () => {
  ytQueryInput && (ytQueryInput.value = "");
  ytResultsEl && (ytResultsEl.innerHTML = "");
  ytRelatedEl && (ytRelatedEl.innerHTML = "");
  ytSetPlayer("");
  setYtStatus("", "Cleared.");
});

ytOpenBtn?.addEventListener("click", () => {
  if (!ytCurrentId) {
    setYtStatus("warn", "No video or playlist is selected.");
    return;
  }
  const url =
    ytCurrentKind === "playlist"
      ? `https://www.youtube.com/playlist?list=${encodeURIComponent(ytCurrentId)}`
      : `https://www.youtube.com/watch?v=${encodeURIComponent(ytCurrentId)}`;
  window.open(url, "_blank", "noopener,noreferrer");
});

// Tabs: URL viewer vs YouTube mode
const tabButtons = Array.from(document.querySelectorAll(".tab"));
const tabPanels = {
  url: document.getElementById("tab-url"),
  yt: document.getElementById("tab-yt"),
};

function getStoredTab() {
  try {
    return localStorage.getItem("activeTab") || "url";
  } catch {
    return "url";
  }
}

function storeTab(name) {
  try {
    localStorage.setItem("activeTab", name);
  } catch {
    // ignore
  }
}

function setActiveTab(name) {
  tabButtons.forEach((btn) => {
    const isActive = btn.dataset.tab === name;
    btn.classList.toggle("active", isActive);
  });
  Object.entries(tabPanels).forEach(([key, el]) => {
    if (!el) return;
    el.classList.toggle("hidden", key !== name);
  });
  storeTab(name);
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const name = btn.dataset.tab;
    if (!name) return;
    setActiveTab(name);
  });
});

setActiveTab(getStoredTab());
