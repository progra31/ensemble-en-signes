import rawPassword from './admin-boardcast-password.txt';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const ADMIN_PASSWORD = rawPassword.trim();

    // 1. API : Lire ou publier le message popup
    if (url.pathname === "/api/popup") {
      if (request.method === "GET") {
        const data = await env.POPUP_KV.get("active_popup");
        return new Response(data || JSON.stringify({ active: false }), {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store"
          }
        });
      }

      if (request.method === "POST") {
        const auth = request.headers.get("X-Admin-Password");
        if (!auth || auth !== ADMIN_PASSWORD) {
          return new Response(JSON.stringify({ error: "Mot de passe incorrect" }), {
            status: 401,
            headers: { "Content-Type": "application/json" }
          });
        }

        const body = await request.json();
        if (!body.active) {
          await env.POPUP_KV.put("active_popup", JSON.stringify({ active: false }));
          return new Response(JSON.stringify({ ok: true, active: false }), {
            headers: { "Content-Type": "application/json" }
          });
        }

        const payload = {
          active: true,
          id: Date.now().toString(),
          badge: body.badge || "En direct",
          title: body.title || "",
          message: body.message || ""
        };

        await env.POPUP_KV.put("active_popup", JSON.stringify(payload));
        return new Response(JSON.stringify({ ok: true, data: payload }), {
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    // 2. Page d'administration : /admin-boardcast
    if (url.pathname === "/admin-boardcast" || url.pathname === "/admin-boardcast/") {
      return new Response(ADMIN_HTML, {
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }

    // 3. Site principal complet
    return new Response(SITE_HTML, {
      headers: { "Content-Type": "text/html; charset=utf-8" }
    });
  }
};

const ADMIN_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Diffusion en direct — Ensemble en Signes Comminges</title>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Inter', sans-serif; background: #FAF9F6; color: #0F2342; max-width: 560px; margin: 4rem auto; padding: 0 1.5rem; }
    h1 { font-family: 'Instrument Serif', serif; font-size: 2.4rem; font-weight: 400; margin-bottom: 0.25rem; }
    .sub { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.14em; color: #526075; margin-bottom: 2.5rem; }
    label { display: block; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; margin: 1.25rem 0 0.4rem; }
    input, textarea { width: 100%; box-sizing: border-box; padding: 0.75rem; border: 1px solid #0F2342; background: #FFFFFF; color: #0F2342; font-family: inherit; font-size: 0.95rem; }
    textarea { min-height: 110px; resize: vertical; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.75rem; }
    button { flex: 1; padding: 0.85rem 1rem; font-size: 0.78rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; cursor: pointer; border: 1px solid #0F2342; }
    .btn-pub { background: #0F2342; color: #FAF9F6; }
    .btn-pub:hover { background: #C81D25; border-color: #C81D25; }
    .btn-stop { background: transparent; color: #0F2342; }
    .btn-stop:hover { background: #F4B400; }
    #status { margin-top: 1.25rem; font-size: 0.85rem; min-height: 1.4rem; }
  </style>
</head>
<body>
  <h1>Diffusion en direct</h1>
  <div class="sub">Ensemble en Signes Comminges — Saint-Gaudens</div>

  <label for="pwd">Mot de passe administrateur</label>
  <input type="password" id="pwd" placeholder="Entrez le mot de passe" />

  <label for="badge">Étiquette</label>
  <input type="text" id="badge" value="En direct" />

  <label for="title">Titre de l'annonce</label>
  <input type="text" id="title" placeholder="Ex. Début du Café Signes dans 5 minutes" />

  <label for="message">Message aux visiteurs</label>
  <textarea id="message" placeholder="Écrivez le texte qui s'affichera en popup sur le site..."></textarea>

  <div class="actions">
    <button class="btn-pub" onclick="sendPopup(true)">Diffuser maintenant</button>
    <button class="btn-stop" onclick="sendPopup(false)">Retirer le popup</button>
  </div>
  <div id="status"></div>

  <script>
    async function sendPopup(active) {
      const status = document.getElementById('status');
      const password = document.getElementById('pwd').value.trim();
      if (!password) {
        status.textContent = "Veuillez saisir le mot de passe administrateur.";
        status.style.color = "#C81D25";
        return;
      }

      status.textContent = "Envoi en cours...";
      status.style.color = "#0F2342";

      try {
        const res = await fetch('/api/popup', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Password': password
          },
          body: JSON.stringify({
            active,
            badge: document.getElementById('badge').value.trim(),
            title: document.getElementById('title').value.trim(),
            message: document.getElementById('message').value.trim()
          })
        });

        const data = await res.json();
        if (!res.ok) {
          status.textContent = data.error || "Erreur d'authentification.";
          status.style.color = "#C81D25";
          return;
        }

        status.textContent = active
          ? "Popup publié. Il apparaît chez tous les visiteurs connectés."
          : "Le popup a été retiré du site.";
        status.style.color = "#0F2342";
      } catch (e) {
        status.textContent = "Erreur réseau lors de la diffusion.";
        status.style.color = "#C81D25";
      }
    }
  </script>
</body>
</html>`;

const SITE_HTML = \`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ensemble en Signes Comminges — Site officiel</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #FAF9F6;
      --surface: #FFFFFF;
      --surface-alt: #F3F1EC;
      --navy: #0F2342;
      --red: #C81D25;
      --yellow: #F4B400;
      --ink: #0F2342;
      --muted: #526075;
      --border: rgba(15, 35, 66, 0.16);
      --border-strong: #0F2342;
      --tag-bg: rgba(15, 35, 66, 0.05);
      --btn-primary-bg: #0F2342;
      --btn-primary-fg: #FAF9F6;
    }

    [data-theme="dark"] {
      --bg: #081221;
      --surface: #0D1B30;
      --surface-alt: #12233D;
      --navy: #E8EDF5;
      --red: #E63946;
      --yellow: #F4B400;
      --ink: #F1F5F9;
      --muted: #94A3B8;
      --border: rgba(232, 237, 245, 0.16);
      --border-strong: rgba(232, 237, 245, 0.45);
      --tag-bg: rgba(232, 237, 245, 0.08);
      --btn-primary-bg: #F4B400;
      --btn-primary-fg: #081221;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }

    body {
      background-color: var(--bg);
      color: var(--ink);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
      line-height: 1.55;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      transition: background-color 0.25s ease, color 0.25s ease;
    }

    .tricolor-rule {
      display: grid;
      grid-template-columns: 72% 18% 10%;
      height: 4px;
      width: 100%;
    }
    .tricolor-rule span:nth-child(1) { background: #0F2342; }
    .tricolor-rule span:nth-child(2) { background: var(--red); }
    .tricolor-rule span:nth-child(3) { background: var(--yellow); }

    .container {
      width: 100%;
      max-width: 960px;
      margin: 0 auto;
      padding: 0 2rem;
    }

    header.topbar {
      padding: 1.5rem 0;
      border-bottom: 1px solid var(--border);
    }

    .topbar-inner {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }

    .brand-meta {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--navy);
    }

    .dot-accent {
      width: 7px;
      height: 7px;
      background-color: var(--red);
      display: inline-block;
    }

    .nav-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 1.25rem;
    }

    nav.top-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 1.25rem;
    }

    nav.top-nav a {
      font-size: 0.78rem;
      font-weight: 500;
      color: var(--muted);
      text-decoration: none;
      letter-spacing: 0.04em;
      transition: color 0.15s ease;
    }

    nav.top-nav a:hover { color: var(--navy); }

    .theme-toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      background: transparent;
      border: 1px solid var(--border-strong);
      color: var(--navy);
      padding: 0.35rem 0.65rem;
      font-family: inherit;
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      cursor: pointer;
      transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }

    .theme-toggle:hover {
      background-color: var(--navy);
      color: var(--bg);
    }

    .theme-toggle svg { width: 13px; height: 13px; stroke: currentColor; fill: none; stroke-width: 2; }

    .hero {
      padding: 4.5rem 0 3.5rem;
      border-bottom: 1px solid var(--border);
    }

    .hero-eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--red);
      margin-bottom: 1.25rem;
    }

    h1 {
      font-family: 'Instrument Serif', Georgia, serif;
      font-weight: 400;
      font-size: clamp(2.8rem, 6.5vw, 4.8rem);
      line-height: 1.03;
      letter-spacing: -0.02em;
      color: var(--navy);
      max-width: 17ch;
      margin-bottom: 1.75rem;
    }

    .hero-facts {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.85rem 1.75rem;
      font-size: 0.9rem;
      color: var(--ink);
    }

    .hero-fact-item {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-weight: 500;
    }

    .pill-yellow {
      width: 8px;
      height: 8px;
      background: var(--yellow);
      display: inline-block;
    }

    section.editorial-section {
      padding: 4rem 0;
      border-bottom: 1px solid var(--border);
    }

    .section-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: baseline;
      gap: 1rem;
      margin-bottom: 2.25rem;
    }

    .section-index {
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--red);
      display: block;
      margin-bottom: 0.35rem;
    }

    h2 {
      font-family: 'Instrument Serif', Georgia, serif;
      font-weight: 400;
      font-size: clamp(2rem, 4vw, 2.75rem);
      line-height: 1.1;
      color: var(--navy);
    }

    .section-note {
      font-size: 0.85rem;
      color: var(--muted);
      max-width: 42ch;
    }

    .tips-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(270px, 1fr));
      border-top: 1px solid var(--border);
      border-left: 1px solid var(--border);
    }

    .tip-card {
      padding: 1.75rem;
      border-right: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
      background: var(--surface);
      transition: background-color 0.25s ease;
    }

    .tip-num {
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.12em;
      color: var(--navy);
      display: inline-block;
      padding: 0.15rem 0.45rem;
      background: var(--yellow);
      margin-bottom: 0.9rem;
    }
    [data-theme="dark"] .tip-num { color: #081221; }

    .tip-card h3 {
      font-size: 1rem;
      font-weight: 600;
      color: var(--navy);
      margin-bottom: 0.5rem;
    }

    .tip-card p { font-size: 0.88rem; color: var(--muted); }

    .conv-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 1.5rem;
    }

    .conv-tab-btn {
      background: transparent;
      border: 1px solid var(--border);
      color: var(--muted);
      padding: 0.5rem 0.95rem;
      font-family: inherit;
      font-size: 0.78rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .conv-tab-btn:hover { border-color: var(--navy); color: var(--navy); }
    .conv-tab-btn.active {
      background: var(--btn-primary-bg);
      color: var(--btn-primary-fg);
      border-color: var(--btn-primary-bg);
      font-weight: 600;
    }

    .conv-stage {
      background: var(--surface);
      border: 1px solid var(--border);
      padding: 1.75rem;
    }

    .conv-meta {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      padding-bottom: 1.1rem;
      margin-bottom: 1.35rem;
      border-bottom: 1px solid var(--border);
    }

    .conv-context {
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--red);
    }

    .conv-keytip {
      font-size: 0.8rem;
      color: var(--muted);
    }

    .dialogue-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .dialogue-turn {
      display: grid;
      grid-template-columns: 95px 1fr;
      gap: 1rem;
      padding: 1rem 1.15rem;
      background: var(--surface-alt);
      border-left: 3px solid var(--navy);
    }

    .dialogue-turn.speaker-b { border-left-color: var(--red); }

    .speaker-label {
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--navy);
      padding-top: 0.15rem;
    }

    .dialogue-turn.speaker-b .speaker-label { color: var(--red); }

    .turn-fr {
      font-size: 0.95rem;
      font-weight: 600;
      color: var(--navy);
      margin-bottom: 0.35rem;
    }

    .turn-lsf-order {
      display: inline-block;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.06em;
      color: var(--navy);
      background: var(--tag-bg);
      padding: 0.2rem 0.55rem;
      margin-bottom: 0.4rem;
    }

    .turn-gesture {
      font-size: 0.84rem;
      color: var(--muted);
    }

    .filter-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 1.75rem;
    }

    .filter-btn {
      background: transparent;
      border: 1px solid var(--border);
      color: var(--muted);
      padding: 0.45rem 0.9rem;
      font-family: inherit;
      font-size: 0.76rem;
      font-weight: 500;
      letter-spacing: 0.04em;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .filter-btn:hover { border-color: var(--navy); color: var(--navy); }
    .filter-btn.active {
      background: var(--btn-primary-bg);
      color: var(--btn-primary-fg);
      border-color: var(--btn-primary-bg);
    }

    .lexicon-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 1rem;
    }

    .sign-card {
      background: var(--surface);
      border: 1px solid var(--border);
      padding: 1.25rem;
      transition: background-color 0.25s ease;
    }

    .sign-card-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 0.6rem;
    }

    .sign-word { font-weight: 600; font-size: 1.05rem; color: var(--navy); }

    .sign-cat {
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--red);
      font-weight: 600;
    }

    .sign-desc { font-size: 0.85rem; color: var(--muted); margin-bottom: 0.75rem; }

    .sign-param {
      font-size: 0.75rem;
      color: var(--navy);
      background: var(--tag-bg);
      padding: 0.35rem 0.6rem;
      display: inline-block;
    }

    .dactylo-box {
      margin-top: 2.5rem;
      background: var(--surface);
      border: 1px solid var(--border);
      padding: 1.75rem;
      transition: background-color 0.25s ease;
    }

    .dactylo-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1.25rem;
    }

    .dactylo-header h3 { font-size: 1rem; font-weight: 600; color: var(--navy); }

    .spell-input-wrap { display: flex; gap: 0.5rem; }

    .spell-input {
      border: 1px solid var(--border-strong);
      padding: 0.45rem 0.75rem;
      font-family: inherit;
      font-size: 0.85rem;
      color: var(--ink);
      background: var(--bg);
      width: 190px;
    }

    .alphabet-strip {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(34px, 1fr));
      gap: 0.35rem;
      margin-bottom: 1.25rem;
    }

    .letter-btn {
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--navy);
      padding: 0.4rem 0;
      font-family: inherit;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.12s ease;
    }

    .letter-btn:hover, .letter-btn.active {
      background: var(--yellow);
      border-color: var(--navy);
      color: #081221;
    }

    .letter-detail {
      font-size: 0.88rem;
      color: var(--ink);
      padding: 0.9rem 1rem;
      background: var(--surface-alt);
      border-left: 3px solid var(--red);
    }

    .culture-list { border-top: 1px solid var(--border); }

    .culture-row {
      display: grid;
      grid-template-columns: 220px 1fr;
      gap: 1.5rem;
      padding: 1.5rem 0;
      border-bottom: 1px solid var(--border);
    }

    .culture-term { font-weight: 600; font-size: 0.95rem; color: var(--navy); }
    .culture-def { font-size: 0.9rem; color: var(--muted); }

    footer {
      margin-top: auto;
      padding: 2.5rem 0;
      font-size: 0.78rem;
      color: var(--muted);
    }

    .footer-inner {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }

    .beta-floating {
      position: fixed;
      right: 1.5rem;
      bottom: 1.5rem;
      z-index: 9999;
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      text-decoration: none;
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #FAF9F6;
      background-color: #0F2342;
      border: 1px solid #0F2342;
      padding: 0.72rem 1.2rem;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
      transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }

    [data-theme="dark"] .beta-floating {
      background-color: #F4B400;
      color: #081221;
      border-color: #F4B400;
    }

    .beta-floating::before {
      content: "";
      width: 6px;
      height: 6px;
      background-color: var(--yellow);
      display: inline-block;
    }

    [data-theme="dark"] .beta-floating::before { background-color: #C81D25; }

    .beta-floating:hover {
      background-color: var(--red);
      border-color: var(--red);
      color: #FAF9F6;
    }

    .beta-floating:hover::before { background-color: #FAF9F6; }

    .beta-hidden { display: none !important; }

    .live-popup-banner {
      position: fixed;
      left: 50%;
      bottom: 1.5rem;
      transform: translateX(-50%);
      z-index: 9998;
      width: calc(100% - 2rem);
      max-width: 560px;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-top: 4px solid var(--red);
      padding: 1.15rem 1.35rem;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
      display: none;
    }

    .live-popup-banner.visible { display: block; }

    .live-popup-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.45rem;
    }

    .live-popup-badge {
      font-size: 0.68rem;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--red);
    }

    .live-popup-close {
      background: transparent;
      border: none;
      color: var(--muted);
      font-size: 1rem;
      cursor: pointer;
      line-height: 1;
      padding: 0.15rem 0.35rem;
    }

    .live-popup-close:hover { color: var(--navy); }

    .live-popup-title {
      font-size: 0.95rem;
      font-weight: 600;
      color: var(--navy);
      margin-bottom: 0.25rem;
    }

    .live-popup-body { font-size: 0.85rem; color: var(--muted); }

    @media (max-width: 680px) {
      .culture-row { grid-template-columns: 1fr; gap: 0.4rem; }
      .dialogue-turn { grid-template-columns: 1fr; gap: 0.35rem; }
      .hero { padding: 3rem 0 2.5rem; }
    }
  </style>
</head>
<body>

  <div class="tricolor-rule" aria-hidden="true">
    <span></span>
    <span></span>
    <span></span>
  </div>

  <header class="topbar">
    <div class="container topbar-inner">
      <div class="brand-meta">
        <span class="dot-accent" aria-hidden="true"></span>
        <span>Site officiel</span>
      </div>
      <div class="nav-actions">
        <nav class="top-nav" aria-label="Navigation principale">
          <a href="#tips">Tips LSF</a>
          <a href="#conversations">Conversations</a>
          <a href="#lexique">Mini-guide</a>
          <a href="#culture">Culture Sourde</a>
        </nav>
        <button type="button" id="theme-toggle" class="theme-toggle" aria-label="Changer de thème">
          <svg id="theme-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
          </svg>
          <span id="theme-label">Sombre</span>
        </button>
      </div>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="container">
        <div class="hero-eyebrow">Association &middot; Saint-Gaudens</div>
        <h1>Ensemble en Signes Comminges</h1>
        <div class="hero-facts">
          <span class="hero-fact-item">
            <span class="pill-yellow" aria-hidden="true"></span>
            Saint-Gaudens
          </span>
          <span class="hero-fact-item">
            <span class="pill-yellow" aria-hidden="true"></span>
            Cafés signes
          </span>
        </div>
      </div>
    </section>

    <section id="tips" class="editorial-section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="section-index">01 &mdash; Bonnes pratiques</span>
            <h2>Tips sur la Langue des Signes Française</h2>
          </div>
          <p class="section-note">Six réflexes essentiels pour établir une communication fluide et respectueuse avec une personne sourde ou malentendante.</p>
        </div>

        <div class="tips-grid">
          <article class="tip-card">
            <span class="tip-num">01</span>
            <h3>Capter le regard avant de signer</h3>
            <p>La LSF est une langue visuelle : ne commencez jamais une phrase sans contact visuel. Faites un léger signe de la main dans son champ de vision ou tapotez doucement l'épaule.</p>
          </article>

          <article class="tip-card">
            <span class="tip-num">02</span>
            <h3>L'expression du visage est grammaticale</h3>
            <p>En LSF, les sourcils, le regard et la posture remplacent l'intonation de la voix. Sourcils froncés pour une question ouverte, sourcils levés pour une question fermée (oui/non).</p>
          </article>

          <article class="tip-card">
            <span class="tip-num">03</span>
            <h3>Ne pas parler en même temps</h3>
            <p>La LSF possède sa propre syntaxe (souvent Temps &rarr; Lieu &rarr; Sujet &rarr; Action) différente du français parlé. Évitez de vouloir calquer chaque mot français un par un.</p>
          </article>

          <article class="tip-card">
            <span class="tip-num">04</span>
            <h3>Soigner l'éclairage et l'espace</h3>
            <p>Évitez de vous placer à contre-jour devant une fenêtre. Gardez les mains dégagées entre la taille et le sommet de la tête, dans l'espace de signation.</p>
          </article>

          <article class="tip-card">
            <span class="tip-num">05</span>
            <h3>Ne pas traverser entre deux signeurs</h3>
            <p>Passer entre deux personnes qui signent coupe littéralement leur conversation. Si vous devez passer, faites-le rapidement sans vous excuser longuement au milieu.</p>
          </article>

          <article class="tip-card">
            <span class="tip-num">06</span>
            <h3>Mimer quand le signe manque</h3>
            <p>Si vous débutez et ignorez un signe, utilisez le mime, le pointage ou l'alphabet dactylologique. La clarté de l'intention prime toujours sur la perfection.</p>
          </article>
        </div>
      </div>
    </section>

    <section id="conversations" class="editorial-section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="section-index">02 &mdash; Mises en situation</span>
            <h2>Exemples de conversations en LSF</h2>
          </div>
          <p class="section-note">Découvrez comment une idée en français s'organise visuellement en LSF (ordre des signes et expressions du visage).</p>
        </div>

        <div class="conv-tabs" role="tablist">
          <button type="button" class="conv-tab-btn active" data-conv="accueil">1. Se saluer et se présenter</button>
          <button type="button" class="conv-tab-btn" data-conv="cafe">2. Commander une boisson</button>
          <button type="button" class="conv-tab-btn" data-conv="rdv">3. Fixer un rendez-vous</button>
          <button type="button" class="conv-tab-btn" data-conv="aide">4. Demander de répéter</button>
        </div>

        <div class="conv-stage" id="conv-stage"></div>
      </div>
    </section>

    <section id="lexique" class="editorial-section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="section-index">03 &mdash; Premiers repères</span>
            <h2>Mini-guide &amp; dactylologie</h2>
          </div>
          <p class="section-note">Chaque signe repose sur cinq paramètres : configuration de la main, emplacement, mouvement, orientation et expression faciale.</p>
        </div>

        <div class="filter-bar" role="tablist" aria-label="Filtrer les signes par catégorie">
          <button class="filter-btn active" data-filter="all">Tous les signes</button>
          <button class="filter-btn" data-filter="salutations">Salutations</button>
          <button class="filter-btn" data-filter="quotidien">Quotidien</button>
          <button class="filter-btn" data-filter="questions">Questions</button>
        </div>

        <div class="lexicon-grid" id="lexicon-grid"></div>

        <div class="dactylo-box">
          <div class="dactylo-header">
            <h3>Alphabet dactylologique LSF (A &ndash; Z)</h3>
            <div class="spell-input-wrap">
              <input type="text" id="spell-input" class="spell-input" maxlength="16" placeholder="Épeler un prénom..." aria-label="Saisir un mot à épeler" />
            </div>
          </div>
          <div class="alphabet-strip" id="alphabet-strip"></div>
          <div class="letter-detail" id="letter-detail">
            Sélectionnez une lettre ou saisissez un prénom pour afficher la configuration de la main.
          </div>
        </div>
      </div>
    </section>

    <section id="culture" class="editorial-section">
      <div class="container">
        <div class="section-header">
          <div>
            <span class="section-index">04 &mdash; Repères</span>
            <h2>Culture Sourde &amp; histoire</h2>
          </div>
          <p class="section-note">Une langue à part entière, reconnue officiellement en France par la loi du 11 février 2005.</p>
        </div>

        <div class="culture-list">
          <div class="culture-row">
            <div class="culture-term">Une langue, pas un code</div>
            <div class="culture-def">La LSF n'est pas une traduction gestuelle du français : c'est une langue naturelle dotée de sa propre grammaire spatiale et de son histoire.</div>
          </div>
          <div class="culture-row">
            <div class="culture-term">Le nom-signe</div>
            <div class="culture-def">Dans la communauté sourde, chaque personne reçoit un signe personnel unique lié à un trait physique, une attitude ou une passion, évitant d'épeler son prénom à chaque fois.</div>
          </div>
          <div class="culture-row">
            <div class="culture-term">Les applaudissements visuels</div>
            <div class="culture-def">Pour applaudir en LSF, on lève les deux mains en l'air et on les fait pivoter rapidement (mains ouvertes), un geste immédiatement visible par tous.</div>
          </div>
          <div class="culture-row">
            <div class="culture-term">Saint-Gaudens &amp; Comminges</div>
            <div class="culture-def">L'association Ensemble en Signes Comminges favorise la rencontre et la pratique de la LSF localement à travers ses Cafés signes.</div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container footer-inner">
      <span>Ensemble en Signes Comminges &mdash; Saint-Gaudens &mdash; Site officiel</span>
      <span>Langue des Signes Française</span>
    </div>
  </footer>

  <div id="live-popup-banner" class="live-popup-banner" role="alert" aria-live="polite">
    <div class="live-popup-head">
      <span class="live-popup-badge" id="live-popup-badge">Annonce</span>
      <button type="button" class="live-popup-close" id="live-popup-close" aria-label="Fermer l'annonce">&times;</button>
    </div>
    <div class="live-popup-title" id="live-popup-title"></div>
    <div class="live-popup-body" id="live-popup-body"></div>
  </div>

  <a href="https://ensemble-en-signes.comminges.workers.dev/beta/" id="beta-btn" class="beta-floating beta-hidden" aria-label="Accéder à la version Open Beta">OPEN BETA</a>

  <script>
    const themeToggle = document.getElementById('theme-toggle');
    const themeLabel = document.getElementById('theme-label');
    const themeIcon = document.getElementById('theme-icon');

    function getTimeBasedTheme() {
      const hour = new Date().getHours();
      return (hour >= 20 || hour < 7) ? 'dark' : 'light';
    }

    function applyTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      if (theme === 'dark') {
        themeLabel.textContent = 'Clair';
        themeIcon.innerHTML = '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>';
      } else {
        themeLabel.textContent = 'Sombre';
        themeIcon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
      }
    }

    applyTheme(getTimeBasedTheme());

    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    const betaBtn = document.getElementById('beta-btn');
    const BETA_STORAGE_KEY = 'esc_beta_unlocked';

    if (localStorage.getItem(BETA_STORAGE_KEY) === 'true') {
      betaBtn.classList.remove('beta-hidden');
    }

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        const isNowVisible = betaBtn.classList.toggle('beta-hidden') === false;
        localStorage.setItem(BETA_STORAGE_KEY, isNowVisible ? 'true' : 'false');
      }
    });

    const conversationsData = {
      accueil: {
        context: "Rencontre & Présentation",
        keytip: "Expression : visage ouvert, sourcils levés pour les questions oui/non",
        turns: [
          {
            speaker: "Personne A",
            side: "a",
            fr: "« Bonjour ! Ça va ? »",
            lsf: "BONJOUR + ÇA-VA ? (sourcils levés)",
            gesture: "Main plate partant du menton vers l'avant, suivie des deux poings pouces levés avec un léger mouvement vers le haut et le regard interrogateur."
          },
          {
            speaker: "Personne B",
            side: "b",
            fr: "« Oui, ça va bien ! Et toi, comment tu t'appelles ? »",
            lsf: "OUI + ÇA-VA + BIEN + TOI + NOM + QUOI ? (sourcils froncés)",
            gesture: "Hochement de tête affirmatif, index pointé vers l'interlocuteur, deux doigts croisés tapotés (NOM), puis mains ouvertes secouées (QUOI)."
          },
          {
            speaker: "Personne A",
            side: "a",
            fr: "« Je m'appelle Léo (L-É-O). J'apprends la LSF à Saint-Gaudens. »",
            lsf: "MOI + NOM + L-É-O + SAINT-GAUDENS + LSF + APPRENDRE",
            gesture: "Pointage vers soi, épellation dactylologique du prénom, puis main ouverte se refermant vers le front pour APPRENDRE."
          }
        ]
      },
      cafe: {
        context: "Au Café Signes",
        keytip: "Structure LSF : on pose d'abord le choix ou la boisson avant l'action",
        turns: [
          {
            speaker: "Personne A",
            side: "a",
            fr: "« Tu veux boire quelque chose ? Un café ou un thé ? »",
            lsf: "TOI + BOIRE + VOULOIR ? + CAFÉ + OU + THÉ ?",
            gesture: "Pouce vers la bouche (BOIRE), main en griffe vers le torse (VOULOIR), puis moudre un moulin (CAFÉ) ou tremper un sachet (THÉ)."
          },
          {
            speaker: "Personne B",
            side: "b",
            fr: "« Un café sans sucre, s'il te plaît. Merci ! »",
            lsf: "CAFÉ + SUCRE + SANS + S'IL-TE-PLAÎT + MERCI",
            gesture: "Deux doigts frottés sur la joue (SUCRE), paumes qui s'écartent (SANS), mains jointes (S'IL-TE-PLAÎT), puis main du menton vers l'avant (MERCI)."
          }
        ]
      },
      rdv: {
        context: "Organisation d'un rendez-vous",
        keytip: "Ligne du temps : le moment et le lieu se placent toujours au début",
        turns: [
          {
            speaker: "Personne A",
            side: "a",
            fr: "« On se retrouve samedi prochain à 14h à Saint-Gaudens ? »",
            lsf: "SAMEDI + PROCHAIN + HEURE 14 + SAINT-GAUDENS + NOUS-DEUX + RENDEZ-VOUS ?",
            gesture: "Main en S en cercle (SAMEDI), index pointé au poignet + 4 (14h), deux index qui se rejoignent (RENDEZ-VOUS) avec sourcils levés."
          },
          {
            speaker: "Personne B",
            side: "b",
            fr: "« D'accord, parfait ! À samedi ! »",
            lsf: "D'ACCORD + PARFAIT + À-SAMEDI",
            gesture: "Index du front vers l'avant (D'ACCORD), pouce et index joints en cercle (PARFAIT), puis main en S (SAMEDI)."
          }
        ]
      },
      aide: {
        context: "Gérer l'incompréhension",
        keytip: "Astuce : ne dites pas « oui » par politesse si vous n'avez pas compris",
        turns: [
          {
            speaker: "Personne A",
            side: "a",
            fr: "« Pardon, je n'ai pas compris. Tu peux répéter plus lentement ? »",
            lsf: "PARDON + COMPRENDRE + PAS + RÉPÉTER + LENTEMENT + S'IL-TE-PLAÎT",
            gesture: "Mains jointes (PARDON), main se fermant à la tempe + hochement négatif (COMPRENDRE PAS), main en arc vers soi (RÉPÉTER), mains descendant doucement (LENTEMENT)."
          },
          {
            speaker: "Personne B",
            side: "b",
            fr: "« Pas de souci, je signe doucement. »",
            lsf: "PROBLÈME + AUCUN + MOI + SIGNER + DOUCEMENT",
            gesture: "Poings qui s'écartent (AUCUN PROBLÈME), puis rotation calme et ample des deux mains devant soi."
          }
        ]
      }
    };

    const convStage = document.getElementById('conv-stage');
    const convTabBtns = document.querySelectorAll('.conv-tab-btn');

    function renderConversation(key) {
      const conv = conversationsData[key];
      if (!conv) return;
      convStage.innerHTML = \`
        <div class="conv-meta">
          <span class="conv-context">\${conv.context}</span>
          <span class="conv-keytip">\${conv.keytip}</span>
        </div>
        <div class="dialogue-list">
          \${conv.turns.map(t => \`
            <div class="dialogue-turn speaker-\${t.side}">
              <div class="speaker-label">\${t.speaker}</div>
              <div>
                <div class="turn-fr">\${t.fr}</div>
                <div class="turn-lsf-order">Ordre LSF : \${t.lsf}</div>
                <p class="turn-gesture">\${t.gesture}</p>
              </div>
            </div>
          \`).join('')}
        </div>
      \`;
    }

    convTabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        convTabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderConversation(btn.dataset.conv);
      });
    });

    renderConversation('accueil');

    const signsData = [
      { word: "Bonjour", category: "salutations", desc: "Main plate, doigts joints, bout des doigts posé sur le menton puis s'avançant vers l'interlocuteur.", param: "Emplacement : Menton" },
      { word: "Merci", category: "salutations", desc: "Même geste que Bonjour mais accompagné d'un léger hochement de tête et d'un sourire.", param: "Expression : Sourire" },
      { word: "S'il te plaît", category: "salutations", desc: "Les deux mains jointes paume contre paume devant la poitrine, avec un léger mouvement vers l'avant.", param: "Configuration : Mains plates" },
      { word: "Ça va ?", category: "salutations", desc: "Les deux poings fermés, pouces levés vers le haut, avec un léger mouvement ascendant et les sourcils levés.", param: "Sourcils : Levés (oui/non)" },
      { word: "Café", category: "quotidien", desc: "Main faible en poing fermé, main forte au-dessus mimant le mouvement de tourner un moulin à café.", param: "Mouvement : Circulaire" },
      { word: "Comprendre", category: "quotidien", desc: "Main ouverte près de la tempe qui se referme en poing tout en accompagnant d'un hochement de tête.", param: "Emplacement : Tempe" },
      { word: "Apprendre", category: "quotidien", desc: "Main ouverte devant soi qui se referme vers le front, comme pour saisir une connaissance.", param: "Mouvement : Vers soi" },
      { word: "Pourquoi ?", category: "questions", desc: "Index tendu posé sur la joue qui pivote vers l'avant, accompagné des sourcils froncés.", param: "Sourcils : Froncés" },
      { word: "Où ?", category: "questions", desc: "Les deux mains ouvertes paumes vers le haut effectuant un petit balancement latéral, sourcils froncés.", param: "Sourcils : Froncés" }
    ];

    const lexiconGrid = document.getElementById('lexicon-grid');
    const filterBtns = document.querySelectorAll('.filter-btn');

    function renderSigns(filter) {
      const items = filter === 'all' ? signsData : signsData.filter(s => s.category === filter);
      lexiconGrid.innerHTML = items.map(s => \`
        <article class="sign-card">
          <div class="sign-card-top">
            <span class="sign-word">\${s.word}</span>
            <span class="sign-cat">\${s.category}</span>
          </div>
          <p class="sign-desc">\${s.desc}</p>
          <span class="sign-param">\${s.param}</span>
        </article>
      \`).join('');
    }

    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderSigns(btn.dataset.filter);
      });
    });

    renderSigns('all');

    const alphabetDescriptions = {
      A: "Poing fermé, pouce collé sur le côté de l'index.",
      B: "Main plate verticale, quatre doigts serrés vers le haut, pouce replié sur la paume.",
      C: "Main courbée en forme de C, pouce opposé aux autres doigts.",
      D: "Index pointé vers le haut, pouce et autres doigts forment un cercle.",
      E: "Doigts repliés vers la paume en griffe serrée, pouce replié dessous.",
      F: "Pouce et index se touchent en cercle, les trois autres doigts sont levés.",
      G: "Poing fermé, index et pouce tendus horizontalement parallèles.",
      H: "Index et majeur tendus horizontalement ensemble, pouce replié.",
      I: "Poing fermé, auriculaire (petit doigt) levé verticalement.",
      J: "Même position que le I, en dessinant un J dans l'air avec l'auriculaire.",
      K: "Index et majeur levés en V, pouce posé entre les deux doigts.",
      L: "Index levé verticalement et pouce tendu à angle droit formant un L.",
      M: "Trois doigts (index, majeur, annulaire) rabattus vers le bas sur le pouce.",
      N: "Deux doigts (index et majeur) rabattus vers le bas sur le pouce.",
      O: "Tous les doigts rejoignent le pouce pour former un rond fermé.",
      P: "Comme le K, mais orienté vers le bas.",
      Q: "Comme le G, mais pointé vers le bas.",
      R: "Index et majeur levés et croisés l'un sur l'autre.",
      S: "Poing fermé, pouce replié devant les autres doigts.",
      T: "Index replié sur le pouce, autres doigts fermés.",
      U: "Index et majeur levés et serrés ensemble verticalement.",
      V: "Index et majeur levés et écartés en V.",
      W: "Index, majeur et annulaire levés et écartés.",
      X: "Index replié en crochet, autres doigts fermés.",
      Y: "Poing fermé, pouce et auriculaire tendus de chaque côté.",
      Z: "Index tendu qui trace un Z dans l'espace."
    };

    const alphabetStrip = document.getElementById('alphabet-strip');
    const letterDetail = document.getElementById('letter-detail');
    const spellInput = document.getElementById('spell-input');

    Object.keys(alphabetDescriptions).forEach(letter => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'letter-btn';
      btn.textContent = letter;
      btn.addEventListener('click', () => {
        document.querySelectorAll('.letter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        letterDetail.innerHTML = \`<strong>Lettre \${letter} :</strong> \${alphabetDescriptions[letter]}\`;
      });
      alphabetStrip.appendChild(btn);
    });

    spellInput.addEventListener('input', (e) => {
      const cleaned = e.target.value.toUpperCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^A-Z]/g, '');
      document.querySelectorAll('.letter-btn').forEach(b => {
        b.classList.toggle('active', cleaned.includes(b.textContent));
      });
      if (!cleaned) {
        letterDetail.textContent = "Sélectionnez une lettre ou saisissez un prénom pour afficher la configuration de la main.";
        return;
      }
      const steps = cleaned.split('').map(ch => \`<strong>\${ch}</strong> (\${alphabetDescriptions[ch]})\`).join(' &rarr; ');
      letterDetail.innerHTML = \`Épellation : \${steps}\`;
    });

    const popupBanner = document.getElementById('live-popup-banner');
    const popupBadge = document.getElementById('live-popup-badge');
    const popupTitle = document.getElementById('live-popup-title');
    const popupBody = document.getElementById('live-popup-body');
    const popupClose = document.getElementById('live-popup-close');

    let currentPopupId = null;
    let lastDismissedPopupId = null;

    function showLivePopup(payload) {
      if (!payload || !payload.message) return;
      currentPopupId = payload.id || null;
      popupBadge.textContent = payload.badge || 'Annonce';
      popupTitle.textContent = payload.title || '';
      popupBody.textContent = payload.message;
      popupBanner.classList.add('visible');
    }

    function closeLivePopup() {
      if (currentPopupId) lastDismissedPopupId = currentPopupId;
      popupBanner.classList.remove('visible');
    }

    popupClose.addEventListener('click', closeLivePopup);

    async function pollLivePopup() {
      try {
        const response = await fetch('/api/popup', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();

        if (data && data.active && data.message) {
          if (data.id !== lastDismissedPopupId) {
            showLivePopup(data);
          }
        } else {
          popupBanner.classList.remove('visible');
        }
      } catch (e) {}
    }

    pollLivePopup();
    setInterval(pollLivePopup, 10000);
  </script>
</body>
</html>\`;
`;
