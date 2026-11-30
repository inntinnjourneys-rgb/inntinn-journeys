#!/usr/bin/env node
/* =====================================================================
   Inntinn Journeys — build step
   ---------------------------------------------------------------------
   Netlify build command:   node tools/build.js
   Publish directory:       .

   1. Rebuilds content/_index/*.json so new CMS entries are found.
   2. Writes the CMS content — home page, page headers, the journeys on
      the home carousel, contact details and desk clocks — into every
      marked region of index.html, so the deployed page carries real
      content for search engines and link previews.
   3. Sets the title, description and sharing tags from home.json.
   4. Stamps a fingerprint of that content, so the browser knows the
      page is already current and does not redraw it.

   It edits index.html in the build workspace only. Nothing is committed
   back to the repository.
   ===================================================================== */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const R = require(path.join(root, 'js', 'cms-render.js'));

// 1. indexes
require('./reindex.js');

// 2–4. content into the page
const read = (rel) => {
  const f = path.join(root, rel);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const home = read('content/pages/home.json');
const headers = read('content/pages/headers.json');
const contact = read('content/pages/contact.json');
const desksFile = read('content/pages/desks.json');
const journeyNames = read('content/_index/journeys.json') || [];
const journeys = journeyNames.map(n => read('content/journeys/' + n + '.json')).filter(Boolean);
const more = { journeys, contact, desks: desksFile && desksFile.desks };
const siteUrl = process.env.URL || 'https://inntinnjourneys.com';   // Netlify sets URL

const file = path.join(root, 'index.html');
let html = fs.readFileSync(file, 'utf8');

const map = R.regions(home, headers, more);
let filled = 0;
html = html.replace(/<!--cms:([\w.]+)-->[\s\S]*?<!--\/cms:\1-->/g, (whole, key) => {
  if (!Object.prototype.hasOwnProperty.call(map, key)) return whole;
  filled++;
  return '<!--cms:' + key + '-->' + map[key] + '<!--/cms:' + key + '-->';
});
const regionsInPage = (html.match(/<!--cms:[\w.]+-->/g) || []).length;
html = R.fillSEO(html, home && home.seo, siteUrl);

const stamp = R.hash(home, headers, more);
html = html.replace(/<html lang="en"(?: data-cms-hash="[^"]*")?>/,
                    '<html lang="en" data-cms-hash="' + stamp + '">');

fs.writeFileSync(file, html);
console.log('cms: filled ' + filled + ' of ' + regionsInPage + ' regions, content ' + stamp);
if (filled < regionsInPage) {
  console.warn('cms: ' + (regionsInPage - filled) + ' region(s) had no content in home.json or headers.json');
}
