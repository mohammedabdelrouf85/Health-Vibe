// The QR code on a report opens /verify/<reference>. The app uses paths relative to its own page, so it opens at
// its usual address with the reference in the query.
(function () {
  var ref = "";
  try { ref = decodeURIComponent(location.pathname.replace(/^\/verify\/?/, "").replace(/\/$/, "")); } catch (e) { /* a broken link opens the page without a reference */ }
  location.replace("/index.html?screen=verify-report" + (ref ? "&ref=" + encodeURIComponent(ref) : ""));
})();
