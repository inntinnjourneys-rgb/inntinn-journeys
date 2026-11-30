/* =====================================================================
   Inntinn Journeys — content loader
   ---------------------------------------------------------------------
   The page ships with empty COUNTRY, GUIDES and PROPERTIES objects.
   This script fills them from /content/**.json, which is exactly what
   the CMS writes, then draws the map pins and the list view and lets
   the rest of the page carry on as normal.

   Add nothing to the page but one line, after the main script:
       <script src="/js/content-loader.js"></script>
   ===================================================================== */
(function () {
  var REGION_ORDER = ["South Asia", "The Himalaya", "Southeast Asia",
                      "Europe", "Africa & the Indian Ocean", "The Americas"];
  var W = 2000, LAT_TOP = 84, LAT_BOT = -56, H = 777.8;

  function project(lat, lon) {
    return {
      x: Math.round(((lon + 180) / 360 * W) * 10) / 10,
      y: Math.round(((LAT_TOP - lat) / (LAT_TOP - LAT_BOT) * H) * 10) / 10
    };
  }
  function esc(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function getJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }
  function loadFolder(dir) {
    // The index lives outside the collection folder on purpose: Decap treats
    // every .json inside a folder collection as an entry, and an index file
    // in there shows up as a broken record in the editor.
    return getJSON("/content/_index/" + dir + ".json").then(function (names) {
      return Promise.all(names.map(function (n) {
        return getJSON("/content/" + dir + "/" + n + ".json").catch(function (e) {
          console.warn("skipped", dir, n, e.message);
          return null;
        });
      }));
    });
  }

  function drawPins() {
    var layer = document.getElementById("pinLayer");
    if (!layer) return;
    layer.innerHTML = Object.keys(COUNTRY).map(function (k) {
      var c = COUNTRY[k];
      if (typeof c.lat !== "number" || typeof c.lon !== "number") return "";
      var p = project(c.lat, c.lon);
      return '<g class="pin" data-c="' + esc(k) + '" tabindex="0" role="button" aria-label="' +
        esc(c.name) + '">' +
        '<circle cx="' + p.x + '" cy="' + p.y + '" r="7"></circle>' +
        '<text x="' + p.x + '" y="' + (p.y - 15) + '" text-anchor="middle">' +
        esc(c.name) + "</text></g>";
    }).join("");
    layer.querySelectorAll(".pin").forEach(function (g) {
      g.addEventListener("click", function () { openCountry(g.dataset.c); });
      g.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCountry(g.dataset.c); }
      });
    });
  }

  function drawList() {
    var el = document.getElementById("mvlist");
    if (!el) return;
    var byRegion = {};
    Object.keys(COUNTRY).forEach(function (k) {
      var r = COUNTRY[k].region || "Elsewhere";
      (byRegion[r] = byRegion[r] || []).push(k);
    });
    var regions = REGION_ORDER.filter(function (r) { return byRegion[r]; })
      .concat(Object.keys(byRegion).filter(function (r) { return REGION_ORDER.indexOf(r) < 0; }));
    el.innerHTML = regions.map(function (r) {
      return '<div class="mv-group"><h4>' + esc(r) + "</h4>" +
        byRegion[r].map(function (k) {
          return '<a href="#" data-c="' + esc(k) + '">' + esc(COUNTRY[k].name) +
                 '<span class="chev">&#8250;</span></a>';
        }).join("") + "</div>";
    }).join("");
    el.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); openCountry(a.dataset.c); });
    });
  }

  /* The footer is cloned into every overlay by the main script, and the
     overlays sit EARLIER in the document than the real footer. So a plain
     document.querySelector(".foot-desk") returns a hidden clone, and the
     visible footer never updates — which is why Site edits appeared to do
     nothing. Apply to every footer instead. */
  function eachFooter(fn) {
    var footers = document.querySelectorAll("footer");
    if (!footers.length) return;
    Array.prototype.forEach.call(footers, fn);
  }

  function applyRegions(home, headers, more) {
    if (!window.CMSRender || (!home && !headers)) return;
    var now = CMSRender.hash(home, headers, more);
    if (document.documentElement.getAttribute("data-cms-hash") === now) return;
    var map = CMSRender.regions(home, headers, more);
    document.querySelectorAll("[data-cms]").forEach(function (el) {
      var k = el.getAttribute("data-cms");
      if (Object.prototype.hasOwnProperty.call(map, k)) el.innerHTML = map[k];
    });
    if (home && home.seo) {
      if (home.seo.title) document.title = home.seo.title;
      var d = document.querySelector('meta[name="description"]');
      if (d && home.seo.description) d.setAttribute("content", home.seo.description);
    }
    document.documentElement.setAttribute("data-cms-hash", now);
    if (typeof tickDesks === "function") tickDesks();
  }

  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  ready(function () {
    Promise.all([
      loadFolder("countries"),
      loadFolder("guides"),
      loadFolder("properties"),
      getJSON("/content/pages/desks.json").catch(function () { return null; }),
      getJSON("/content/pages/contact.json").catch(function () { return null; }),
      loadFolder("legal").catch(function () { return []; }),
      // The three newer collections fail soft: a missing folder must never
      // take the destinations down with it.
      loadFolder("journeys").catch(function () { return []; }),
      loadFolder("exclusives").catch(function () { return []; }),
      loadFolder("journal").catch(function () { return []; }),
      loadFolder("about").catch(function () { return []; }),
      loadFolder("testimonials").catch(function () { return []; }),
      getJSON("/content/pages/home.json").catch(function () { return null; }),
      getJSON("/content/pages/headers.json").catch(function () { return null; })
    ]).then(function (res) {
      var home = res[11], headers = res[12];
      // Headers and contact first: the menus and page builders read them.
      if (typeof HEADERS === "object" && headers) {
        Object.keys(headers).forEach(function (k) { HEADERS[k] = headers[k]; });
      }
      if (typeof CONTACT === "object" && res[4]) {
        Object.keys(res[4]).forEach(function (k) { CONTACT[k] = res[4][k]; });
      }
      applyRegions(home, headers, {
        journeys: (res[6] || []).filter(Boolean),
        contact: res[4] || null,
        desks: (res[3] && res[3].desks) || null
      });
      var countries = res[0].filter(Boolean),
          guides    = res[1].filter(Boolean),
          props     = res[2].filter(Boolean);

      countries.forEach(function (c) { if (c.key) COUNTRY[c.key] = c; });
      if (typeof COUNTRY_BY_NAME === "object") {
        Object.keys(COUNTRY).forEach(function (k) { COUNTRY_BY_NAME[COUNTRY[k].name] = k; });
      }
      guides.forEach(function (g) {
        (GUIDES[g.countryKey] = GUIDES[g.countryKey] || []).push(g);
      });
      props.forEach(function (p) {
        (PROPERTIES[p.countryKey] = PROPERTIES[p.countryKey] || []).push(p);
      });

      drawPins();
      drawList();
      if (typeof LEGAL === "object") {
        (res[5] || []).filter(Boolean).forEach(function (d) { if (d.slug) LEGAL[d.slug] = d; });
      }
      if (typeof ABOUT === "object") {
        (res[9] || []).filter(Boolean).forEach(function (a) { if (a.key) ABOUT[a.key] = a; });
      }
      if (typeof TESTIMONIALS === "object") {
        (res[10] || []).filter(Boolean).forEach(function (t) { TESTIMONIALS.push(t); });
      }

      if (typeof JOURNEYS === "object") {
        (res[6] || []).filter(Boolean).forEach(function (j) { if (j.key) JOURNEYS[j.key] = j; });
      }
      if (typeof EXCLUSIVES === "object") {
        (res[7] || []).filter(Boolean).forEach(function (x) { if (x.key) EXCLUSIVES[x.key] = x; });
      }
      if (typeof JOURNAL === "object") {
        (res[8] || []).filter(Boolean).forEach(function (a) { if (a.slug) JOURNAL.push(a); });
      }
      if (typeof rebuildMenus === "function") rebuildMenus();
      if (typeof wireHomeJourneys === "function") wireHomeJourneys();
      document.documentElement.setAttribute("data-content", "ready");
    }).catch(function (e) {
      console.error("Content failed to load:", e);
      document.documentElement.setAttribute("data-content", "failed");
    });
  });
})();
