/* LEONIDA Map-Core-Datenbrücke für Atlas 2D / 3D Explorer.
   Lädt dieselbe Datenbasis wie Ingame/GTA-V-Style von der eigenen Domain
   (/api/map-core: 403 Katalog, 374 Marker, 29 ohne Position) und teilt den
   Found-State über localStorage "leonida-progress" mit der Hauptseite.
   Keine externen Requests. */
(function () {
  var FOUND_KEY = "leonida-progress";
  function readFound() {
    try { return JSON.parse(localStorage.getItem(FOUND_KEY) || "{}") || {}; }
    catch (e) { return {}; }
  }
  function writeFound(found) {
    try { localStorage.setItem(FOUND_KEY, JSON.stringify(found)); } catch (e) {}
  }
  var panel = document.createElement("section");
  panel.id = "leonida-bridge";
  panel.setAttribute("aria-label", "LEONIDA Fundorte");
  panel.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:9999;max-width:min(360px,92vw);max-height:60vh;overflow:auto;background:rgba(10,18,28,.94);color:#eaf6ff;border:1px solid #ff4fa3;border-radius:14px;padding:12px 14px;font:14px/1.45 system-ui,sans-serif;box-shadow:0 10px 32px rgba(0,0,0,.45)";
  panel.innerHTML = "<strong>LEONIDA Fundorte</strong><div data-role='stats'>Lade Map-Core-Daten …</div>" +
    "<input data-role='search' type='search' placeholder='Fundort suchen …' style='width:100%;margin:8px 0;padding:8px;border-radius:8px;border:1px solid #335;background:#0d1b29;color:#eaf6ff'>" +
    "<div data-role='list'></div>" +
    "<div style='margin-top:8px'><a href='/' style='color:#7ee2c0'>← Zurück zu LEONIDA 100%</a></div>";
  document.body.appendChild(panel);
  var statsEl = panel.querySelector("[data-role='stats']");
  var listEl = panel.querySelector("[data-role='list']");
  var searchEl = panel.querySelector("[data-role='search']");
  var entries = [];
  function render() {
    var found = readFound();
    var q = (searchEl.value || "").trim().toLowerCase();
    var foundCount = entries.filter(function (e) { return found[e.id]; }).length;
    statsEl.textContent = entries.length + " Marker mit belegter Koordinate · " + foundCount + " gefunden · gleiche Datenbasis wie Ingame 2D";
    var shown = entries.filter(function (e) {
      return !q || (e.title + " " + e.region + " " + e.category).toLowerCase().indexOf(q) !== -1;
    }).slice(0, 30);
    listEl.innerHTML = shown.map(function (e) {
      var done = !!found[e.id];
      return "<div style='display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #234'>" +
        "<button data-toggle='" + e.id + "' style='flex:none;padding:4px 8px;border-radius:8px;border:1px solid #ff4fa3;background:" + (done ? "#1d7a5f" : "transparent") + ";color:#fff'>" + (done ? "✓" : "○") + "</button>" +
        "<span>" + e.title + "<br><small style='opacity:.75'>" + e.region + (e.warning ? " · Warnung" : "") + "</small></span></div>";
    }).join("") || "<p>Keine Treffer.</p>";
    listEl.querySelectorAll("[data-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var foundNow = readFound();
        var id = btn.getAttribute("data-toggle");
        if (foundNow[id]) delete foundNow[id]; else foundNow[id] = true;
        writeFound(foundNow);
        render();
      });
    });
  }
  searchEl.addEventListener("input", render);
  fetch("/api/map-core", { credentials: "same-origin" })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      entries = data.entries || [];
      window.__LEONIDA_MAP_CORE__ = data;
      render();
    })
    .catch(function () { statsEl.textContent = "Map-Core-Daten konnten nicht geladen werden."; });
})();
