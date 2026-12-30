/* AOL — tempo real do painel nas páginas SPA (home, novidades, eventos,
   dev, suporte, equipe, classes, mapas, dungeons, download, faq,
   youtubers, apoiadores): a bolinha de status e a manutenção refletem
   o painel em até 5s (ou na hora, via BroadcastChannel), sem refresh.
   O conteúdo em si atualiza pelo refetch de 5s do app React. */
(function () {
  var SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  var headers = { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY };

  function isStaff() {
    try {
      if (sessionStorage.getItem("aol-maintenance-bypass") === "1") return true;
      var raw = localStorage.getItem("aol-admin-session");
      if (!raw) return false;
      var s = JSON.parse(raw);
      return !!(s && s.access_token && s.expires_at && s.expires_at > Date.now());
    } catch (e) { return false; }
  }

  function paintStatus(status, label) {
    document.querySelectorAll(".a2-server-ball").forEach(function (ball) {
      ball.setAttribute("data-status", status);
      ball.setAttribute("title", label);
      ball.setAttribute("aria-label", "Status do servidor: " + label);
      var el = ball.querySelector(".a2-server-label");
      if (el) el.textContent = label;
    });
  }

  function conferir() {
    fetch(SUPABASE_URL + "/rest/v1/site_settings?select=game_status,game_status_label&id=eq.main",
      { headers: headers, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        var s = rows && rows[0];
        if (!s) return;
        var status = s.game_status === "offline" ? "offline"
          : s.game_status === "maintenance" ? "maintenance" : "online";
        var label = s.game_status_label ||
          (status === "online" ? "Server On" : status === "offline" ? "Server Off" : "Manutenção");
        paintStatus(status, label);
      }).catch(function () { /* mantém o que está na tela */ });

    fetch(SUPABASE_URL + "/rest/v1/site_content?select=data&key=eq.manutencao",
      { headers: headers, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        var d = rows && rows[0] && rows[0].data;
        if (d && d.enabled === true && !isStaff() &&
            location.pathname !== "/manutencao") {
          location.replace("/manutencao");
        }
      }).catch(function () { /* falha aberta: site não trava */ });
  }

  conferir();
  setInterval(function () { if (!document.hidden) conferir(); }, 5000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) conferir();
  });
  window.addEventListener("focus", conferir);
  window.addEventListener("pageshow", conferir);
  try {
    new BroadcastChannel("aol-site").onmessage = conferir;
  } catch (e) { /* vale a checagem de 5s */ }
})();
