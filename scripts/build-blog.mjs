// Builds the blog from the posts in blog/posts (one Markdown text file per post).
// Runs on GitHub whenever a post is added or changed (see .github/workflows/blog.yml), and makes:
//   blog/index.html          the list of posts
//   blog/<post-name>/        one page per post
//   blog/feed.xml            a feed readers can subscribe to
//   blog/posts.json          the latest posts, for the News page
//   sitemap.xml, robots.txt  so search engines find every page
// No extra software is needed: the Markdown reader is below.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const SITE = "https://shelftill.com";
const ROOT = process.cwd();
const BLOG = join(ROOT, "blog");
const POSTS = join(BLOG, "posts");
// Folders in blog/ that are not posts: the post files, pictures, and the Write app.
const RESERVED = ["posts", "images", "write"];
const cfg = { title: "Blog", tagline: "Stories, ideas and notes on anything and everything.", author: "Eegbetu", ...readJson(join(BLOG, "config.json"), {}) };

const redirects = (cfg.redirects && typeof cfg.redirects === "object") ? cfg.redirects : {};
function readJson(p, d) { try { return JSON.parse(readFileSync(p, "utf8")); } catch (e) { return d; } }
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const attr = esc;

/* ---------------- Markdown (the simple kind people write on a phone) ---------------- */
// Links and pictures may only point to web pages, our own files or email: nothing that could run code.
function safeHref(u) {
  u = String(u || "").trim();
  // "https:///blog/x/" (an address of this site pasted after the Link button's https://) means "/blog/x/".
  u = u.replace(/^https?:\/{3,}/i, "/");
  // Our own site written in full: keep it on this site.
  u = u.replace(/^https?:\/\/(www\.)?shelftill\.com(?=\/|$)/i, "") || "/";
  if (/^(https?:|mailto:)/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return "";
  return u; // a relative link, e.g. images/photo.jpg or /blog/
}
function inline(s) {
  // Pull out `code` first so nothing inside it is changed
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt, src, title) => {
    const h = safeHref(src.replace(/&amp;/g, "&")); if (!h) return "";
    return `<img src="${attr(fixImg(h))}" alt="${alt}" loading="lazy"${title ? ` title="${title}"` : ""}>`;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => {
    const h = safeHref(href.replace(/&amp;/g, "&")); if (!h) return text;
    const ext = /^https?:/i.test(h) && !h.startsWith(SITE);
    return `<a href="${attr(h)}"${ext ? ' rel="noopener" target="_blank"' : ""}>${text}</a>`;
  });
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,!?;:'"])/g, (_, pre, url) => `${pre}<a href="${url}" rel="noopener" target="_blank">${url}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>").replace(/(^|\s)_([^_\s][^_]*?)_(?=\s|$|[.,!?;:])/g, "$1<em>$2</em>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[+i])}</code>`);
}
// Pictures in a post are written as images/name.jpg (in blog/images). Post pages live one folder down.
const fixImg = h => /^images\//.test(h) ? "../images/" + h.slice(7) : h;

let FIG = 0;  // the first picture in a post is its cover: load it straight away
function markdown(md) {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out = []; let i = 0;
  const isBlank = l => !l.trim();
  while (i < lines.length) {
    const l = lines[i];
    if (isBlank(l)) { i++; continue; }
    let m;
    if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`); continue; }
    // A box of text indented by 4 spaces (or a tab), e.g. a prompt or code sample: shown exactly as written
    if (/^( {4}|\t)/.test(l)) { const buf = []; while (i < lines.length && (/^( {4}|\t)/.test(lines[i]) || (isBlank(lines[i]) && /^( {4}|\t)/.test(lines[i + 1] || "")))) buf.push(lines[i++].replace(/^( {4}|\t)/, "")); out.push(`<pre class="box"><code>${esc(buf.join("\n"))}</code></pre>`); continue; }
    if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) { const n = Math.min(6, Math.max(2, m[1].length)); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    // A table: lines starting with "|", the second one being |---|---|.
    if (/^\s*\|/.test(l) && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1] || "")) {
      const cells = r => r.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
      const headRow = cells(l); i += 2; const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(`<div class="tblwrap"><table><thead><tr>${headRow.map(c => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
    if (/^\s*>/.test(l)) { const buf = []; while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, "")); out.push(`<blockquote>${markdown(buf.join("\n"))}</blockquote>`); continue; }
    if (/^\s*[-*+]\s+/.test(l)) { const items = []; while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, "")); out.push(`<ul>${items.map(t => `<li>${inline(t)}</li>`).join("")}</ul>`); continue; }
    if (/^\s*\d+[.)]\s+/.test(l)) { const items = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, "")); out.push(`<ol>${items.map(t => `<li>${inline(t)}</li>`).join("")}</ol>`); continue; }
    if ((m = l.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) { const h = safeHref(m[2]); if (h) out.push(`<figure><img src="${attr(fixImg(h))}" alt="${esc(m[1])}" ${FIG++ === 0 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async">${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ""}</figure>`); i++; continue; }
    // A paragraph: lines until a blank line. Pressing Enter once starts a new line, as people expect when typing on a phone.
    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !/^(```|#{1,6}\s|\s*>|\s*[-*+]\s+|\s*\d+[.)]\s+|\s*\|)/.test(lines[i])) buf.push(lines[i++]);
    if (!buf.length) { buf.push(lines[i++]); }
    out.push(`<p>${buf.map(x => inline(x.trim())).join("<br>\n")}</p>`);
  }
  return out.join("\n");
}

/* ---------------- Posts ---------------- */
function frontMatter(text) {
  const m = text.replace(/^\uFEFF/, "").match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  m[1].split("\n").forEach(l => { const k = l.match(/^\s*([A-Za-z_]+)\s*:\s*(.*)$/); if (k) meta[k[1].toLowerCase()] = k[2].trim().replace(/^["']|["']$/g, ""); });
  return { meta, body: text.slice(m[0].length) };
}
const slugify = s => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "post";
const plain = html => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const cut = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n) > 40 ? s.lastIndexOf(" ", n) : n).replace(/[,.;:\s]+$/, "") + "…";

const known = readJson(join(BLOG, "posts.json"), { posts: [] });
const firstSeen = Object.fromEntries((known.posts || []).map(p => [p.file, p.date]));
const today = new Date().toISOString().slice(0, 10);

const files = existsSync(POSTS) ? readdirSync(POSTS).filter(f => /\.(md|markdown|txt)$/i.test(f) && !f.startsWith("_")) : [];
const posts = [];
const usedSlugs = new Set();
for (const file of files) {
  const raw = readFileSync(join(POSTS, file), "utf8");
  let { meta, body } = frontMatter(raw);
  if (/^(true|yes)$/i.test(meta.draft || "")) continue;
  let title = meta.title;
  if (!title) { const h = body.match(/^\s*#\s+(.+)\s*$/m); if (h) { title = h[1].trim(); body = body.replace(h[0], ""); } }
  const base = file.replace(/\.(md|markdown|txt)$/i, "");
  const fileDate = (base.match(/^(\d{4}-\d{2}-\d{2})/) || [])[1];
  if (!title) title = base.replace(/^\d{4}-\d{2}-\d{2}-?/, "").replace(/[-_]+/g, " ").replace(/^./, c => c.toUpperCase()) || "Untitled";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(meta.date || "") ? meta.date : fileDate || firstSeen[file] || today;
  let slug = slugify(meta.slug || base.replace(/^\d{4}-\d{2}-\d{2}-?/, "") || title);
  while (usedSlugs.has(slug) || RESERVED.includes(slug)) slug += "-2";
  usedSlugs.add(slug);
  FIG = 0; const html = markdown(body);
  const text = plain(html);
  const words = text.split(/\s+/).filter(Boolean).length;
  const imgMatch = meta.image ? safeHref(meta.image) : (body.match(/!\[[^\]]*\]\(([^)\s]+)\)/) || [])[1];
  const image = imgMatch ? (/^https?:/i.test(imgMatch) ? imgMatch : `${SITE}/blog/${imgMatch.replace(/^\.?\/?/, "")}`) : "";
  posts.push({ file, slug, title, date, html, words, minutes: Math.max(1, Math.round(words / 200)),
    description: meta.description || cut(text, 180), image, tags: (meta.tags || "").split(",").map(t => t.trim()).filter(Boolean) });
}
posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));


/* "Try Shelf & Till" boxes: one after the first section, one at the end. Not on the AI-coding posts. */
const PLAY = "https://play.google.com/store/apps/details?id=com.shelftill.app";
function ctaKind(p) {
  const t = p.tags.map(x => x.toLowerCase());
  if (t.some(x => x === "ai" || x.includes("vibe coding") || x.includes("ai coding"))) return null;
  return t.includes("personal finance") ? "personal" : "shop";
}
function ctaBox(kind, big) {
  const head = kind === "personal" ? "Keep track of money you lend" : "Do this on your phone, not in a notebook";
  const text = kind === "personal"
    ? "Shelf &amp; Till has a free personal money book: money in and out, who owes you, and a reminder on the due day."
    : "Shelf &amp; Till keeps your sales, stock, debtors and online orders in one app, on your phone and your computer.";
  return `<aside class="cta${big ? " big" : ""}"><div><b>${head}</b><span>${text} Free to start.</span></div>
<div class="ctab"><a class="btn amber" href="../../app/#signup">Try it free</a>${big ? `<a class="btn" href="${PLAY}" rel="noopener">Get it on Google Play</a>` : ""}</div></aside>`;
}
function withCtas(p) {
  const kind = ctaKind(p);
  if (!kind) return p.html;
  let html = p.html;
  const first = html.indexOf("<h2"), second = first < 0 ? -1 : html.indexOf("<h2", first + 3);
  if (second > 0) html = html.slice(0, second) + ctaBox(kind, false) + "\n" + html.slice(second);
  return html + "\n" + ctaBox(kind, true);
}

/* ---------------- Page pieces ---------------- */
const fmtDate = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const LOGO = `<svg viewBox="96 80 320 340"><path d="M136 96h240a16 16 0 0 1 16 16v300l-32-20-32 20-32-20-32 20-32-20-32 20-32-20-32 20V112a16 16 0 0 1 16-16z" fill="#fff"/><g fill="#16244a"><rect x="172" y="150" width="12" height="120"/><rect x="194" y="150" width="6" height="120"/><rect x="210" y="150" width="16" height="120"/><rect x="236" y="150" width="6" height="120"/><rect x="252" y="150" width="10" height="120"/><rect x="272" y="150" width="6" height="120"/><rect x="288" y="150" width="14" height="120"/><rect x="312" y="150" width="6" height="120"/><rect x="328" y="150" width="12" height="120"/></g><rect x="176" y="306" width="160" height="14" rx="7" fill="#f5b301"/><rect x="176" y="336" width="104" height="14" rx="7" fill="#f5b301"/></svg>`;
const CSS = `
:root{--bg:#f3f4f8;--paper:#fff;--sunk:#e8ebf2;--line:#d9deea;--ink:#141c33;--muted:#5b6479;--navy:#16244a;--amber:#f5b301;--link:#1d4ed8;
--f-display:"Bricolage Grotesque","Segoe UI",system-ui,sans-serif;--f-body:"Figtree",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--f-read:"Source Serif 4",Georgia,"Times New Roman",serif;color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0e1322;--paper:#171e33;--sunk:#10162a;--line:#2a3350;--ink:#e7eaf3;--muted:#9ba3ba;--link:#f5c84a;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#0e1322;--paper:#171e33;--sunk:#10162a;--line:#2a3350;--ink:#e7eaf3;--muted:#9ba3ba;--link:#f5c84a;color-scheme:dark}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 var(--f-body)}
a{color:var(--link)}
.wrap{max-width:1100px;margin:0 auto;padding-inline:max(20px,env(safe-area-inset-left,0px)) max(20px,env(safe-area-inset-right,0px))}
header.top{position:sticky;top:0;z-index:10;background:var(--navy);color:#fff;padding-top:env(safe-area-inset-top,0px)}
.bar{display:flex;align-items:center;gap:18px;min-height:62px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#fff}
.mark{width:36px;height:36px;border-radius:10px;background:rgba(255,255,255,.08);display:grid;place-items:center}.mark svg{width:24px;height:24px}
.brand b{font:800 1.2rem/1 var(--f-display)}
nav.main{display:flex;gap:2px;margin-left:auto}
nav.main a{color:#cfd6ea;text-decoration:none;font-weight:600;font-size:.95rem;padding:8px 12px;border-radius:99px}
nav.main a:hover,nav.main a[aria-current]{color:#fff;background:rgba(255,255,255,.1)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 16px;border-radius:12px;font:700 .95rem var(--f-body);text-decoration:none;border:1px solid var(--line);background:var(--paper);color:var(--ink);cursor:pointer}
.btn.amber{background:var(--amber);border-color:var(--amber);color:#141c33}
a:focus-visible,button:focus-visible{outline:3px solid var(--amber);outline-offset:2px}
.hero{padding:44px 0 18px}
.hero h1{margin:0;font:800 clamp(2rem,5vw,3rem)/1.05 var(--f-display);letter-spacing:-.02em}
.hero p{margin:10px 0 0;color:var(--muted);font-size:1.1rem}
.list{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:18px;padding:18px 0 56px}
.card{display:flex;flex-direction:column;background:var(--paper);border:1px solid var(--line);border-radius:18px;overflow:hidden;text-decoration:none;color:inherit}
.card img{width:100%;aspect-ratio:16/9;object-fit:cover;background:var(--sunk)}
.card .in{padding:18px 20px 20px;display:flex;flex-direction:column;gap:8px;flex:1}
.card h2{margin:0;font:700 1.3rem/1.2 var(--f-display);letter-spacing:-.01em}
.card p{margin:0;color:var(--muted);font-size:.97rem}
.card:hover h2{text-decoration:underline;text-underline-offset:3px}
.card.first{grid-column:1/-1}
@media (min-width:760px){.card.first{flex-direction:row}.card.first img{width:55%;aspect-ratio:auto;min-height:300px}.card.first .in{justify-content:center;padding:28px 32px}.card.first h2{font-size:2rem}}
.meta{font-size:.82rem;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
.empty{background:var(--paper);border:1px dashed var(--line);border-radius:18px;padding:40px;text-align:center;color:var(--muted);margin:18px 0 60px}
.cta{display:flex;align-items:center;gap:14px 18px;flex-wrap:wrap;justify-content:space-between;background:var(--navy);color:#fff;border-radius:16px;padding:16px 18px;margin:28px 0;font-family:var(--f-body)}
.cta b{display:block;font:800 1.05rem/1.25 var(--f-display);margin-bottom:4px}.cta span{color:#cfd6ea;font-size:.95rem;line-height:1.45}
.cta>div:first-child{flex:1 1 260px}.ctab{display:flex;gap:10px;flex-wrap:wrap}.cta .btn:not(.amber){background:transparent;color:#fff;border-color:rgba(255,255,255,.35)}
.cta.big{padding:22px 22px;margin-top:36px}.cta.big b{font-size:1.25rem}
article{max-width:700px;margin:0 auto;padding:40px 0 20px}
article h1{font:800 clamp(2rem,5.2vw,3rem)/1.08 var(--f-display);letter-spacing:-.02em;margin:10px 0 14px;text-wrap:balance}
article .lede{color:var(--muted);font-size:1.15rem;margin:0 0 18px}
.byline{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;color:var(--muted);font-size:.92rem;padding-bottom:22px;border-bottom:1px solid var(--line)}
.body{font:1.18rem/1.75 var(--f-read);padding-top:10px}
.body p{margin:1.1em 0}.body h2,.body h3,.body h4{font-family:var(--f-display);line-height:1.2;margin:1.6em 0 .5em}
.body h2{font-size:1.6rem}.body h3{font-size:1.3rem}
.body img{max-width:100%;height:auto;border-radius:12px}
.body figure{margin:1.6em 0}.body figcaption{font:.88rem var(--f-body);color:var(--muted);text-align:center;margin-top:8px}
.body blockquote{margin:1.4em 0;padding:.2em 0 .2em 1.1em;border-left:4px solid var(--amber);color:var(--muted);font-style:italic}
.body pre{background:var(--sunk);padding:14px 16px;border-radius:10px;overflow:auto;font-size:.9rem}
.body pre.box{white-space:pre-wrap;overflow-wrap:anywhere;border-left:4px solid var(--amber);font-size:.92rem;line-height:1.55}
.body .tblwrap{overflow-x:auto;margin:1.4em 0;-webkit-overflow-scrolling:touch}
.body table{border-collapse:collapse;width:100%;font-size:.95rem;line-height:1.45}
.body th,.body td{border:1px solid var(--line);padding:.55em .7em;text-align:left;vertical-align:top}
.body th{background:var(--sunk);font-weight:700}
.body pre.box code{font-family:ui-monospace,Menlo,Consolas,monospace}
.body code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em;background:var(--sunk);padding:.1em .35em;border-radius:5px}
.body pre code{background:none;padding:0}
.body hr{border:0;border-top:1px solid var(--line);margin:2em 0}
.body ul,.body ol{padding-left:1.3em}.body li{margin:.35em 0}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin:26px 0 0}.tags span{background:var(--sunk);border-radius:99px;padding:4px 12px;font-size:.85rem;font-weight:600;color:var(--muted)}
.share{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:30px 0 0;padding:20px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.share b{margin-right:6px}
.more{max-width:1100px;margin:10px auto 0;padding:30px 0 60px}
.talk{margin-top:34px}.talk h2{font:800 1.35rem var(--f-display);margin:0 0 12px}
.reacts{display:flex;flex-wrap:wrap;gap:8px}
.react{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:99px;border:1px solid var(--line);background:var(--paper);cursor:pointer;font:700 .95rem var(--f-body);color:var(--ink)}
.react .e{font-size:1.25rem;line-height:1}.react .n:empty{display:none}
.react[aria-pressed="true"]{border-color:var(--amber);background:rgba(245,179,1,.16)}
.cmt{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-bottom:10px}
.cmt.waiting{border-style:dashed;opacity:.85}
.cmt .who{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;font-size:.9rem;color:var(--muted)}.cmt .who b{color:var(--ink);font-size:1rem}
.cmt p{margin:.5em 0 0;font:1.02rem/1.6 var(--f-body);overflow-wrap:anywhere}
.cform{display:flex;flex-direction:column;gap:12px;margin-top:18px;background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:18px}
.cform label{display:flex;flex-direction:column;gap:6px;font-weight:700;font-size:.92rem}
.cform input,.cform textarea{font:1rem var(--f-body);color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:11px 12px}
.cform textarea{resize:vertical;min-height:110px}
.cform input:focus,.cform textarea:focus{outline:2px solid var(--amber);outline-offset:1px}
.cform .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.cform .btn{align-self:flex-start}
.cnote{margin:0;font-size:.9rem;min-height:1.2em}.cnote.ok{color:#15803d}.cnote.bad{color:#b91c1c}
.small{font-size:.85rem}.muted{color:var(--muted)}
.more h2{font:800 1.4rem var(--f-display);margin:0 0 14px}
.promo{max-width:700px;margin:28px auto 0;background:var(--navy);color:#fff;border-radius:18px;padding:20px 22px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.promo p{margin:0;flex:1;min-width:220px;color:#cfd6ea}.promo strong{color:#fff}
footer{border-top:1px solid var(--line);padding:26px 0 calc(32px + env(safe-area-inset-bottom,0px));color:var(--muted);font-size:.9rem}
footer .links{display:flex;flex-wrap:wrap;gap:8px 18px;margin-bottom:8px}footer a{color:var(--ink);font-weight:600}
@media (max-width:640px){nav.main a.hide-sm{display:none}nav.main a{padding:8px 9px}.body{font-size:1.1rem}}
`;
function page({ title, description, canonical, image, depth, body, type = "website", extraHead = "" }) {
  const up = depth ? "../".repeat(depth) : "./";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${attr(description)}">
<link rel="canonical" href="${attr(canonical)}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:url" content="${attr(canonical)}">
<meta property="og:image" content="${attr(image || SITE + "/icon.png")}">
<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">
<meta name="theme-color" content="#16244a">
<link rel="icon" href="${up}icon.png">
<link rel="apple-touch-icon" href="/app/icons/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="${attr(cfg.title)} · Shelf &amp; Till" href="${SITE}/blog/feed.xml">
<script>try{var t=localStorage.getItem("st-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap"></noscript>
<style>${CSS}</style>
${extraHead}
</head>
<body>
<header class="top"><div class="wrap bar">
  <a class="brand" href="${up}" aria-label="Shelf &amp; Till home"><span class="mark" aria-hidden="true">${LOGO}</span><b>Shelf &amp; Till</b></a>
  <nav class="main" aria-label="Main"><a href="${up}" class="hide-sm">Home</a><a href="${up}blog/" aria-current="page">Blog</a><a href="${up}app/" class="hide-sm">Sign in</a></nav>
</div></header>
<main class="wrap">
${body}
</main>
<footer><div class="wrap">
  <div class="links"><a href="${up}">Shelf &amp; Till</a><a href="${up}blog/">Blog</a><a href="${up}tools/profit-margin-calculator/">Calculator</a><a href="${up}blog/feed.xml">Subscribe (RSS)</a><a href="${up}about.html">About</a><a href="${up}contact.html">Contact</a><a href="${up}privacy.html">Privacy</a><a href="${up}terms.html">Terms</a></div>
  <div class="social" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;margin:2px 0 12px"><span>Follow Shelf &amp; Till:</span><a href="https://www.tiktok.com/@shelftill" target="_blank" rel="noopener me" aria-label="Shelf &amp; Till on TikTok" style="display:inline-flex;align-items:center;gap:6px"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .53.04.77.12V9.77a5.69 5.69 0 1 0 4.91 5.63V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48Z"/></svg>TikTok</a><a href="https://www.facebook.com/profile.php?id=1518875231311479" target="_blank" rel="noopener me" aria-label="Shelf &amp; Till on Facebook" style="display:inline-flex;align-items:center;gap:6px"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M14 8.5V6.8c0-.8.5-1 .9-1h2.4V2.1L14 2c-3.6 0-4.4 2.7-4.4 4.4v2.1H7.4v3.8h2.2V22H14v-9.7h3l.4-3.8H14Z"/></svg>Facebook</a><a href="https://www.instagram.com/shelftill/" target="_blank" rel="noopener me" aria-label="Shelf &amp; Till on Instagram" style="display:inline-flex;align-items:center;gap:6px"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 7.3A4.7 4.7 0 1 0 16.7 12 4.7 4.7 0 0 0 12 7.3Zm0 7.8a3.1 3.1 0 1 1 3.1-3.1 3.1 3.1 0 0 1-3.1 3.1Zm6-8a1.1 1.1 0 1 1-1.1-1.1A1.1 1.1 0 0 1 18 7.1ZM21.1 8.2a5.4 5.4 0 0 0-1.5-3.8 5.5 5.5 0 0 0-3.8-1.5C14.3 2.8 9.7 2.8 8.2 2.9a5.5 5.5 0 0 0-3.8 1.5 5.4 5.4 0 0 0-1.5 3.8c-.1 1.5-.1 6.1 0 7.6a5.4 5.4 0 0 0 1.5 3.8 5.5 5.5 0 0 0 3.8 1.5c1.5.1 6.1.1 7.6 0a5.4 5.4 0 0 0 3.8-1.5 5.4 5.4 0 0 0 1.5-3.8c.1-1.5.1-6.1 0-7.6Zm-2 9.2a3.1 3.1 0 0 1-1.8 1.8c-1.2.5-4.1.4-5.3.4s-4.1.1-5.3-.4a3.1 3.1 0 0 1-1.8-1.8c-.5-1.2-.4-4.1-.4-5.4s-.1-4.1.4-5.3a3.1 3.1 0 0 1 1.8-1.8c1.2-.5 4.1-.4 5.3-.4s4.1-.1 5.3.4a3.1 3.1 0 0 1 1.8 1.8c.5 1.2.4 4.1.4 5.3s.1 4.2-.4 5.4Z"/></svg>Instagram</a><a href="https://x.com/shelfandtill" target="_blank" rel="noopener me" aria-label="Shelf &amp; Till on X" style="display:inline-flex;align-items:center;gap:6px"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.2l-4.9-6.3L5.4 21H2.3l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg>X</a></div>
  <div>© ${new Date().getFullYear()} ${esc(cfg.author)}. All rights reserved.</div>
</div></footer>
<script src="/menu.js" defer></script>
<!-- Cloudflare Web Analytics: counts visits without cookies --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "9be0e72364d247eaa6387ae0c4b80c9b"}'></script>
</body>
</html>
`;
}
const card = (p, first) => `<a class="card${first ? " first" : ""}" href="${p.slug}/">${p.image ? `<img src="${attr(p.image.replace(SITE + "/blog/", ""))}" alt="" loading="${first ? "eager" : "lazy"}">` : ""}<div class="in"><span class="meta">${fmtDate(p.date)} · ${p.minutes} min read</span><h2>${esc(p.title)}</h2><p>${esc(p.description)}</p></div></a>`;

/* ---------------- Write the blog ---------------- */
mkdirSync(BLOG, { recursive: true });
// Remove pages of posts that were deleted or renamed
for (const d of readdirSync(BLOG)) {
  const full = join(BLOG, d);
  if (RESERVED.includes(d) || !statSync(full).isDirectory()) continue;
  if (redirects[d]) continue; // an old address kept alive on purpose (see redirects in config.json)
  if (!posts.some(p => p.slug === d) && existsSync(join(full, "index.html"))) rmSync(full, { recursive: true, force: true });
}
// Old addresses that now point to a renamed post: blog/config.json  "redirects": { "old-name": "new-name" }
for (const [from, to] of Object.entries(redirects)) {
  if (!/^[a-z0-9-]+$/.test(from) || !/^[a-z0-9-]+$/.test(to) || !posts.some(p => p.slug === to)) continue;
  mkdirSync(join(BLOG, from), { recursive: true });
  const dest = `${SITE}/blog/${to}/`;
  writeFileSync(join(BLOG, from, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Moved</title><meta name="robots" content="noindex"><link rel="canonical" href="${dest}"><meta http-equiv="refresh" content="0; url=${dest}"></head><body><p>This post has moved: <a href="${dest}">${dest}</a></p></body></html>\n`);
}
writeFileSync(join(BLOG, "index.html"), page({
  title: `${cfg.title} · Shelf & Till`, description: cfg.tagline, canonical: `${SITE}/blog/`, depth: 1,
  body: `<section class="hero"><h1>${esc(cfg.title)}</h1><p>${esc(cfg.tagline)}</p></section>
${posts.length ? `<div class="list">${posts.map((p, i) => card(p, i === 0)).join("\n")}</div>` : `<div class="empty"><b>The first post is on its way.</b><br>Check back soon.</div>`}`
}));

posts.forEach((p, i) => {
  const url = `${SITE}/blog/${p.slug}/`;
  const others = posts.filter(x => x !== p).slice(0, 3);
  const enc = encodeURIComponent;
  const ld = { "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, datePublished: p.date, author: { "@type": "Person", name: cfg.author }, description: p.description, mainEntityOfPage: url, ...(p.image ? { image: p.image } : {}) };
  mkdirSync(join(BLOG, p.slug), { recursive: true });
  writeFileSync(join(BLOG, p.slug, "index.html"), page({
    title: `${p.title} · ${cfg.title}`, description: p.description, canonical: url, image: p.image, depth: 2, type: "article",
    extraHead: `<meta property="article:published_time" content="${p.date}"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `<article>
  <a href="../" style="font-weight:700;text-decoration:none">← ${esc(cfg.title)}</a>
  <h1>${esc(p.title)}</h1>
  <div class="byline"><span>By <b>${esc(cfg.author)}</b></span><span>${fmtDate(p.date)}</span><span>${p.minutes} min read</span></div>
  <div class="body">
${withCtas(p)}
  </div>
  ${p.tags.length ? `<div class="tags">${p.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
  <div class="share"><b>Share</b>
    <a class="btn" href="https://wa.me/?text=${enc(p.title + " " + url)}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="btn" href="https://x.com/intent/post?text=${enc(p.title)}&url=${enc(url)}" target="_blank" rel="noopener">X</a>
    <a class="btn" href="https://www.facebook.com/sharer/sharer.php?u=${enc(url)}" target="_blank" rel="noopener">Facebook</a>
    <button class="btn" type="button" id="copyLink">Copy link</button>
  </div>
  <section class="talk" id="talk" data-slug="${p.slug}" aria-labelledby="talkTitle">
    <h2 id="talkTitle">What did you think?</h2>
    <div class="reacts" id="reacts" role="group" aria-label="React to this post"></div>
    <h2 id="cCount" style="margin-top:30px">Comments</h2>
    <div id="cList"><p class="muted">Loading comments…</p></div>
    <form id="cForm" class="cform" novalidate>
      <label for="cName">Your name<input id="cName" maxlength="40" autocomplete="name" required></label>
      <label for="cText">Your comment<textarea id="cText" rows="4" maxlength="2000" required></textarea></label>
      <label class="hp" aria-hidden="true">Website<input id="cWeb" tabindex="-1" autocomplete="off"></label>
      <button class="btn amber" id="cSend" type="submit">Post comment</button>
      <p class="cnote" id="cNote" role="status"></p>
      <p class="small muted">Comments appear after they're approved. Please be kind. See our <a href="../../privacy.html">privacy policy</a>.</p>
    </form>
  </section>
</article>
<div class="promo"><p><strong>Run a shop?</strong> Shelf &amp; Till keeps your sales, stock and debtors on your phone. Free to start.</p><a class="btn amber" href="../../">See how it works</a></div>
${others.length ? `<section class="more"><h2>More from the blog</h2><div class="list" style="padding-top:0">${others.map(o => card(o, false).replace(`href="${o.slug}/"`, `href="../${o.slug}/"`).replace(/src="(?!https?:)/, 'src="../')).join("\n")}</div></section>` : ""}
<script src="../fb.js" defer></script><script src="../comments.js" defer></script>
<script>(function(){var b=document.getElementById("copyLink");if(!b)return;b.addEventListener("click",function(){var u=${JSON.stringify(url)};
if(navigator.share){navigator.share({title:${JSON.stringify(p.title)},url:u}).catch(function(){});return;}
if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){b.textContent="Link copied";});}});})();</script>`
  }));
});

// Feed for readers and other sites
const rfc = d => new Date(d + "T12:00:00Z").toUTCString();
writeFileSync(join(BLOG, "feed.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${esc(cfg.title)} · Shelf &amp; Till</title>
<link>${SITE}/blog/</link>
<description>${esc(cfg.tagline)}</description>
<language>en</language>
<atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>
${posts.slice(0, 30).map(p => `<item><title>${esc(p.title)}</title><link>${SITE}/blog/${p.slug}/</link><guid>${SITE}/blog/${p.slug}/</guid><pubDate>${rfc(p.date)}</pubDate><description>${esc(p.description)}</description></item>`).join("\n")}
</channel>
</rss>
`);

// Latest posts for the News page, and the dates we've given posts (so a post keeps its date)
writeFileSync(join(BLOG, "posts.json"), JSON.stringify({ title: cfg.title, posts: posts.map(p => ({ file: p.file, slug: p.slug, title: p.title, date: p.date, description: p.description, image: p.image, minutes: p.minutes })) }, null, 1));

// Sitemap and robots.txt for search engines
const pagesList = ["", "get/", "about.html", "contact.html", "privacy.html", "terms.html", "delete.html", "blog/", "tools/profit-margin-calculator/", ...posts.map(p => `blog/${p.slug}/`)];
writeFileSync(join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pagesList.map(u => { const p = posts.find(x => `blog/${x.slug}/` === u); return `<url><loc>${SITE}/${u}</loc>${p ? `<lastmod>${p.date}</lastmod>` : ""}</url>`; }).join("\n")}
</urlset>
`);
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /app/\nDisallow: /testers/\nDisallow: /blog/write/\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built the blog: ${posts.length} post${posts.length === 1 ? "" : "s"}`);
