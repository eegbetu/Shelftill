// The Shelf & Till logo at the top of the site opens a menu of every part of the site and app.
// Used on the home page, News and the blog. Links start from the site's root (shelftill.com/...).
(function () {
  "use strict";
  var brand = document.querySelector("header .brand");
  if (!brand || brand.dataset.menu) return;
  var header = brand.closest("header");

  var PLAY = "https://play.google.com/store/apps/details?id=com.shelftill.app";
  var SECTIONS = [
    ["Shelf & Till", [["Home", "/"], ["Features", "/#features"], ["How it works", "/#how"], ["Questions", "/#faq"], ["Get the app", "/get/"]]],
    ["Your shop", [["Sign in", "/app/"], ["Create a free account", "/app/#signup"], ["Get it on Google Play", PLAY, 1], ["Use it on iPhone or a computer", "/get/"]]],
    ["Read", [["The After Image (blog)", "/blog/"], ["Profit margin calculator", "/tools/profit-margin-calculator/"]]],
    ["Help", [["About", "/about.html"], ["Contact", "/contact.html"], ["Privacy policy", "/privacy.html"], ["Delete your account", "/delete.html"]]],
    ["Follow us", [["TikTok", "https://www.tiktok.com/@shelftill", 1], ["Facebook", "https://www.facebook.com/profile.php?id=1518875231311479", 1], ["Instagram", "https://www.instagram.com/shelftill/", 1], ["X", "https://x.com/shelfandtill", 1]]]
  ];

  var css = document.createElement("style");
  css.textContent = [
    "header .brandbtn{display:flex;align-items:center;gap:10px;background:none;border:0;color:#fff;cursor:pointer;padding:6px 8px 6px 0;font:inherit;border-radius:12px}",
    "header .brandbtn .chev{width:18px;height:18px;transition:transform .2s;opacity:.85}",
    "header .brandbtn[aria-expanded='true'] .chev{transform:rotate(180deg)}",
    "header .brandbtn:focus-visible{outline:3px solid #f5b301;outline-offset:2px}",
    ".sitemenu{position:absolute;left:0;right:0;top:100%;background:#16244a;color:#fff;border-top:1px solid rgba(255,255,255,.1);box-shadow:0 24px 40px -12px rgba(0,0,0,.45);max-height:calc(100dvh - 70px);overflow:auto;z-index:50}",
    ".sitemenu[hidden]{display:none}",
    ".sitemenu .in{max-width:1160px;margin:0 auto;padding:22px max(20px,env(safe-area-inset-left,0px)) 26px;display:grid;grid-template-columns:repeat(5,1fr);gap:22px}",
    ".sitemenu h2{margin:0 0 8px;font:700 .78rem/1 Figtree,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#f5b301}",
    ".sitemenu ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}",
    ".sitemenu a{display:block;color:#e6eaf5;text-decoration:none;font:600 1rem/1.3 Figtree,system-ui,sans-serif;padding:9px 10px;margin:0 -10px;border-radius:10px}",
    ".sitemenu a:hover,.sitemenu a:focus-visible{background:rgba(255,255,255,.1);color:#fff;outline:none}",
    ".sitemenu a[aria-current='page']{color:#f5b301}",
    ".sitemenu .foot{grid-column:1/-1;border-top:1px solid rgba(255,255,255,.12);padding-top:14px;color:#9fb0d6;font:500 .88rem Figtree,system-ui,sans-serif}",
    "@media (max-width:760px){.sitemenu .in{grid-template-columns:1fr 1fr;gap:18px 16px}}",
    "@media (max-width:380px){.sitemenu .in{grid-template-columns:1fr}}",
    "@media (prefers-reduced-motion:reduce){header .brandbtn .chev{transition:none}}"
  ].join("\n");
  document.head.appendChild(css);
  if (getComputedStyle(header).position === "static") header.style.position = "relative";

  // The logo becomes a button (same look), with a small arrow
  var btn = document.createElement("button");
  btn.type = "button"; btn.className = "brandbtn " + brand.className; btn.dataset.menu = "1";
  btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "siteMenu");
  btn.setAttribute("aria-label", "Shelf & Till menu");
  btn.innerHTML = brand.innerHTML + '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  brand.replaceWith(btn);

  var here = location.pathname.replace(/index\.html$/, "");
  var menu = document.createElement("nav");
  menu.id = "siteMenu"; menu.className = "sitemenu"; menu.hidden = true; menu.setAttribute("aria-label", "Everything on Shelf & Till");
  var inner = document.createElement("div"); inner.className = "in";
  SECTIONS.forEach(function (s) {
    var col = document.createElement("div");
    var h = document.createElement("h2"); h.textContent = s[0]; col.appendChild(h);
    var ul = document.createElement("ul");
    s[1].forEach(function (l) {
      var li = document.createElement("li"), a = document.createElement("a");
      a.href = l[1]; a.textContent = l[0];
      if (l[2]) { a.target = "_blank"; a.rel = "noopener"; }
      if (l[1] === here || (l[1] !== "/" && l[1].indexOf("#") < 0 && here.indexOf(l[1]) === 0 && l[1].length > 1)) a.setAttribute("aria-current", "page");
      li.appendChild(a); ul.appendChild(li);
    });
    col.appendChild(ul); inner.appendChild(col);
  });
  var foot = document.createElement("div"); foot.className = "foot";
  foot.textContent = "Shelf & Till: sales, stock, debtors and invoices for shops. Free to start.";
  inner.appendChild(foot);
  menu.appendChild(inner); header.appendChild(menu);

  function open(v) {
    menu.hidden = !v; btn.setAttribute("aria-expanded", v);
    if (v) { var first = menu.querySelector("a"); if (first) first.focus({ preventScroll: true }); }
  }
  btn.addEventListener("click", function () { open(menu.hidden); });
  // Close with Escape, by tapping outside, or after choosing a link on the same page
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { open(false); btn.focus(); } });
  document.addEventListener("click", function (e) { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) open(false); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) open(false); });
})();
