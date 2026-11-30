// Reactions and comments under each blog post. Comments only appear once the blog's owner approves them.
(function () {
  "use strict";
  var box = document.getElementById("talk"); if (!box || !window.BlogFB) return;
  var FB = window.BlogFB, slug = box.getAttribute("data-slug");
  var $ = function (s) { return box.querySelector(s); };
  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  var mine = null, counts = {};
  var MINE = "ai-pending-" + slug;
  var loadMine = function () { try { return JSON.parse(localStorage.getItem(MINE) || "[]"); } catch (e) { return []; } };

  // ---- Reactions ----
  function drawReacts() {
    var r = $("#reacts"); r.replaceChildren();
    FB.REACTIONS.forEach(function (x) {
      var b = el("button", "react"); b.type = "button"; b.setAttribute("aria-pressed", mine === x[0]); b.setAttribute("aria-label", x[0] + " reaction");
      b.appendChild(el("span", "e", x[1])); b.appendChild(el("span", "n", counts[x[0]] ? String(counts[x[0]]) : ""));
      b.addEventListener("click", function () { tap(x[0]); });
      r.appendChild(b);
    });
  }
  var busy = false;
  function tap(k) {
    if (busy) return; busy = true;
    var before = mine, next = mine === k ? null : k;
    if (before) counts[before] = Math.max(0, (counts[before] || 0) - 1);
    if (next) counts[next] = (counts[next] || 0) + 1;
    mine = next; drawReacts();
    FB.react(slug, next).catch(function () {
      if (next) counts[next] = Math.max(0, counts[next] - 1); if (before) counts[before] = (counts[before] || 0) + 1; mine = before; drawReacts();
      note("That didn't go through. Check your connection and try again.", true);
    }).then(function () { busy = false; });
  }

  // ---- Comments ----
  function when(t) { try { return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } }
  function item(c, waiting) {
    var d = el("div", "cmt" + (waiting ? " waiting" : ""));
    var h = el("div", "who"); h.appendChild(el("b", "", c.name)); h.appendChild(el("span", "", waiting ? "Waiting for approval · only you can see this" : when(c.at))); d.appendChild(h);
    String(c.text).split(/\n{2,}/).forEach(function (p) { var para = el("p"); p.split("\n").forEach(function (line, i) { if (i) para.appendChild(el("br")); para.appendChild(document.createTextNode(line)); }); d.appendChild(para); });
    return d;
  }
  function drawComments(list) {
    var l = $("#cList"); l.replaceChildren();
    var pending = loadMine();
    // drop "waiting" notes for comments that have since been approved or are over 30 days old
    pending = pending.filter(function (p) { return Date.now() - p.at < 30 * 864e5 && !list.some(function (c) { return c.name === p.name && c.text === p.text; }); });
    try { localStorage.setItem(MINE, JSON.stringify(pending)); } catch (e) {}
    $("#cCount").textContent = list.length ? "Comments (" + list.length + ")" : "Comments";
    pending.forEach(function (p) { l.appendChild(item(p, true)); });
    list.forEach(function (c) { l.appendChild(item(c, false)); });
    if (!list.length && !pending.length) l.appendChild(el("p", "muted", "No comments yet. Be the first to share your thoughts."));
  }
  function note(t, bad) { var n = $("#cNote"); n.textContent = t; n.className = "cnote" + (bad ? " bad" : " ok"); }

  var form = $("#cForm");
  try { $("#cName").value = localStorage.getItem("ai-name") || ""; } catch (e) {}
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if ($("#cWeb").value) return; // a box people can't see: only spam robots fill it in
    var name = $("#cName").value.trim().replace(/\s+/g, " ").slice(0, 40), text = $("#cText").value.trim().slice(0, 2000);
    if (!name) { note("Please add your name.", true); $("#cName").focus(); return; }
    if (text.length < 2) { note("Please write your comment.", true); $("#cText").focus(); return; }
    var btn = $("#cSend"); btn.disabled = true; note("Sending…");
    FB.comment(slug, name, text).then(function () {
      try { localStorage.setItem("ai-name", name); var p = loadMine(); p.unshift({ name: name, text: text, at: Date.now() }); localStorage.setItem(MINE, JSON.stringify(p)); } catch (e) {}
      $("#cText").value = ""; note("Thank you! Your comment will appear once it's approved.");
      FB.approved(slug).then(drawComments).catch(function () { drawComments([]); });
    }).catch(function (err) {
      note(err && err.status === 403 ? "Please wait a minute before posting another comment." : "Your comment didn't send. Check your connection and try again.", true);
    }).then(function () { btn.disabled = false; });
  });

  // Load everything once the reader gets near the end of the post
  var started = false;
  function start() {
    if (started) return; started = true;
    Promise.all([FB.counts(slug), FB.myReaction(slug)]).then(function (r) { counts = r[0]; mine = r[1]; drawReacts(); }).catch(function () { drawReacts(); });
    FB.approved(slug).then(drawComments).catch(function () { drawComments([]); });
  }
  drawReacts();
  if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: "600px" }); io.observe(box); }
  else start();
})();
