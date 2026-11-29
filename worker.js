export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. API Popup
    if (url.pathname === "/api/popup") {
      if (request.method === "GET") {
        const data = await env.POPUP_KV.get("active_popup");
        return new Response(data || JSON.stringify({ active: false }), {
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
        });
      }

      if (request.method === "POST") {
        const auth = request.headers.get("X-Admin-Password");
        if (!auth || auth !== env.ADMIN_PASSWORD) {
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

    // 3. Site principal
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
  <title>Diffusion — Ensemble en Signes Comminges</title>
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
  <input type="text" id="title" placeholder="Ex. Café Signes en cours" />

  <label for="message">Message</label>
  <textarea id="message" placeholder="Écrivez votre message..."></textarea>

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
        status.textContent = "Veuillez saisir le mot de passe.";
        status.style.color = "#C81D25";
        return;
      }
      status.textContent = "Envoi...";
      try {
        const res = await fetch('/api/popup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Password': password },
          body: JSON.stringify({
            active,
            badge: document.getElementById('badge').value.trim(),
            title: document.getElementById('title').value.trim(),
            message: document.getElementById('message').value.trim()
          })
        });
        const data = await res.json();
        if (!res.ok) {
          status.textContent = data.error || "Erreur.";
          status.style.color = "#C81D25";
          return;
        }
        status.textContent = active ? "Popup publié !" : "Popup retiré.";
        status.style.color = "#0F2342";
      } catch (e) {
        status.textContent = "Erreur réseau.";
        status.style.color = "#C81D25";
      }
    }
  </script>
</body>
</html>`;

const SITE_HTML = \`<!-- Votre code HTML principal ici -->\`;
