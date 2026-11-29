import rawPassword from './admin-boardcast-password.txt';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const ADMIN_PASSWORD = rawPassword.trim();

    // 1. API : Gestion des popups, des rechargements et des réponses
    if (url.pathname === "/api/popup") {
      if (request.method === "GET") {
        const data = await env.POPUP_KV.get("active_popup");
        return new Response(data || JSON.stringify({ active: false }), {
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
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
          badge: body.badge || "Annonce",
          title: body.title || "",
          message: body.message || "",
          reload: !!body.reload,
          isQuestion: !!body.isQuestion
        };

        await env.POPUP_KV.put("active_popup", JSON.stringify(payload));
        return new Response(JSON.stringify({ ok: true, data: payload }), {
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    // 2. API pour recevoir les réponses des visiteurs
    if (url.pathname === "/api/answer" && request.method === "POST") {
      const body = await request.json();
      const answerRecord = {
        id: Date.now().toString(),
        answer: body.answer || "",
        time: new Date().toLocaleTimeString('fr-FR')
      };
      
      // On récupère la liste des réponses existantes et on ajoute la nouvelle
      let answers = JSON.parse(await env.POPUP_KV.get("popup_answers") || "[]");
      answers.unshift(answerRecord); // Plus récent en premier
      if (answers.length > 50) answers = answers.slice(0, 50); // Garder les 50 dernières
      
      await env.POPUP_KV.put("popup_answers", JSON.stringify(answers));
      return new Response(JSON.stringify({ ok: true }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    // 3. API pour que le panel admin consulte les réponses en direct
    if (url.pathname === "/api/get-answers") {
      const auth = request.headers.get("X-Admin-Password");
      if (!auth || auth !== ADMIN_PASSWORD) {
        return new Response(JSON.stringify({ error: "Non autorisé" }), { status: 401 });
      }
      const answers = await env.POPUP_KV.get("popup_answers") || "[]";
      return new Response(answers, { headers: { "Content-Type": "application/json" } });
    }

    // 4. Page d'administration
    if (url.pathname === "/admin-boardcast" || url.pathname === "/admin-boardcast/") {
      return new Response(ADMIN_HTML, {
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }

    // 5. Site principal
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
  <title>Administration & Diffusion — Ensemble en Signes Comminges</title>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Inter', sans-serif; background: #FAF9F6; color: #0F2342; max-width: 650px; margin: 3rem auto; padding: 0 1.5rem; }
    h1 { font-family: 'Instrument Serif', serif; font-size: 2.4rem; font-weight: 400; margin-bottom: 0.25rem; }
    .sub { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.14em; color: #526075; margin-bottom: 2rem; }
    .card { background: #FFFFFF; border: 1px solid #0F2342; padding: 1.5rem; margin-bottom: 1.5rem; }
    label { display: block; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; margin: 1rem 0 0.4rem; }
    input, textarea { width: 100%; box-sizing: border-box; padding: 0.75rem; border: 1px solid #0F2342; background: #FFFFFF; color: #0F2342; font-family: inherit; font-size: 0.95rem; }
    textarea { min-height: 90px; resize: vertical; }
    .checkbox-wrap { display: flex; align-items: center; gap: 0.5rem; margin-top: 1rem; font-size: 0.85rem; font-weight: 500; cursor: pointer; }
    .checkbox-wrap input { width: auto; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1.5rem; }
    button { flex: 1; padding: 0.85rem 1rem; font-size: 0.78rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; cursor: pointer; border: 1px solid #0F2342; }
    .btn-pub { background: #0F2342; color: #FAF9F6; }
    .btn-pub:hover { background: #C81D25; border-color: #C81D25; }
    .btn-stop { background: transparent; color: #0F2342; }
    .btn-stop:hover { background: #F4B400; }
    .btn-reload { background: #C81D25; color: #FAF9F6; border-color: #C81D25; }
    #status { margin-top: 1rem; font-size: 0.85rem; min-height: 1.4rem; }
    .answers-box { background: #F3F1EC; padding: 1rem; max-height: 200px; overflow-y: auto; font-size: 0.85rem; border: 1px solid #0F2342; }
    .answer-item { padding: 0.35rem 0; border-bottom: 1px solid rgba(15,35,66,0.1); display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <h1>Panneau d'administration</h1>
  <div class="sub">Ensemble en Signes Comminges — Saint-Gaudens</div>

  <div class="card">
    <label for="pwd">Mot de passe administrateur</label>
    <input type="password" id="pwd" placeholder="Entrez le mot de passe" />

    <label for="badge">Étiquette</label>
    <input type="text" id="badge" value="En direct" />

    <label for="title">Titre de l'annonce / Question</label>
    <input type="text" id="title" placeholder="Ex. Êtes-vous présent au Café Signes ?" />

    <label for="message">Message complémentaire</label>
    <textarea id="message" placeholder="Détails de l'annonce ou instructions..."></textarea>

    <label class="checkbox-wrap">
      <input type="type" type="checkbox" id="isQuestion" /> Transformer en question interactive (boutons Oui / Non)
    </label>

    <div class="actions">
      <button class="btn-pub" onclick="sendPopup(true)">Diffuser le message</button>
      <button class="btn-reload" onclick="sendPopup(true, true)">Mettre à jour & Forcer le rechargement</button>
      <button class="btn-stop" onclick="sendPopup(false)">Masquer</button>
    </div>
    <div id="status"></div>
  </div>

  <div class="card">
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
      <h3 style="font-size: 1rem; font-weight: 600;">Retours des visiteurs en direct</h3>
      <button onclick="fetchAnswers()" style="flex:0; padding: 0.3rem 0.6rem; font-size:0.7rem;">Rafraîchir</button>
    </div>
    <div class="answers-box" id="answers-list">Aucun retour pour le moment.</div>
  </div>

  <script>
    async function sendPopup(active, forceReload = false) {
      const status = document.getElementById('status');
      const password = document.getElementById('pwd').value.trim();
      if (!password) { status.textContent = "Veuillez saisir le mot de passe."; status.style.color = "#C81D25"; return; }

      try {
        const res = await fetch('/api/popup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Password': password },
          body: JSON.stringify({
            active,
            badge: document.getElementById('badge').value.trim(),
            title: document.getElementById('title').value.trim(),
            message: document.getElementById('message').value.trim(),
            reload: forceReload,
            isQuestion: document.getElementById('isQuestion').checked
          })
        });
        const data = await res.json();
        if (!res.ok) { status.textContent = data.error || "Erreur."; status.style.color = "#C81D25"; return; }
        status.textContent = forceReload ? "Mise à jour envoyée : tous les navigateurs vont recharger." : (active ? "Popup publié !" : "Popup masqué.");
        status.style.color = "#0F2342";
      } catch (e) { status.textContent = "Erreur réseau."; status.style.color = "#C81D25"; }
    }

    async function fetchAnswers() {
      const password = document.getElementById('pwd').value.trim();
      if (!password) return;
      try {
        const res = await fetch('/api/get-answers', {
          headers: { 'X-Admin-Password': password }
        });
        if (!res.ok) return;
        const data = await res.json();
        const box = document.getElementById('answers-list');
        if (data.length === 0) { box.innerHTML = "Aucun retour pour le moment."; return; }
        box.innerHTML = data.map(a => \`<div class="answer-item"><span><strong>\${a.answer}</strong></span><span style="color:#526075;">\${a.time}</span></div>\`).join('');
      } catch(e) {}
    }

    setInterval(fetchAnswers, 5000);
  </script>
</body>
</html>`;

const SITE_HTML = `<!DOCTYPE html>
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
      --bg: #FAF9F6; --surface: #FFFFFF; --surface-alt: #F3F1EC;
      --navy: #0F2342; --red: #C81D25; --yellow: #F4B400;
      --ink: #0F2342; --muted: #526075; --border: rgba(15, 35, 66, 0.16);
      --border-strong: #0F2342; --tag-bg: rgba(15, 35, 66, 0.05);
      --btn-primary-bg: #0F2342; --btn-primary-fg: #FAF9F6;
    }
    [data-theme="dark"] {
      --bg: #081221; --surface: #0D1B30; --surface-alt: #12233D;
      --navy: #E8EDF5; --red: #E63946; --yellow: #F4B400;
      --ink: #F1F5F9; --muted: #94A3B8; --border: rgba(232, 237, 245, 0.16);
      --border-strong: rgba(232, 237, 245, 0.45); --tag-bg: rgba(232, 237, 245, 0.08);
      --btn-primary-bg: #F4B400; --btn-primary-fg: #081221;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body { background-color: var(--bg); color: var(--ink); font-family: 'Inter', sans-serif; line-height: 1.55; min-height: 100vh; display: flex; flex-direction: column; }
    .tricolor-rule { display: grid; grid-template-columns: 72% 18% 10%; height: 4px; width: 100%; }
    .tricolor-rule span:nth-child(1) { background: #0F2342; }
    .tricolor-rule span:nth-child(2) { background: var(--red); }
    .tricolor-rule span:nth-child(3) { background: var(--yellow); }
    .container { width: 100%; max-width: 960px; margin: 0 auto; padding: 0 2rem; }
    header.topbar { padding: 1.5rem 0; border-bottom: 1px solid var(--border); }
    .topbar-inner { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
    .brand-meta { display: flex; align-items: center; gap: 0.75rem; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: var(--navy); }
    .dot-accent { width: 7px; height: 7px; background-color: var(--red); display: inline-block; }
    .nav-actions { display: flex; align-items: center; gap: 1.25rem; }
    nav.top-nav { display: flex; gap: 1.25rem; }
    nav.top-nav a { font-size: 0.78rem; font-weight: 500; color: var(--muted); text-decoration: none; }
    nav.top-nav a:hover { color: var(--navy); }
    .theme-toggle { background: transparent; border: 1px solid var(--border-strong); color: var(--navy); padding: 0.35rem 0.65rem; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; cursor: pointer; }
    .hero { padding: 4.5rem 0 3.5rem; border-bottom: 1px solid var(--border); }
    .hero-eyebrow { font-size: 0.75rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: var(--red); margin-bottom: 1.25rem; }
    h1 { font-family: 'Instrument Serif', Georgia, serif; font-weight: 400; font-size: clamp(2.8rem, 6.5vw, 4.8rem); line-height: 1.03; color: var(--navy); margin-bottom: 1.75rem; }
    .hero-facts { display: flex; gap: 1.75rem; font-size: 0.9rem; }
    .hero-fact-item { display: flex; align-items: center; gap: 0.5rem; font-weight: 500; }
    .pill-yellow { width: 8px; height: 8px; background: var(--yellow); display: inline-block; }
    section.editorial-section { padding: 4rem 0; border-bottom: 1px solid var(--border); }
    .section-header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2.25rem; }
    .section-index { font-size: 0.72rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: var(--red); display: block; margin-bottom: 0.35rem; }
    h2 { font-family: 'Instrument Serif', Georgia, serif; font-weight: 400; font-size: clamp(2rem, 4vw, 2.75rem); color: var(--navy); }
    .section-note { font-size: 0.85rem; color: var(--muted); max-width: 42ch; }
    .tips-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); border-top: 1px solid var(--border); border-left: 1px solid var(--border); }
    .tip-card { padding: 1.75rem; border-right: 1px solid var(--border); border-bottom: 1px solid var(--border); background: var(--surface); }
    .tip-num { font-size: 0.72rem; font-weight: 600; padding: 0.15rem 0.45rem; background: var(--yellow); margin-bottom: 0.9rem; display: inline-block; color: #081221; }
    .tip-card h3 { font-size: 1rem; font-weight: 600; color: var(--navy); margin-bottom: 0.5rem; }
    .tip-card p { font-size: 0.88rem; color: var(--muted); }
    .conv-tabs { display: flex; gap: 0.5rem; margin-bottom: 1.5rem; }
    .conv-tab-btn { background: transparent; border: 1px solid var(--border); color: var(--muted); padding: 0.5rem 0.95rem; font-size: 0.78rem; cursor: pointer; }
    .conv-tab-btn.active { background: var(--btn-primary-bg); color: var(--btn-primary-fg); border-color: var(--btn-primary-bg); font-weight: 600; }
    .conv-stage { background: var(--surface); border: 1px solid var(--border); padding: 1.75rem; }
    .conv-meta { display: flex; justify-content: space-between; padding-bottom: 1.1rem; margin-bottom: 1.35rem; border-bottom: 1px solid var(--border); font-size: 0.72rem; font-weight: 600; text-transform: uppercase; color: var(--red); }
    .dialogue-list { display: flex; flex-direction: column; gap: 1rem; }
    .dialogue-turn { display: grid; grid-template-columns: 95px 1fr; gap: 1rem; padding: 1rem 1.15rem; background: var(--surface-alt); border-left: 3px solid var(--navy); }
    .dialogue-turn.speaker-b { border-left-color: var(--red); }
    .speaker-label { font-size: 0.72rem; font-weight: 600; text-transform: uppercase; color: var(--navy); }
    .turn-fr { font-size: 0.95rem; font-weight: 600; color: var(--navy); margin-bottom: 0.35rem; }
    .turn-lsf-order { display: inline-block; font-size: 0.75rem; font-weight: 600; color: var(--navy); background: var(--tag-bg); padding: 0.2rem 0.55rem; margin-bottom: 0.4rem; }
    .turn-gesture { font-size: 0.84rem; color: var(--muted); }
    .culture-list { border-top: 1px solid var(--border); }
    .culture-row { display: grid; grid-template-columns: 220px 1fr; gap: 1.5rem; padding: 1.5rem 0; border-bottom: 1px solid var(--border); }
    .culture-term { font-weight: 600; font-size: 0.95rem; color: var(--navy); }
    .culture-def { font-size: 0.9rem; color: var(--muted); }
    footer { margin-top: auto; padding: 2.5rem 0; font-size: 0.78rem; color: var(--muted); border-top: 1px solid var(--border); }
    .footer-inner { display: flex; justify-content: space-between; }
    .beta-floating { position: fixed; right: 1.5rem; bottom: 1.5rem; z-index: 9999; display: inline-flex; align-items: center; gap: 0.6rem; text-decoration: none; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: #FAF9F6; background-color: #0F2342; border: 1px solid #0F2342; padding: 0.72rem 1.2rem; box-shadow: 0 8px 24px rgba(0,0,0,0.22); }
    .beta-hidden { display: none !important; }
    .live-popup-banner { position: fixed; left: 50%; bottom: 1.5rem; transform: translateX(-50%); z-index: 9998; width: calc(100% - 2rem); max-width: 560px; background: var(--surface); border: 1px solid var(--border-strong); border-top: 4px solid var(--red); padding: 1.15rem 1.35rem; box-shadow: 0 12px 32px rgba(0,0,0,0.22); display: none; }
    .live-popup-banner.visible { display: block; }
    .live-popup-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.45rem; }
    .live-popup-badge { font-size: 0.68rem; font-weight: 600; text-transform: uppercase; color: var(--red); }
    .live-popup-close { background: transparent; border: none; color: var(--muted); font-size: 1rem; cursor: pointer; }
    .live-popup-title { font-size: 0.95rem; font-weight: 600; color: var(--navy); margin-bottom: 0.25rem; }
    .live-popup-body { font-size: 0.85rem; color: var(--muted); margin-bottom: 0.75rem; }
    .popup-actions-flex { display: flex; gap: 0.5rem; }
    .popup-btn-ans { flex: 1; padding: 0.5rem; background: var(--navy); color: var(--bg); border: none; font-weight: 600; font-size: 0.8rem; cursor: pointer; }
    .popup-btn-ans:hover { background: var(--red); }
  </style>
</head>
<body>
  <div class="tricolor-rule"><span></span><span></span><span></span></div>
  <header class="topbar">
    <div class="container topbar-inner">
      <div class="brand-meta"><span class="dot-accent"></span><span>Site officiel</span></div>
      <div class="nav-actions">
        <nav class="top-nav">
          <a href="#tips">Tips LSF</a>
          <a href="#conversations">Conversations</a>
          <a href="#culture">Culture Sourde</a>
        </nav>
        <button type="button" id="theme-toggle" class="theme-toggle">Thème</button>
      </div>
    </div>
  </header>
  <main>
    <section class="hero">
      <div class="container">
        <div class="hero-eyebrow">Association &middot; Saint-Gaudens</div>
        <h1>Ensemble en Signes Comminges</h1>
        <div class="hero-facts">
          <span class="hero-fact-item"><span class="pill-yellow"></span>Saint-Gaudens</span>
          <span class="hero-fact-item"><span class="pill-yellow"></span>Cafés signes</span>
        </div>
      </div>
    </section>
    <section id="tips" class="editorial-section">
      <div class="container">
        <div class="section-header">
          <div><span class="section-index">01 &mdash; Bonnes pratiques</span><h2>Tips sur la Langue des Signes Française</h2></div>
          <p class="section-note">Six réflexes essentiels pour établir une communication fluide et respectueuse.</p>
        </div>
        <div class="tips-grid">
          <div class="tip-card"><span class="tip-num">01</span><h3>Capter le regard</h3><p>Ne commencez jamais une phrase sans contact visuel.</p></div>
          <div class="tip-card"><span class="tip-num">02</span><h3>Expression faciale</h3><p>Les sourcils et le regard remplacent l'intonation.</p></div>
          <div class="tip-card"><span class="tip-num">03</span><h3>Ne pas parler en même temps</h3><p>La LSF possède sa propre syntaxe visuelle.</p></div>
          <div class="tip-card"><span class="tip-num">04</span><h3>Éclairage et espace</h3><p>Gardez les mains bien dégagées et visibles.</p></div>
          <div class="tip-card"><span class="tip-num">05</span><h3>Respecter l'espace</h3><p>Ne traversez pas entre deux personnes qui signent.</p></div>
          <div class="tip-card"><span class="tip-num">06</span><h3>Mimer si besoin</h3><p>L'intention prime toujours sur la perfection.</p></div>
        </div>
      </div>
    </section>
    <section id="conversations" class="editorial-section">
      <div class="container">
        <div class="section-header">
          <div><span class="section-index">02 &mdash; Mises en situation</span><h2>Exemples de conversations en LSF</h2></div>
        </div>
        <div class="conv-tabs">
          <button type="button" class="conv-tab-btn active" data-conv="accueil">1. Se saluer</button>
          <button type="button" class="conv-tab-btn" data-conv="cafe">2. Au Café</button>
        </div>
        <div class="conv-stage" id="conv-stage"></div>
      </div>
    </section>
    <section id="culture" class="editorial-section">
      <div class="container">
        <div class="section-header">
          <div><span class="section-index">03 &mdash; Repères</span><h2>Culture Sourde &amp; histoire</h2></div>
        </div>
        <div class="culture-list">
          <div class="culture-row"><div class="culture-term">Une langue à part entière</div><div class="culture-def">Reconnue officiellement par la loi du 11 février 2005.</div></div>
          <div class="culture-row"><div class="culture-term">Le nom-signe</div><div class="culture-def">Attribué au sein de la communauté pour identifier chaque personne.</div></div>
        </div>
      </div>
    </section>
  </main>
  <footer>
    <div class="container footer-inner"><span>Ensemble en Signes Comminges — Saint-Gaudens</span><span>LSF</span></div>
  </footer>
  <div id="live-popup-banner" class="live-popup-banner">
    <div class="live-popup-head"><span class="live-popup-badge" id="live-popup-badge">Annonce</span><button type="button" class="live-popup-close" id="live-popup-close">&times;</button></div>
    <div class="live-popup-title" id="live-popup-title"></div>
    <div class="live-popup-body" id="live-popup-body"></div>
    <div id="popup-actions" class="popup-actions-flex" style="display:none;">
      <button class="popup-btn-ans" onclick="sendAnswer('Oui')">Oui</button>
      <button class="popup-btn-ans" onclick="sendAnswer('Non')">Non</button>
    </div>
  </div>
  <a href="https://ensemble-en-signes.comminges.workers.dev/beta/" id="beta-btn" class="beta-floating beta-hidden">OPEN BETA</a>
  <script>
    const themeToggle = document.getElementById('theme-toggle');
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      document.documentElement.setAttribute('data-theme', current === 'dark' ? 'light' : 'dark');
    });
    const betaBtn = document.getElementById('beta-btn');
    if (localStorage.getItem('esc_beta_unlocked') === 'true') { betaBtn.classList.remove('beta-hidden'); }
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        const vis = betaBtn.classList.toggle('beta-hidden') === false;
        localStorage.setItem('esc_beta_unlocked', vis ? 'true' : 'false');
      }
    });
    const convData = {
      accueil: { context: "Salutations", turns: [{ speaker: "A", side: "a", fr: "Bonjour ! Ça va ?", lsf: "BONJOUR + ÇA-VA ?", gesture: "Main plate au menton puis pouces levés." }, { speaker: "B", side: "b", fr: "Oui, ça va bien !", lsf: "OUI + ÇA-VA", gesture: "Hochement de tête et pouces levés." }] },
      cafe: { context: "Café Signes", turns: [{ speaker: "A", side: "a", fr: "Tu veux un café ?", lsf: "TOI + CAFÉ + VOULOIR ?", gesture: "Mime du moulin à café." }, { speaker: "B", side: "b", fr: "Oui, sans sucre.", lsf: "OUI + CAFÉ + SANS + SUCRE", gesture: "Mains s'écartant." }] }
    };
    const stage = document.getElementById('conv-stage');
    function renderConv(key) {
      const c = convData[key];
      stage.innerHTML = '<div class="conv-meta"><span>' + c.context + '</span></div><div class="dialogue-list">' + c.turns.map(t => '<div class="dialogue-turn speaker-' + t.side + '"><div class="speaker-label">' + t.speaker + '</div><div><div class="turn-fr">' + t.fr + '</div><div class="turn-lsf-order">' + t.lsf + '</div><p class="turn-gesture">' + t.gesture + '</p></div></div>').join('') + '</div>';
    }
    document.querySelectorAll('.conv-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.conv-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderConv(btn.dataset.conv);
      });
    });
    renderConv('accueil');

    let currentPopupId = null;
    async function poll() {
      try {
        const res = await fetch('/api/popup', { cache: 'no-store' });
        const data = await res.json();
        if (data && data.active && data.message) {
          // Si l'admin a demandé un rechargement forcé de la page
          if (data.reload && data.id !== localStorage.getItem('last_reloaded')) {
            localStorage.setItem('last_reloaded', data.id);
            location.reload();
            return;
          }

          document.getElementById('live-popup-badge').textContent = data.badge || 'Annonce';
          document.getElementById('live-popup-title').textContent = data.title || '';
          document.getElementById('live-popup-body').textContent = data.message;
          
          const actionsDiv = document.getElementById('popup-actions');
          if (data.isQuestion) {
            actionsDiv.style.display = 'flex';
          } else {
            actionsDiv.style.display = 'none';
          }

          document.getElementById('live-popup-banner').classList.add('visible');
        } else {
          document.getElementById('live-popup-banner').classList.remove('visible');
        }
      } catch(e) {}
    }

    async function sendAnswer(ans) {
      try {
        await fetch('/api/answer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answer: ans })
        });
        document.getElementById('live-popup-banner').classList.remove('visible');
        alert("Merci pour votre réponse !");
      } catch(e) {}
    }

    document.getElementById('live-popup-close').addEventListener('click', () => {
      document.getElementById('live-popup-banner').classList.remove('visible');
    });
    setInterval(poll, 10000);
    poll();
  </script>
</body>
</html>`;
