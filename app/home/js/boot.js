// Runs before first paint: forwards links that belong to the patient app, then sets language and mode.
(function () {
  // Links such as /?screen=report, /?mode=resetPassword and /#screen=doctor were always opened by the app.
  var ours = ['lang', 'fbclid', 'gclid', 'ttclid'];
  var appLink = location.search.slice(1).split('&').some(function (p) {
    var k = p.split('=')[0];
    return k && ours.indexOf(k) < 0 && k.indexOf('utm_') !== 0;
  });
  var pages = ['home', 'assessment', 'report', 'clinics', 'doctors', 'login', 'admin', 'main', 'ask'];
  var hash = location.hash.slice(1);
  if (appLink || (hash && pages.indexOf(hash) < 0)) {
    location.replace('/index.html' + location.search + location.hash);
    return;
  }

  // The same language and mode settings the app uses, so the choice follows the visitor.
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var root = document.documentElement;
  var asked = /[?&]lang=(ar|en)\b/.exec(location.search);
  var lang = asked ? asked[1] : get('hv_lang') === 'en' ? 'en' : 'ar';
  var saved = get('hv_theme');
  var mode = saved === 'light' || saved === 'dark' ? saved : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  root.dataset.mode = mode;
})();
