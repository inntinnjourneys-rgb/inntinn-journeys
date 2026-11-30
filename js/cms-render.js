/* =====================================================================
   Inntinn Journeys — CMS renderer
   ---------------------------------------------------------------------
   Turns /content/pages/home.json and headers.json into the HTML for
   every marked region of index.html. The same code runs in two places:

     • at build time (tools/build.js, in Node) — so the deployed HTML
       already contains the real content, which search engines and
       link previews need;
     • in the browser (content-loader.js) — so an edit published in the
       CMS shows up even if the build step was skipped.

   Regions in index.html look like:
       <h1 data-cms="hero.heading"><!--cms:hero.heading-->…<!--/cms:hero.heading--></h1>
   Anything between the markers is generated. Never edit it by hand.

   Inline marks editors can use in any text field:
       *italic*   **bold**   [link text](#section)   new line = line break
   ===================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CMSRender = factory();
})(typeof self !== "undefined" ? self : this, function () {

  var UN = "https://images.unsplash.com/";

  function esc(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* Escape first, then allow the three inline marks. Nothing else gets
     through, so an editor cannot break the page with stray HTML. */
  function inline(t) {
    var s = esc(t);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    s = s.replace(/\[([^\]]+)\]\((#[A-Za-z0-9_-]+|https:\/\/[^\s)]+)\)/g, function (m, label, href) {
      var ext = href.charAt(0) !== "#";
      return '<a href="' + href + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ">" + label + "</a>";
    });
    return s.replace(/\n/g, "<br>");
  }

  /* One rule for every image source the site accepts. */
  function img(u, w) {
    if (!u) return "";
    u = String(u);
    if (u.charAt(0) === "/") return u;                                   // CMS upload
    if (u.indexOf("photo-") === 0) return UN + u + "?auto=format&fit=crop&w=" + w + "&q=80";
    if (u.indexOf("images.unsplash.com") > -1) return u.split("?")[0] + "?auto=format&fit=crop&w=" + w + "&q=80";
    if (u.indexOf("squarespace-cdn.com") > -1) return u.split("?")[0] + "?format=" + w + "w";
    if (u.indexOf("images.pexels.com") > -1) return u.split("?")[0] + "?auto=compress&cs=tinysrgb&w=" + w;
    return u;
  }

  function attr(u) { return esc(u).replace(/'/g, "&#39;"); }

  function homeRegions(home) {
    var r = {};
    if (!home) return r;
    var h = home.hero || {};
    var slides = (h.slides || []).filter(Boolean);
    r["hero.slides"] = slides.map(function (u, i) {
      return '<div class="hero-slide' + (i ? "" : " is-on") +
        "\" style=\"background-image:url('" + attr(img(u, 2400)) + "')\"></div>";
    }).join("");
    r["hero.dots"] = slides.map(function (u, i) {
      return '<button type="button" aria-label="Image ' + (i + 1) + '"' +
        (i ? "" : ' aria-current="true"') + ' onclick="heroGo(' + i + ')"></button>';
    }).join("");
    r["hero.heading"] = inline(h.heading);
    r["hero.lede"] = inline(h.lede);
    r["hero.primaryCta"] = esc(h.primaryCta);
    r["hero.secondaryCta"] = esc(h.secondaryCta);
    r["hero.tags"] = (h.tags || []).map(function (t, i) {
      return (i ? '<span class="dot"></span>' : "") + "<span>" + esc(t) + "</span>";
    }).join("");

    (home.pillars || []).forEach(function (p, i) {
      var n = i + 1;
      r["pillar." + n + ".title"] = esc(p.title);
      r["pillar." + n + ".text"] = inline(p.text);
      r["pillar." + n + ".image"] = p.image ?
        '<img src="' + attr(img(p.image, 1200)) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : "";
    });

    var j = home.journeys || {};
    r["journeys.label"] = esc(j.label);
    r["journeys.heading"] = inline(j.heading);
    r["journeys.linkLabel"] = esc(j.linkLabel);

    var ph = home.philosophy || {};
    r["philosophy.label"] = esc(ph.label);
    r["philosophy.heading"] = inline(ph.heading);
    r["philosophy.paras"] = (ph.paras || []).map(function (t) { return "<p>" + inline(t) + "</p>"; }).join("");
    r["philosophy.ctaLabel"] = esc(ph.ctaLabel);
    r["philosophy.image"] = ph.image ?
      '<img src="' + attr(img(ph.image, 1400)) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : "";

    var q = home.quote || {};
    r["quote.text"] = q.text ? "\u201c" + inline(q.text) + "\u201d" : "";
    r["quote.attribution"] = esc(q.attribution);

    var m = home.mark || {};
    r["mark.label"] = esc(m.label);
    r["mark.phrase"] = inline(m.phrase);
    r["mark.story"] = (m.story || []).map(function (t) { return '<p class="mark-story">' + inline(t) + "</p>"; }).join("");
    return r;
  }

  /* The home carousel: journeys ticked "Show on home page", in their set order. */
  function journeyCards(journeys) {
    var feat = (journeys || []).filter(function (j) { return j && j.home; })
      .sort(function (a, b) { return (a.homeOrder || 99) - (b.homeOrder || 99); });
    return feat.map(function (j, i) {
      var n = (i + 1 < 10 ? "0" : "") + (i + 1);
      return '<article class="card reveal in" data-journey="' + esc(j.key) + '" role="link" tabindex="0">' +
        '<div class="media card-media" aria-hidden="true"><img src="' + attr(img(j.img, 1200)) +
        '" alt="" loading="lazy" onerror="this.style.display=\'none\'"></div>' +
        '<div class="num">' + n + "</div><h3>" + esc(j.title) + "</h3><p>" + esc(j.lede) + "</p>" +
        '<span class="card-more">Discover &#8250;</span></article>';
    }).join("");
  }

  /* Footer: contact details, social links, badges, the note under the form,
     the desk clocks and the copyright year. */
  var ICONS = {"instagram": "<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><circle cx=\"17.5\" cy=\"6.5\" r=\".6\" fill=\"currentColor\"/></svg>", "linkedin": "<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\"/><path d=\"M7 10v7M7 7v.01M11 17v-4a2 2 0 0 1 4 0v4\"/></svg>", "facebook": "<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M14 8h2V5h-2a3 3 0 0 0-3 3v2H9v3h2v6h3v-6h2l1-3h-3V8.5A.5.5 0 0 1 14 8z\"/></svg>", "youtube": "<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"2.5\" y=\"5.5\" width=\"19\" height=\"13\" rx=\"3.5\"/><path d=\"M10 9.2v5.6l4.8-2.8z\"/></svg>", "vimeo": "<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 8.5c1.8-1.4 3.4-2.6 4.4-2.6 1.4 0 1.8 2.1 2.3 4.6.6 3 1 5 1.9 5 1.1 0 3.4-3.4 3.6-5.2.2-1.6-.8-2.3-2.6-1.6.7-2.4 2.9-3.7 4.8-3.6 1.6.1 2.3 1.2 2.1 3.2-.4 3.9-5.4 10.4-8.5 10.4-1.8 0-2.6-2.6-3.4-6-.6-2.5-1-3.6-1.8-3.6-.3 0-1 .4-2 1.2z\"/></svg>"};
  function digits(v) { return String(v || "").replace(/[^\d+]/g, ""); }
  function contactRegions(c, desks, year) {
    var r = {};
    c = c || {};
    r["contact.deskName"] = esc(c.deskName);
    r["contact.address"] = esc(c.address).replace(/\n/g, "<br>");
    r["contact.phone"] = c.phone ? '<a href="tel:' + attr(digits(c.phone)) + '">' + esc(c.phone) + "</a>" : "";
    r["contact.email"] = c.email ? '<a href="mailto:' + attr(c.email) + '">' + esc(c.email) + "</a>" : "";
    r["contact.whatsapp"] = c.whatsapp ?
      '<a href="https://wa.me/' + attr(digits(c.whatsapp).replace("+", "")) + '" target="_blank" rel="noopener">' + esc(c.whatsapp) + "</a>" : "";
    // only real links: a "#" placeholder would be a link to nowhere
    r["contact.social"] = (c.social || []).filter(function (x) {
      return x && x.url && /^https?:\/\//.test(x.url) && ICONS[x.network];
    }).map(function (x) {
      var name = x.network.charAt(0).toUpperCase() + x.network.slice(1);
      return '<a href="' + attr(x.url) + '" aria-label="' + name + '" target="_blank" rel="noopener">' + ICONS[x.network] + "</a>";
    }).join("");
    r["contact.badges"] = (c.badges || []).map(function (b) {
      return b.image ? '<span><img src="' + attr(img(b.image, 200)) + '" alt="' + esc(b.label) + '"></span>'
                     : "<span>" + esc(b.label) + "</span>";
    }).join("");
    r["contact.applyNote"] = inline(c.applyNote);
    r["contact.desks"] = (desks || []).map(function (d) {
      return '<div class="desk" data-tz="' + attr(d.tz) + '">' +
        '<svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true">' +
        '<circle class="dial" cx="40" cy="40" r="37" stroke-width="1"></circle>' +
        '<text class="ijmark" x="40" y="48" text-anchor="middle">IJ</text>' +
        '<line class="tick" x1="40" y1="5" x2="40" y2="10" stroke-width="1"></line>' +
        '<line class="tick" x1="75" y1="40" x2="70" y2="40" stroke-width="1"></line>' +
        '<line class="tick" x1="40" y1="75" x2="40" y2="70" stroke-width="1"></line>' +
        '<line class="tick" x1="5" y1="40" x2="10" y2="40" stroke-width="1"></line>' +
        '<line class="hand hour" x1="40" y1="40" x2="40" y2="26" stroke-width="1.8"></line>' +
        '<line class="hand min" x1="40" y1="40" x2="40" y2="20" stroke-width="1.2"></line>' +
        '<circle class="pivot" cx="40" cy="40" r="1.8"></circle></svg>' +
        "<span>" + esc(d.city) + "</span><small>--:--</small></div>";
    }).join("");
    r["footer.copyright"] = "Copyright &copy; " + (year || new Date().getFullYear()) + " Inntinn Journeys.<br>All rights reserved.";
    return r;
  }

  /* Text-only header regions for the overlay pages. Their background
     images are set when the page opens, from the same file. */
  function headerRegions(headers) {
    var r = {};
    if (!headers) return r;
    ["destinations", "journal", "sitemap"].forEach(function (k) {
      var x = headers[k] || {};
      r[k + ".eyebrow"] = esc(x.eyebrow);
      r[k + ".title"] = inline(x.title);
      r[k + ".lede"] = inline(x.lede);
    });
    return r;
  }

  /* Everything the page needs. `more` carries the other CMS files:
     { journeys: [...], contact: {...}, desks: [...] } */
  function regions(home, headers, more) {
    more = more || {};
    var out = homeRegions(home), parts = [headerRegions(headers),
      contactRegions(more.contact, more.desks, more.year)], k, i;
    out["journeys.cards"] = journeyCards(more.journeys);
    for (i = 0; i < parts.length; i++)
      for (k in parts[i]) if (Object.prototype.hasOwnProperty.call(parts[i], k)) out[k] = parts[i][k];
    return out;
  }

  /* Replace marked regions inside an HTML string (used at build time). */
  function fillHTML(html, map) {
    return html.replace(/<!--cms:([\w.]+)-->[\s\S]*?<!--\/cms:\1-->/g, function (whole, key) {
      return Object.prototype.hasOwnProperty.call(map, key) ?
        "<!--cms:" + key + "-->" + map[key] + "<!--/cms:" + key + "-->" : whole;
    });
  }

  /* Search and sharing tags (build time). */
  function fillSEO(html, seo, siteUrl) {
    if (!seo) return html;
    var abs = function (u) { u = img(u, 1200); return u.charAt(0) === "/" ? siteUrl.replace(/\/$/, "") + u : u; };
    var set = function (re, val) { if (val) html = html.replace(re, function (m, a, b) { return a + esc(val) + b; }); };
    set(/(<title>)[^<]*(<\/title>)/, seo.title);
    set(/(<meta name="description" content=")[^"]*(")/, seo.description);
    set(/(<meta property="og:title" content=")[^"]*(")/, seo.shareTitle || seo.title);
    set(/(<meta property="og:description" content=")[^"]*(")/, seo.shareDescription || seo.description);
    set(/(<meta name="twitter:title" content=")[^"]*(")/, seo.shareTitle || seo.title);
    set(/(<meta name="twitter:description" content=")[^"]*(")/, seo.shareDescription || seo.description);
    if (seo.shareImage) {
      set(/(<meta property="og:image" content=")[^"]*(")/, abs(seo.shareImage));
      set(/(<meta name="twitter:image" content=")[^"]*(")/, abs(seo.shareImage));
    }
    return html;
  }

  /* Fingerprint of the content a page was built from. The browser compares
     it with what the CMS serves now and redraws only if they differ. */
  function hash(home, headers, more) {
    more = more || {};
    var journeys = (more.journeys || []).slice().sort(function (a, b) {
      return String(a.key).localeCompare(String(b.key));
    });
    var str = [home, headers, journeys, more.contact || null, more.desks || null,
               more.year || new Date().getFullYear()].map(function (x) { return JSON.stringify(x || null); }).join("|"),
        h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  return { esc: esc, inline: inline, img: img, homeRegions: homeRegions,
           headerRegions: headerRegions, contactRegions: contactRegions, journeyCards: journeyCards,
           regions: regions, fillHTML: fillHTML, fillSEO: fillSEO, hash: hash };
});
