// Runs before first paint so the page never flashes the wrong mode or direction.
(function () {
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var root = document.documentElement;
  var lang = get('hvp_lang') || 'ar';
  var mode = get('hvp_mode') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  root.dataset.mode = mode;
})();
