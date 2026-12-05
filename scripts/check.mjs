import fs from "node:fs";
import path from "node:path";

const pages = [
  "index.html",
  "weekly-capital-review/index.html",
  "privacy/index.html",
  "terms/index.html",
  "risk-disclosure/index.html",
  "glossary/index.html",
  "cdza/index.html",
  "cdza/journal/index.html",
  "newsletter/index.html",
  "newsletter/welcome/index.html",
  "cot/index.html",
  "macro/index.html",
  "dzc/index.html",
  "daily-zone-command/index.html",
  "membership/index.html",
  "desk/index.html",
  "mentor/index.html",
  "mentor/confirmed/index.html",
  "mentoring/index.html",
  "mentoring/confirmed/index.html",
  "member/index.html",
  "jay/index.html",
];

const html = [...pages.map((path) => fs.readFileSync(path, "utf8")), fs.readFileSync("brands/dzc/homepage.html", "utf8")].join("\n");
const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]));
const javascriptFiles = ["app.js", "weekly-capital-review/review.js", "glossary/glossary.js", "cdza/cdza.js", "cdza/journal/journal.js", "newsletter/newsletter.js", "cot/cot.js", "macro/news.js", "tgi-home.js", "membership/config.js", "membership/membership.js"];
const javascript = javascriptFiles
  .map((path) => fs.readFileSync(path, "utf8"))
  .join("\n");
const referencedIds = [...javascript.matchAll(/\$\("#([A-Za-z0-9_-]+)"\)/g)].map((match) => match[1]);
const missingIds = [...new Set(referencedIds.filter((id) => !ids.has(id)))];

if (missingIds.length) {
  throw new Error(`JavaScript references missing DOM IDs: ${missingIds.join(", ")}`);
}

const css = fs.readFileSync("styles.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const openingBraces = (css.match(/{/g) || []).length;
const closingBraces = (css.match(/}/g) || []).length;

if (openingBraces !== closingBraces) {
  throw new Error(`CSS braces are unbalanced: ${openingBraces} opening, ${closingBraces} closing.`);
}

for (const page of pages) {
  const content = fs.readFileSync(page, "utf8");
  if (!content.includes("<!doctype html>")) throw new Error(`${page} is missing a doctype.`);
  if (!content.includes("<title>")) throw new Error(`${page} is missing a title.`);
}

const pageIds = new Map(
  pages.map((page) => {
    const content = fs.readFileSync(page, "utf8");
    return [page, new Set([...content.matchAll(/id="([^"]+)"/g)].map((match) => match[1]))];
  }),
);

const resolveLocalTarget = (page, reference) => {
  const [pathWithQuery, fragment] = reference.split("#", 2);
  const [targetPath] = pathWithQuery.split("?", 1);
  if (!targetPath) return { file: page, fragment };

  const resolved = targetPath.startsWith("/")
    ? path.normalize(targetPath.slice(1))
    : path.normalize(path.join(path.dirname(page), targetPath));
  if (path.extname(resolved)) return { file: resolved, fragment };
  return { file: path.join(resolved, "index.html"), fragment };
};

const missingLinks = [];
for (const page of pages) {
  const content = fs.readFileSync(page, "utf8");
  const references = [...content.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);

  for (const reference of references) {
    if (/^(?:https?:|mailto:|tel:|data:|javascript:)/.test(reference)) continue;
    const target = resolveLocalTarget(page, reference);
    if (!fs.existsSync(target.file)) {
      missingLinks.push(`${page} -> ${reference}`);
      continue;
    }
    if (target.fragment && target.file.endsWith(".html") && !pageIds.get(target.file)?.has(target.fragment)) {
      missingLinks.push(`${page} -> ${reference} (missing fragment)`);
    }
  }
}

if (missingLinks.length) {
  throw new Error(`Broken local references:\n${missingLinks.join("\n")}`);
}

const homepage = fs.readFileSync("index.html", "utf8");
const newsletterPage = fs.readFileSync("newsletter/index.html", "utf8");
const cotData = JSON.parse(fs.readFileSync("cot/data/cot.json", "utf8"));
const bookPage = fs.readFileSync("dzc/index.html", "utf8");
const legacyBookPage = fs.readFileSync("daily-zone-command/index.html", "utf8");
const macroPage = fs.readFileSync("macro/index.html", "utf8");
const macroNews = fs.readFileSync("macro/news.js", "utf8");
const macroStyles = fs.readFileSync("macro/macro.css", "utf8");
const macroUpdater = fs.readFileSync("scripts/update-macro-news.mjs", "utf8");
const macroCache = JSON.parse(fs.readFileSync("macro/data/headlines.json", "utf8"));

if (/Series\s*(?:7|66)|7\s*(?:&amp;|&)\s*66/i.test(html)) {
  throw new Error("Former Series 7/66 language remains in the published site.");
}

const incorrectBrandLinks = pages.filter((page) => {
  const content = fs.readFileSync(page, "utf8");
  return [...content.matchAll(/<a class="brand" href="([^"]+)"/g)].some((match) => match[1] !== "/");
});

if (incorrectBrandLinks.length) {
  throw new Error(`Brand logos do not point to the homepage on: ${incorrectBrandLinks.join(", ")}`);
}

if (!homepage.includes('<nav class="site-nav" id="site-nav" aria-label="Primary navigation">') || !homepage.includes('href="https://dailyzonecommand.com/"') || !homepage.includes('href="https://www.youtube.com/@tradergrowth"')) {
  throw new Error("Homepage navigation is missing its distinct YouTube and Daily Zone Command destinations.");
}

if (!bookPage.includes('href="https://www.tradergrowth.com/dzc/"') || !bookPage.includes('src="../assets/jay-bryan-dzc-author.webp"') || !bookPage.includes('src="../assets/daily-zone-command-book-transparent.webp"')) {
  throw new Error("The DZC page is missing its canonical URL, author image, or current book image.");
}

if (!css.includes("body.nav-open .site-header.is-scrolled") || !css.includes("min-height: 100dvh") || !css.includes("background: var(--ink)")) {
  throw new Error("The mobile navigation does not enforce an opaque, viewport-height scrolled state.");
}

if (!javascript.includes("document.body.appendChild(siteNav)") || !javascript.includes("restoreNavigation")) {
  throw new Error("The mobile navigation is not portaled outside the scrolled header containing block.");
}

if (!legacyBookPage.includes('url=/dzc/') || !legacyBookPage.includes('window.location.replace("/dzc/"')) {
  throw new Error("The legacy book route does not redirect to /dzc/.");
}
for (const requiredPhrase of ["Read the forces", "behind price.", "The economy", "Positioning", "The chart", "Get the free briefing", "Your weekly market preparation.", "Learn the method behind the charts."]) {
  if (!homepage.includes(requiredPhrase)) throw new Error(`Homepage is missing approved channel positioning: ${requiredPhrase}`);
}
if (!homepage.includes('href="newsletter/"') || !homepage.includes('href="https://www.tradergrowth.com/"') || homepage.includes('src="app.js')) {
  throw new Error("Homepage must preserve its canonical origin and newsletter path without loading the legacy homepage interactions.");
}
const homepageStyles = fs.readFileSync("tgi-home.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
if ((homepageStyles.match(/{/g) || []).length !== (homepageStyles.match(/}/g) || []).length) {
  throw new Error("TGI homepage CSS braces are unbalanced.");
}
for (const requiredPhrase of ["Economic regime", "Technical structure", "High-impact calendar", "Scenarios &amp; invalidation"]) {
  if (!newsletterPage.includes(requiredPhrase)) throw new Error(`Newsletter page is missing issue component: ${requiredPhrase}`);
}

if (!Array.isArray(cotData.markets) || cotData.markets.length !== 15) {
  throw new Error(`COT dataset must contain 15 markets; found ${cotData.markets?.length ?? 0}.`);
}

for (const requiredPhrase of ["LIVE HEADLINE STREAM", "./data/headlines.json", "refreshIntervalMs = 15 * 60 * 1000", "cached from verified sources", "not a licensed real-time terminal", "Federal Reserve", "BLS schedule"]) {
  if (![macroPage, macroNews, macroUpdater].some((content) => content.includes(requiredPhrase))) throw new Error(`Macro Desk live portal is missing required integration/content: ${requiredPhrase}`);
}
if (!Array.isArray(macroCache.articles) || !Array.isArray(macroCache.sources)) {
  throw new Error("The Macro Desk same-origin cache has an invalid schema.");
}
if (!macroStyles.includes("padding-top: var(--header-height)") || !macroStyles.includes("grid-template-columns: auto auto minmax(0, 1fr) auto")) {
  throw new Error("The Macro Desk does not reserve fixed-header space or protect the headline banner layout.");
}
if (/September 28\s*–\s*October 2|CONCEPT PREVIEW|FEED CONNECTION: NOT CONFIGURED/.test(macroPage)) {
  throw new Error("The Macro Desk still includes stale preview labeling or a hard-coded sample week.");
}
if (homepage.includes('href="macro/"') || homepage.includes('href="/macro/"')) {
  throw new Error("The Macro Desk draft must remain separate from the homepage navigation.");
}
for (const market of cotData.markets) {
  if (!market.records?.length || market.records.length < 52) throw new Error(`${market.symbol} has fewer than 52 COT records.`);
  if (!market.records[0].actors?.[market.defaultActor]) throw new Error(`${market.symbol} is missing its default participant data.`);
}

const bimiLogo = fs.readFileSync("assets/bimi/tgi-logo.svg", "utf8");
for (const requiredMarkup of ['version="1.2"', 'baseProfile="tiny-ps"', 'width="96"', 'height="96"', "<title>", "<desc>"]) {
  if (!bimiLogo.includes(requiredMarkup)) throw new Error(`BIMI logo is missing required markup: ${requiredMarkup}`);
}
if (/<script\b|<image\b|\bhref=|\bxlink:href=/i.test(bimiLogo)) {
  throw new Error("BIMI logo contains disallowed scripts or external references.");
}
if (fs.existsSync("assets/bimi/tgi-mark-certificate.pem")) {
  const certificate = fs.readFileSync("assets/bimi/tgi-mark-certificate.pem", "utf8");
  if (!certificate.includes("-----BEGIN CERTIFICATE-----") || !certificate.includes("-----END CERTIFICATE-----")) {
    throw new Error("The BIMI mark certificate path contains an invalid PEM file.");
  }
}

console.log(`Static checks passed for ${pages.length} routes, ${new Set(referencedIds).size} interactive DOM references, ${openingBraces} CSS blocks, all local links, the BIMI asset contract, and Operating Desk route.`);
