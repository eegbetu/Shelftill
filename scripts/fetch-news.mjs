// Runs every hour on GitHub (see .github/workflows/news.yml). Reads public headline feeds from news sites
// and approximate exchange rates, and writes news.json for the home page. Only headlines, a short summary,
// the source and a link to the full story on the source's own site are kept.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

// Two editions: Nigeria (for visitors in Nigeria) and International (everyone else).
// Each has sections, and each section lists publishers' public headline feeds (RSS or Atom).
const EDITIONS = {
  ng: {
  top: [
    ["Premium Times", "https://www.premiumtimesng.com/feed"],
    ["Channels TV", "https://www.channelstv.com/feed/"],
    ["Vanguard", "https://www.vanguardngr.com/category/national-news/feed/"],
    ["BBC News", "https://feeds.bbci.co.uk/news/world/africa/rss.xml"],
  ],
  politics: [
    ["Vanguard", "https://www.vanguardngr.com/category/politics/feed/"],
    ["Daily Post", "https://dailypost.ng/politics/feed/"],
    ["Leadership", "https://leadership.ng/category/politics/feed/"],
  ],
  business: [
    ["Nairametrics", "https://nairametrics.com/feed/"],
    ["Premium Times", "https://www.premiumtimesng.com/business/feed"],
    ["Vanguard", "https://www.vanguardngr.com/category/business/feed/"],
  ],
  world: [
    ["BBC News", "https://feeds.bbci.co.uk/news/world/rss.xml"],
    ["Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"],
    ["CNBC", "https://www.cnbc.com/id/10001147/device/rss/rss.html"],
    ["BBC News", "https://feeds.bbci.co.uk/news/business/rss.xml"],
  ],
  sports: [
    ["BBC Sport", "https://feeds.bbci.co.uk/sport/football/rss.xml"],
    ["Vanguard", "https://www.vanguardngr.com/category/sports/feed/"],
    ["Daily Post", "https://dailypost.ng/sport-news/feed/"],
    ["BBC Sport", "https://feeds.bbci.co.uk/sport/rss.xml"],
  ],
  entertainment: [
    ["Vanguard", "https://www.vanguardngr.com/category/entertainment/feed/"],
    ["BBC News", "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml"],
    ["Daily Post", "https://dailypost.ng/entertainment/feed/"],
    ["Premium Times", "https://www.premiumtimesng.com/entertainment/feed"],
  ],
  tech: [
    ["TechCabal", "https://techcabal.com/feed/"],
    ["BBC News", "https://feeds.bbci.co.uk/news/technology/rss.xml"],
    ["TechCrunch", "https://techcrunch.com/feed/"],
    ["Benjamin Dada", "https://www.benjamindada.com/rss/"],
  ],
},
  intl: {
  top: [
    ["BBC News", "https://feeds.bbci.co.uk/news/world/rss.xml"],
    ["Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"],
    ["NPR", "https://feeds.npr.org/1001/rss.xml"],
    ["Sky News", "https://feeds.skynews.com/feeds/rss/world.xml"],
  ],
  politics: [
    ["Politico", "https://rss.politico.com/politics-news.xml"],
    ["NPR", "https://feeds.npr.org/1014/rss.xml"],
    ["BBC News", "https://feeds.bbci.co.uk/news/politics/rss.xml"],
    ["Sky News", "https://feeds.skynews.com/feeds/rss/politics.xml"],
  ],
  business: [
    ["CNBC", "https://www.cnbc.com/id/10001147/device/rss/rss.html"],
    ["BBC News", "https://feeds.bbci.co.uk/news/business/rss.xml"],
    ["NPR", "https://feeds.npr.org/1006/rss.xml"],
    ["Sky News", "https://feeds.skynews.com/feeds/rss/business.xml"],
  ],
  world: [
    ["BBC News", "https://feeds.bbci.co.uk/news/world/africa/rss.xml"],
    ["BBC News", "https://feeds.bbci.co.uk/news/world/asia/rss.xml"],
    ["BBC News", "https://feeds.bbci.co.uk/news/world/latin_america/rss.xml"],
    ["BBC News", "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml"],
  ],
  sports: [
    ["BBC Sport", "https://feeds.bbci.co.uk/sport/rss.xml"],
    ["ESPN", "https://www.espn.com/espn/rss/news"],
    ["Sky Sports", "https://www.skysports.com/rss/12040"],
  ],
  entertainment: [
    ["BBC News", "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml"],
    ["Variety", "https://variety.com/feed/"],
    ["NPR", "https://feeds.npr.org/1008/rss.xml"],
  ],
  tech: [
    ["TechCrunch", "https://techcrunch.com/feed/"],
    ["The Verge", "https://www.theverge.com/rss/index.xml"],
    ["Ars Technica", "https://feeds.arstechnica.com/arstechnica/index"],
    ["BBC News", "https://feeds.bbci.co.uk/news/technology/rss.xml"],
  ],
  },
};
const RATES_URL = "https://open.er-api.com/v6/latest/USD";
// Exchange rates against the US dollar for these currencies; each visitor's page picks its own.
const RATE_CODES = ["USD","EUR","GBP","JPY","CNY","INR","CAD","AUD","NZD","CHF","SEK","NOK","DKK","PLN","TRY","ILS","AED","SAR","QAR","KWD","EGP","MAD","NGN","GHS","KES","UGX","TZS","RWF","ETB","ZAR","XOF","XAF","BRL","MXN","ARS","CLP","COP","PEN","SGD","HKD","KRW","PKR","BDT","PHP","IDR","MYR","THB","VND","LKR"];
const CRYPTO_URL = "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether,solana&vs_currencies=usd&include_24hr_change=true";
const PER_SOURCE = 4, PER_SECTION = 14, MAX_AGE_H = 72;

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", naira: "₦" };
const decode = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const clean = s => decode(String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i")); return m ? m[1] : ""; };
// Summaries without the clutter some feeds add ("read more…", "The post … appeared first on …", a leading dash).
const tidy = s => s.replace(/\s*The post .*? appeared first on .*$/i, "").replace(/\s*(read more|continue reading)\b.*$/i, "")
  .replace(/\[(…|\.\.\.)\]\s*$/, "").replace(/^[\s—–-]+/, "").trim();
const short = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n) > 40 ? s.lastIndexOf(" ", n) : n).replace(/[,.;:\s]+$/, "") + "…";

async function get(url) {
  const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; ShelfTillNews/1.0; +https://eegbetu.github.io/Shelftill/)", accept: "application/rss+xml, application/xml, text/xml, application/json, */*" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

async function readFeed([source, url]) {
  try {
    const xml = await get(url);
    const atom = !/<item[\s>]/i.test(xml) && /<entry[\s>]/i.test(xml);
    const items = [...xml.matchAll(atom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi)].map(m => m[0]).slice(0, 15).map(it => {
      let link = atom ? ((it.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i) || it.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || "") : (clean(tag(it, "link")) || clean(tag(it, "guid")));
      link = decode(link);
      const t = Date.parse(atom ? (clean(tag(it, "published")) || clean(tag(it, "updated"))) : (clean(tag(it, "pubDate")) || clean(tag(it, "dc:date"))));
      const desc = atom ? (tag(it, "summary") || tag(it, "content")) : tag(it, "description");
      return { title: clean(tag(it, "title")), link, summary: short(tidy(clean(desc)), 170), source, t: isNaN(t) ? 0 : t };
    }).filter(i => i.title && /^https?:\/\//.test(i.link) && i.t && Date.now() - i.t < MAX_AGE_H * 3600e3 && i.t < Date.now() + 3600e3);
    console.log(`${source}: ${items.length} recent stories`);
    return items.slice(0, PER_SOURCE);
  } catch (e) { console.log(`${source}: failed (${e.message})`); return []; }
}

async function section(list) {
  const all = (await Promise.all(list.map(readFeed))).flat();
  const seen = new Set();
  const fresh = all.sort((a, b) => b.t - a.t).filter(i => { const k = i.title.toLowerCase().slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; });
  // Newest first, but mix the publishers: never the same one twice in a row when another is available.
  const out = [];
  while (fresh.length && out.length < PER_SECTION) {
    const prev = out[out.length - 1]?.source;
    const n = fresh.findIndex(i => i.source !== prev);
    out.push(fresh.splice(n < 0 ? 0 : n, 1)[0]);
  }
  return out;
}

async function rates() {
  try {
    const j = JSON.parse(await get(RATES_URL));
    if (j.result !== "success" || !j.rates) throw new Error("no rates");
    const usd = {}; RATE_CODES.forEach(c => { if (j.rates[c] > 0) usd[c] = j.rates[c]; });
    return { asOf: j.time_last_update_unix * 1000, usd };
  } catch (e) { console.log(`Rates: failed (${e.message})`); return null; }
}

async function crypto() {
  try {
    const j = JSON.parse(await get(CRYPTO_URL));
    const pick = (id, code, name) => j[id]?.usd ? { code, name, usd: j[id].usd, change: Math.round((j[id].usd_24h_change ?? 0) * 10) / 10 } : null;
    const list = [pick("bitcoin", "BTC", "Bitcoin"), pick("ethereum", "ETH", "Ethereum"), pick("solana", "SOL", "Solana"), pick("tether", "USDT", "Tether")].filter(Boolean);
    return list.length ? { asOf: Date.now(), list } : null;
  } catch (e) { console.log(`Crypto: failed (${e.message})`); return null; }
}

const old = existsSync("news.json") ? JSON.parse(readFileSync("news.json", "utf8")) : {};
const editions = {};
for (const [ed, secs] of Object.entries(EDITIONS)) {
  const keys = Object.keys(secs);
  const got = await Promise.all(keys.map(k => section(secs[k])));
  editions[ed] = {};
  keys.forEach((k, n) => { editions[ed][k] = got[n].length ? got[n] : old.editions?.[ed]?.[k] || []; console.log(`${ed} ${k}: ${editions[ed][k].length}`); });
}
const [fx, cx] = await Promise.all([rates(), crypto()]);
const next = { editions, rates: fx && fx.usd?.NGN ? fx : old.rates?.usd ? old.rates : null };
// Crypto prices move all the time: refresh them only when something else changed, or every few hours.
const same = JSON.stringify(next) === JSON.stringify({ editions: old.editions, rates: old.rates });
const cryptoDue = !old.crypto || Date.now() - old.crypto.asOf > 3 * 3600e3;
next.crypto = cx && (!same || cryptoDue) ? cx : old.crypto || cx || null;
if (same && next.crypto === old.crypto) console.log("No change");
else { writeFileSync("news.json", JSON.stringify({ updated: Date.now(), ...next }, null, 1)); console.log("Wrote news.json"); }
