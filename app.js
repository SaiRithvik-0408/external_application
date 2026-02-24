const form = document.getElementById("url-form");
const urlInput = document.getElementById("url-input");
const messageEl = document.getElementById("message");

const iframe = document.getElementById("viewer-iframe");
const placeholder = document.getElementById("viewer-placeholder");
const quickPicksEl = document.getElementById("quick-picks");

const openBtn = document.getElementById("open-btn");
const reloadBtn = document.getElementById("reload-btn");
const clearBtn = document.getElementById("clear-btn");

let currentUrl = "";

const QUICK_PICKS = [
  // Entertainment
  { label: "YouTube (sample video)", url: "https://www.youtube.com/watch?v=jNQXAC9IVRw", tag: "entertainment" },
  { label: "YouTube (home)", url: "https://www.youtube.com/", tag: "entertainment" },
  { label: "IMDb", url: "https://www.imdb.com/", tag: "entertainment" },
  { label: "Spotify Web", url: "https://open.spotify.com/", tag: "entertainment" },

  // Shopping
  { label: "Flipkart", url: "https://www.flipkart.com/", tag: "shopping" },
  { label: "Amazon", url: "https://www.amazon.com/", tag: "shopping" },
  { label: "eBay", url: "https://www.ebay.com/", tag: "shopping" },
  { label: "Myntra", url: "https://www.myntra.com/", tag: "shopping" },
];

function setMessage(kind, text) {
  messageEl.classList.remove("ok", "warn");
  if (kind) messageEl.classList.add(kind);
  messageEl.textContent = text || "";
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
    tag.textContent = p.tag;

    btn.appendChild(label);
    btn.appendChild(tag);
    quickPicksEl.appendChild(btn);
  }
}

function setViewerEnabled(enabled) {
  reloadBtn.disabled = !enabled;
  clearBtn.disabled = !enabled;
}

function showPlaceholder(show) {
  placeholder.style.display = show ? "grid" : "none";
}

function clearViewer() {
  currentUrl = "";
  iframe.removeAttribute("src");
  showPlaceholder(true);
  setViewerEnabled(false);
  setMessage("", "Cleared.");
}

function embedUrl(url) {
  currentUrl = url;
  // Kick the iframe to a blank page first to make reload behavior consistent.
  iframe.src = "about:blank";
  // Then set to the new URL on next tick.
  setTimeout(() => {
    iframe.src = url;
  }, 0);

  showPlaceholder(false);
  setViewerEnabled(true);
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
  // If the page blocks framing, browsers often show a blank area or their own message.
  // We can’t reliably detect cross-origin frame content here due to same-origin policy.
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
    embedUrl(embed);
    setMessage("ok", "Detected YouTube. Using the official embed URL (youtube-nocookie.com).");
    return;
  }

  if (parsed && isYouTubeHost(parsed)) {
    setMessage(
      "warn",
      "YouTube blocks embedding the homepage via X-Frame-Options SAMEORIGIN. Paste a YouTube video link (watch/shorts) instead, or use Open in new tab.",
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
showPlaceholder(true);
setMessage("", "Enter a URL to embed or open.");
renderQuickPicks();

