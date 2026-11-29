// Shared by the home page and the News page: works out each visitor's news edition, currency and city
// from their device (time zone), and remembers any change they make. Nothing is sent anywhere.
(function () {
  "use strict";
  var tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  var lang = (navigator.language || "en").toLowerCase();
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  var ZONE_CUR = {
    "Africa/Lagos":"NGN","Africa/Accra":"GHS","Africa/Nairobi":"KES","Africa/Kampala":"UGX","Africa/Dar_es_Salaam":"TZS","Africa/Kigali":"RWF",
    "Africa/Addis_Ababa":"ETB","Africa/Johannesburg":"ZAR","Africa/Cairo":"EGP","Africa/Casablanca":"MAD",
    "Africa/Dakar":"XOF","Africa/Abidjan":"XOF","Africa/Lome":"XOF","Africa/Porto-Novo":"XOF","Africa/Ouagadougou":"XOF","Africa/Bamako":"XOF","Africa/Niamey":"XOF",
    "Africa/Douala":"XAF","Africa/Libreville":"XAF","Africa/Malabo":"XAF","Africa/Ndjamena":"XAF","Africa/Bangui":"XAF","Africa/Brazzaville":"XAF",
    "Europe/London":"GBP","Europe/Zurich":"CHF","Europe/Stockholm":"SEK","Europe/Oslo":"NOK","Europe/Copenhagen":"DKK","Europe/Warsaw":"PLN","Europe/Istanbul":"TRY",
    "America/Toronto":"CAD","America/Vancouver":"CAD","America/Edmonton":"CAD","America/Winnipeg":"CAD","America/Halifax":"CAD","America/St_Johns":"CAD","America/Regina":"CAD",
    "America/Mexico_City":"MXN","America/Monterrey":"MXN","America/Tijuana":"MXN","America/Cancun":"MXN","America/Sao_Paulo":"BRL","America/Santiago":"CLP","America/Bogota":"COP","America/Lima":"PEN",
    "Asia/Kolkata":"INR","Asia/Calcutta":"INR","Asia/Tokyo":"JPY","Asia/Shanghai":"CNY","Asia/Hong_Kong":"HKD","Asia/Singapore":"SGD","Asia/Seoul":"KRW","Asia/Karachi":"PKR",
    "Asia/Dhaka":"BDT","Asia/Manila":"PHP","Asia/Jakarta":"IDR","Asia/Kuala_Lumpur":"MYR","Asia/Bangkok":"THB","Asia/Ho_Chi_Minh":"VND","Asia/Saigon":"VND","Asia/Colombo":"LKR",
    "Asia/Dubai":"AED","Asia/Riyadh":"SAR","Asia/Qatar":"QAR","Asia/Kuwait":"KWD","Asia/Jerusalem":"ILS","Pacific/Auckland":"NZD"
  };
  function guessCurrency() {
    if (ZONE_CUR[tz]) return ZONE_CUR[tz];
    if (/^America\/Argentina/.test(tz)) return "ARS";
    if (/^Australia\//.test(tz)) return "AUD";
    if (/^Europe\//.test(tz)) return "EUR";
    return "USD";
  }
  var nigeria = tz === "Africa/Lagos" || /-ng$/.test(lang);

  var ST = window.ST = {
    tz: tz,
    edition: function () { var e = get("st-edition"); return e === "ng" || e === "intl" ? e : nigeria ? "ng" : "intl"; },
    setEdition: function (e) { put("st-edition", e); },
    currency: function () { var c = get("st-home-cur"); return c && /^[A-Z]{3}$/.test(c) ? c : guessCurrency(); },
    setCurrency: function (c) { put("st-home-cur", c); },
    // Weather place: saved choice, else the city in the device's time zone (e.g. "Europe/London" → London).
    city: function () {
      try { var c = JSON.parse(get("st-home-place") || "null"); if (c && typeof c.lat === "number") return c; } catch (e) {}
      var name = (tz.split("/").pop() || "").replace(/_/g, " ");
      return { name: name && name !== "UTC" ? name : "Lagos", lat: null, lon: null };
    },
    setCity: function (c) { put("st-home-place", JSON.stringify(c)); },
    // Find a place's position with Open-Meteo's free place search.
    findPlace: function (name) {
      return fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=" + encodeURIComponent(name))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { var p = j && j.results && j.results[0]; return p ? { name: p.name, country: p.country || "", lat: p.latitude, lon: p.longitude } : null; });
    },
    // Rate table is "units per 1 US dollar". value(from → to)
    convert: function (amount, from, to, usd) { if (!usd || !usd[from] || !usd[to]) return null; return amount / usd[from] * usd[to]; },
    money: function (n, cur, max) {
      try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur, maximumFractionDigits: max == null ? (n >= 1000 ? 0 : 2) : max, minimumFractionDigits: 0 }).format(n); }
      catch (e) { return cur + " " + Math.round(n).toLocaleString(); }
    },
    curName: function (c) { try { return new Intl.DisplayNames(["en"], { type: "currency" }).of(c); } catch (e) { return c; } },
    // Show rates per 1 unit, or per 100 / 1,000 when one unit is worth very little (e.g. 100 JPY).
    unit: function (v) { return v >= 0.1 ? 1 : v >= 0.001 ? 100 : 1000; },
    // Which currencies to compare against: the big ones, plus the visitor's region, never the visitor's own.
    majors: function (base) {
      var pick = ["USD", "EUR", "GBP", "CNY", "JPY"];
      if (base !== "USD" && base !== "EUR" && base !== "GBP") pick = ["USD", "EUR", "GBP", "CNY"];
      return pick.filter(function (c) { return c !== base; }).slice(0, 4);
    },
    // Edition sections. A missing edition or section is just empty.
    sec: function (data, ed, k) { return (data && data.editions && data.editions[ed] && data.editions[ed][k]) || []; }
  };
})();
