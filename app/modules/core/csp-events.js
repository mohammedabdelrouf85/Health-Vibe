/**
 * Health Vibe AI - CSP-Safe Event Delegation Bridge
 *
 * Allows incremental migration from inline onclick/onchange attributes to
 * addEventListener using allowlisted data attributes:
 *   <button data-hv-click="showScreen" data-hv-arg="history">...</button>
 *
 * Never uses eval() or new Function(). Ready to enable removing
 * `script-src-attr 'unsafe-inline'` once all inline handlers are migrated.
 */

(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const actionRegistry = new Map();

  function registerCspAction(name, handler) {
    if (typeof name === 'string' && typeof handler === 'function') {
      actionRegistry.set(name, handler);
    }
  }

  function invokeAction(name, el, event) {
    const fn = actionRegistry.get(name);
    if (!fn) return;
    const rawArg = el.getAttribute('data-hv-arg');
    if (rawArg !== null) {
      fn(rawArg, el, event);
    } else {
      fn(el, event);
    }
  }

  document.addEventListener('click', (event) => {
    const target = event.target && event.target.closest ? event.target.closest('[data-hv-click]') : null;
    if (!target) return;
    const action = target.getAttribute('data-hv-click');
    if (action) invokeAction(action, target, event);
  });

  document.addEventListener('change', (event) => {
    const target = event.target && event.target.closest ? event.target.closest('[data-hv-change]') : null;
    if (!target) return;
    const action = target.getAttribute('data-hv-change');
    if (action) invokeAction(action, target, event);
  });

  window.registerCspAction = registerCspAction;
})();
