// A tiny Firebase helper for the blog (reactions, comments, moderation). It talks straight to Firebase's
// web addresses, so no big library is loaded. Its sign-ins are kept apart from Shelf & Till's own sign-in,
// even though both live on shelftill.com.
(function () {
  "use strict";
  var KEY = "AIzaSyB8yPw6aeYRixZwm-Kq4wQ_RdNgTNAiI94";
  var DOCS = "projects/shelf-till/databases/(default)/documents";
  var FS = "https://firestore.googleapis.com/v1/";
  var ID = "https://identitytoolkit.googleapis.com/v1/accounts:";
  var TOKEN = "https://securetoken.googleapis.com/v1/token?key=" + KEY;

  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function store(k, v) { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) {} }
  function post(url, body, form) {
    return fetch(url, { method: "POST", headers: { "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json" }, body: form ? body : JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error((j.error && j.error.message) || ("Error " + r.status)); e.code = j.error && j.error.message; e.status = r.status; throw e; } return j; }); });
  }
  function keep(k, j) {
    var s = { uid: j.localId || j.user_id, idToken: j.idToken || j.id_token, refreshToken: j.refreshToken || j.refresh_token, email: j.email || (load(k) || {}).email || "", exp: Date.now() + (+(j.expiresIn || j.expires_in || 3600) - 120) * 1000 };
    store(k, s); return s;
  }
  // A fresh pass for this kind of sign-in ("ai-visitor" or "ai-admin"); visitors get an anonymous one when needed.
  function session(k, create) {
    var s = load(k);
    if (s && s.idToken && s.exp > Date.now()) return Promise.resolve(s);
    if (s && s.refreshToken) return post(TOKEN, "grant_type=refresh_token&refresh_token=" + encodeURIComponent(s.refreshToken), true).then(function (j) { return keep(k, j); })
      .catch(function (e) { store(k, null); if (create) return session(k, create); throw e; });
    if (create) return post(ID + "signUp?key=" + KEY, { returnSecureToken: true }).then(function (j) { return keep(k, j); });
    return Promise.reject(Object.assign(new Error("Not signed in"), { code: "SIGNED_OUT" }));
  }

  // Firestore's way of writing values, both ways
  function enc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    return { stringValue: String(v) };
  }
  function dec(f) {
    var o = {}; Object.keys(f || {}).forEach(function (k) { var v = f[k];
      o[k] = "stringValue" in v ? v.stringValue : "integerValue" in v ? +v.integerValue : "doubleValue" in v ? v.doubleValue : "booleanValue" in v ? v.booleanValue : "timestampValue" in v ? Date.parse(v.timestampValue) : null; });
    return o;
  }
  function call(method, path, body, tok) {
    var h = { "Content-Type": "application/json" }; if (tok) h.Authorization = "Bearer " + tok;
    return fetch(FS + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.text().then(function (t) { var j = t ? JSON.parse(t) : {}; if (!r.ok) { var e = new Error((j.error && j.error.message) || ("Error " + r.status)); e.status = r.status; throw e; } return j; }); });
  }
  // Documents in a collection under parent (e.g. "blog/my-post"), where field == value
  function list(parent, coll, field, value, tok) {
    var q = { structuredQuery: { from: [{ collectionId: coll }], limit: 500 } };
    if (field) q.structuredQuery.where = { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: enc(value) } };
    return call("POST", DOCS + "/" + parent + ":runQuery", q, tok).then(function (rows) {
      return (rows || []).filter(function (r) { return r.document; }).map(function (r) { var d = dec(r.document.fields); d.id = r.document.name.split("/").pop(); d._name = r.document.name; return d; });
    });
  }
  function count(parent, coll, field, value) {
    var q = { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: coll }], where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: enc(value) } } }, aggregations: [{ alias: "n", count: {} }] } };
    return call("POST", DOCS + "/" + parent + ":runAggregationQuery", q).then(function (rows) {
      var r = (rows || [])[0]; var v = r && r.result && r.result.aggregateFields && r.result.aggregateFields.n; return v ? +v.integerValue : 0; });
  }
  // Several changes at once: [{path, data, stamp: "field set to the server's time", mustBeNew}] or {path, remove: true}
  function commit(writes, tok) {
    return call("POST", DOCS + ":commit", { writes: writes.map(function (w) {
      if (w.remove) return { delete: DOCS + "/" + w.path };
      var fields = {}; Object.keys(w.data || {}).forEach(function (k) { fields[k] = enc(w.data[k]); });
      var x = { update: { name: DOCS + "/" + w.path, fields: fields } };
      if (w.mask) x.updateMask = { fieldPaths: w.mask };
      if (w.stamp) x.updateTransforms = [{ fieldPath: w.stamp, setToServerValue: "REQUEST_TIME" }];
      if (w.mustBeNew) x.currentDocument = { exists: false };
      return x;
    }) }, tok);
  }
  var rid = function () { var a = new Uint8Array(15); crypto.getRandomValues(a); return Array.from(a, function (b) { return "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]; }).join(""); };

  window.BlogFB = {
    REACTIONS: [["like", "👍"], ["love", "❤️"], ["laugh", "😂"], ["wow", "😮"], ["think", "🤔"], ["clap", "👏"]],
    // Readers
    counts: function (slug) { var R = this.REACTIONS; return Promise.all(R.map(function (r) { return count("blog/" + slug, "reactions", "emoji", r[0]).catch(function () { return 0; }); }))
      .then(function (n) { var o = {}; R.forEach(function (r, i) { o[r[0]] = n[i]; }); return o; }); },
    myReaction: function (slug) { var s = load("ai-visitor"); if (!s) return Promise.resolve(null);
      return session("ai-visitor", false).then(function (s) { return call("GET", DOCS + "/blog/" + slug + "/reactions/" + s.uid, null, s.idToken); })
        .then(function (d) { return dec(d.fields).emoji || null; }).catch(function () { return null; }); },
    react: function (slug, emoji) { return session("ai-visitor", true).then(function (s) {
      return commit([emoji ? { path: "blog/" + slug + "/reactions/" + s.uid, data: { emoji: emoji }, stamp: "at" } : { path: "blog/" + slug + "/reactions/" + s.uid, remove: true }], s.idToken); }); },
    approved: function (slug) { return list("blog/" + slug, "comments", "status", "approved").then(function (l) { return l.sort(function (a, b) { return a.at - b.at; }); }); },
    comment: function (slug, name, text) { return session("ai-visitor", true).then(function (s) {
      return commit([{ path: "blogLimits/" + s.uid, data: {}, stamp: "last" },
        { path: "blog/" + slug + "/comments/" + rid(), data: { name: name, text: text, uid: s.uid, status: "pending" }, stamp: "at", mustBeNew: true }], s.idToken); }); },
    // The blog's owner
    adminSignedIn: function () { var s = load("ai-admin"); return s ? s.email : ""; },
    adminSignIn: function (email, password) { return post(ID + "signInWithPassword?key=" + KEY, { email: email, password: password, returnSecureToken: true }).then(function (j) { return keep("ai-admin", j); }); },
    adminSignOut: function () { store("ai-admin", null); },
    allComments: function (slug) { return session("ai-admin", false).then(function (s) { return list("blog/" + slug, "comments", null, null, s.idToken); }); },
    approve: function (slug, id) { return session("ai-admin", false).then(function (s) { return commit([{ path: "blog/" + slug + "/comments/" + id, data: { status: "approved" }, mask: ["status"] }], s.idToken); }); },
    remove: function (slug, id) { return session("ai-admin", false).then(function (s) { return commit([{ path: "blog/" + slug + "/comments/" + id, remove: true }], s.idToken); }); }
  };
})();
