// Router, navigation, smooth scroll, page motion and the small interactions of each page.
(function () {
  const { L, n, $, $$, icon } = HV;
  const root = document.documentElement;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.defaults({ ease: 'power3.out' });

  // ---- smooth scroll: one clock for scroll, WebGL and every tween --------
  const lenis = HV.still ? null : new Lenis({ lerp: 0.105, wheelMultiplier: 1 });
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const goTo = (y, now) => (lenis ? lenis.scrollTo(y, { immediate: !!now, force: true, offset: typeof y === 'string' ? -96 : 0 }) : typeof y === 'string' ? $(y).scrollIntoView() : scrollTo(0, y));
  let rs;
  HV.refreshScroll = () => { clearTimeout(rs); rs = setTimeout(() => ScrollTrigger.refresh(), 60); };

  let ctx = null, scene = null, wipe = null;

  // ---- navigation --------------------------------------------------------
  function drawNav() {
    const other = HV.lang === 'ar' ? 'English' : 'العربية', me = HV.data.me;
    $('#skip').textContent = L('Skip to content', 'انتقل إلى المحتوى');
    $('#nav').innerHTML = `<a class="logo" href="#home" aria-label="${L('Health Vibe, home', 'هيلث فايب، الرئيسية')}"><img src="img/logo-mark.webp" alt="" width="62" height="42"></a>
      <nav aria-label="${L('Main', 'القائمة الرئيسية')}">${HV.nav().map(x => `<a href="#${x[0]}">${x[1]}</a>`).join('')}<svg class="pulse" viewBox="0 0 90 18" aria-hidden="true"><path pathLength="1" d="M0 12h28l5-7 6 12 8-16 6 13 4-2h33"/></svg></nav>
      <div class="nav-end"><button type="button" id="lang" lang="${HV.lang === 'ar' ? 'en' : 'ar'}">${other}</button>${me.user ? `<a class="btn mint sm" href="${HV.app('screen=patient')}" data-mag><span>${L('My account', 'حسابي')}</span></a>` : `<a class="btn mint sm" href="#login" data-mag><span>${L('Sign in', 'دخول')}</span></a>`}
      <button type="button" class="round" id="burger" aria-expanded="false" aria-controls="menu" aria-label="${L('Menu', 'القائمة')}">${icon('menu')}</button></div>`;
    $('#menu').innerHTML = `<nav aria-label="${L('Main', 'القائمة الرئيسية')}">${HV.nav().concat(me.user ? [] : [['login', L('Sign in', 'تسجيل الدخول')]], me.admin ? [] : [['admin', L('Admin dashboard', 'لوحة الإدارة')]]).map(x => `<a href="#${x[0]}">${x[1]}</a>`).join('')}</nav>`;
    $('#lang').onclick = () => setLang(HV.lang === 'ar' ? 'en' : 'ar');
    $('#burger').onclick = () => menu($('#menu').hidden);
    $('#foot').innerHTML = HV.footer();
    drawMode();
    drawNet();
  }
  function menu(open) {
    const m = $('#menu'), b = $('#burger');
    b.setAttribute('aria-expanded', open);
    b.innerHTML = icon(open ? 'close' : 'menu');
    root.classList.toggle('menu-open', open);
    lenis && (open ? lenis.stop() : lenis.start());
    if (open) {
      m.hidden = false;
      if (!HV.still) gsap.timeline().fromTo(m, { clipPath: 'circle(0% at 50% 0%)' }, { clipPath: 'circle(150% at 50% 0%)', duration: 0.8, ease: 'power3.inOut' }).from('#menu a', { y: 50, opacity: 0, stagger: 0.05, duration: 0.6 }, 0.25);
    } else if (!m.hidden) {
      if (HV.still) m.hidden = true;
      else gsap.to(m, { clipPath: 'circle(0% at 50% 0%)', duration: 0.5, ease: 'power3.inOut', onComplete: () => { m.hidden = true; } });
    }
  }
  function movePulse(jump) {
    const a = $(`#nav nav a[href="#${HV.route}"]`), p = $('.pulse');
    $$('#nav a, #menu a').forEach(x => (x.getAttribute('href') === '#' + HV.route ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')));
    if (!a || !a.offsetWidth) { gsap.set(p, { opacity: 0 }); return; }
    const to = { x: a.offsetLeft + a.offsetWidth / 2 - 45, opacity: 1 };
    if (jump || HV.still) { gsap.set(p, to); return; }
    gsap.to(p, { ...to, duration: 0.7, ease: 'power3.inOut' });
    gsap.fromTo('.pulse path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' });
  }

  // ---- corners: mode on the left, connection on the right -----------------
  function drawMode() {
    const b = $('#mode'), dark = HV.mode === 'dark';
    b.innerHTML = `<span class="knob">${icon(dark ? 'moon' : 'sun', 20)}</span><span class="lbl">${dark ? L('Dark', 'داكن') : L('Light', 'فاتح')}</span>`;
    b.setAttribute('aria-label', dark ? L('Switch to light mode', 'التبديل للوضع الفاتح') : L('Switch to dark mode', 'التبديل للوضع الداكن'));
  }
  $('#mode').onclick = e => {
    const apply = () => { HV.mode = HV.mode === 'dark' ? 'light' : 'dark'; root.dataset.mode = HV.mode; HV.store.set('hv_theme', HV.mode); HV.store.set('hv_theme_default_version', '2026-09-25-dark-v5'); drawMode(); };
    if (HV.still || !document.startViewTransition) { apply(); return; }
    const r = e.currentTarget.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    document.startViewTransition(apply).ready.then(() => root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`] },
      { duration: 750, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  };
  function drawNet() {
    const on = navigator.onLine;
    $('#net').innerHTML = `<i></i><span>${on ? L('Online', 'متصل') : L('Offline', 'غير متصل')}</span>`;
    $('#net').className = on ? 'on' : '';
  }
  addEventListener('online', () => { drawNet(); HV.toast(L('You’re back online', 'عاد الاتصال بالإنترنت')); });
  addEventListener('offline', () => { drawNet(); HV.toast(L('Connection lost', 'انقطع الاتصال بالإنترنت')); });

  function setLang(l) {
    const y = scrollY;
    HV.lang = l;
    root.lang = l;
    root.dir = l === 'ar' ? 'rtl' : 'ltr';
    HV.store.set('hv_lang', l);
    drawNav();
    show(HV.route, true);
    movePulse(true);
    goTo(Math.min(y, document.body.scrollHeight), true);
  }

  // ---- routing -----------------------------------------------------------
  const wanted = () => { const h = location.hash.slice(1); return HV.pages[h] ? h : 'home'; };
  const title = () => {
    const names = Object.fromEntries(HV.nav().concat([['login', L('Sign in', 'تسجيل الدخول')], ['admin', L('Admin dashboard', 'لوحة الإدارة')]]));
    return `${names[HV.route]} · ${L('Health Vibe', 'هيلث فايب')}`;
  };
  function show(route, same) {
    ctx && ctx.revert();
    scene && scene.stop();
    scene = null;
    HV.route = route;
    if (route !== 'login') next = '';
    root.dataset.page = route;
    document.title = title();
    $('#main').innerHTML = HV.pages[route]();
    ctx = gsap.context(() => { HV.after[route] && HV.after[route](); if (!HV.still) motion(same); });
    interact();
    if (!same) { scrollTo(0, 0); lenis && lenis.scrollTo(0, { immediate: true, force: true }); }
    ScrollTrigger.refresh();
  }
  function navigate() {
    const to = wanted();
    if (!$('#menu').hidden) menu(false);
    if (to === HV.route) return;
    if (HV.still) { show(to); movePulse(); $('#main').focus({ preventScroll: true }); return; }
    wipe && wipe.kill();
    HV.route = to;
    movePulse();
    wipe = gsap.timeline()
      .set('#wipe', { visibility: 'visible', clipPath: 'inset(100% 0 0 0)' })
      .to('#wipe', { clipPath: 'inset(0% 0 0 0)', duration: 0.5, ease: 'power3.inOut' })
      .fromTo('#wipe path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.55, ease: 'power1.inOut' }, 0.2)
      .add(() => { show(to); $('#main').focus({ preventScroll: true }); })
      .to('#wipe', { clipPath: 'inset(0 0 100% 0)', duration: 0.6, ease: 'power3.inOut' }, '+=0.05')
      .set('#wipe', { visibility: 'hidden' });
  }
  addEventListener('hashchange', navigate);

  // ---- motion shared by all pages ------------------------------------------
  function motion(same) {
    $$('[data-split]').forEach(h => {
      if (same) return;
      SplitText.create(h, { type: 'lines,words', mask: 'words', autoSplit: true, onSplit: s => gsap.from(s.words, { yPercent: 115, rotate: 4, duration: 1.05, stagger: 0.06, ease: 'power4.out', delay: 0.2, onComplete: () => s.revert() }) });
    });
    if (!same && $('[data-in]')) gsap.from('[data-in]', { y: 44, opacity: 0, duration: 1, stagger: 0.1, delay: 0.4 });
    $$('.rise').forEach(el => gsap.from(el, { y: 70, opacity: 0, rotateX: -14, transformPerspective: 900, duration: 1.05, scrollTrigger: { trigger: el, start: 'top 90%' }, delay: (el.parentElement.classList.contains('band') ? 0 : [...el.parentElement.children].indexOf(el) * 0.07) }));
    if (HV.route === 'home') homeMotion();
    if (HV.route === 'login') gsap.fromTo('.l-art path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut', repeat: -1, repeatDelay: 1.2 });
    if (HV.route === 'login') gsap.to('.l-art img', { y: -16, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    if (HV.route === 'report') {
      gsap.from('.sheet', { rotateX: 16, transformPerspective: 1400, transformOrigin: '50% 0', duration: 1.4, delay: 0.3 });
      if ($('.gauge .val')) gsap.fromTo('.gauge .val', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.6, delay: 0.6, ease: 'power2.inOut' });
      if ($('.rng u')) gsap.from('.rng u', { scale: 0, duration: 0.7, delay: 1, stagger: 0.12, ease: 'back.out(2.5)' });
    }
  }
  function homeMotion() {
    gsap.to('.hero-in', { yPercent: 22, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 25%', scrub: true } });
    if (scene) gsap.to(scene.state, { scroll: 1, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.from('.n123', { scale: 0.7, rotateY: 35, transformPerspective: 900, ease: 'none', scrollTrigger: { trigger: '.urgent', start: 'top bottom', end: 'center center', scrub: 0.6 } });

    gsap.matchMedia().add('(min-width: 901px)', () => {
      const cards = $$('.j-card'), items = $$('.journey li');
      gsap.set(cards.slice(1), { yPercent: 175, rotate: 7 });
      gsap.set(items.slice(1), { opacity: 0.38 });
      const tl = gsap.timeline({ defaults: { ease: 'power2.inOut', duration: 1 }, scrollTrigger: { trigger: '.journey', start: 'top top', end: '+=2600', pin: true, scrub: 0.7, anticipatePin: 1 } });
      tl.fromTo('.j-line .live', { clipPath: HV.lang === 'ar' ? 'inset(-20% 0% -20% 100%)' : 'inset(-20% 100% -20% 0%)' }, { clipPath: 'inset(-20% 0% -20% 0%)', duration: 4.4, ease: 'none' }, 0);
      tl.from('.c1 .fakebar i', { scaleX: 0, stagger: 0.12, duration: 0.6 }, 0);
      cards.slice(1).forEach((c, i) => {
        const at = 0.75 + i * 1.2;
        tl.to(cards.slice(0, i + 1), { y: k => -(i + 1 - k) * 30, scale: k => 1 - (i + 1 - k) * 0.06, opacity: k => (i - k > 1 ? 0 : 1) }, at)
          .to(c, { yPercent: 0, rotate: 0 }, at)
          .to(items[i], { opacity: 0.38, duration: 0.4 }, at + 0.2)
          .to(items[i + 1], { opacity: 1, duration: 0.4 }, at + 0.4);
      });
      tl.from('.c4 .arc.on', { strokeDashoffset: 1, duration: 0.7 }, 3.7).from('.c4 .sig path', { strokeDashoffset: 1, duration: 0.8 }, 3.9).to({}, { duration: 0.4 });
    });
  }

  const latin = x => x.trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

  // ---- pointer effects: magnetic buttons and tilting cards ---------------
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches && !HV.still;
  function pointerFx(scope) {
    if (!fine) return;
    $$('[data-mag]', scope).forEach(el => {
      if (el._fx) return;
      el._fx = 1;
      const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' }), y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.28); y((e.clientY - r.top - r.height / 2) * 0.38); });
      el.addEventListener('pointerleave', () => { x(0); y(0); });
    });
    $$('[data-tilt]', scope).forEach(el => {
      if (el._fx) return;
      el._fx = 1;
      let rx, ry;
      el.addEventListener('pointerenter', () => {
        if (rx) return;
        gsap.set(el, { transformPerspective: 900 });
        rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3' });
        ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3' });
      });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        rx && rx((0.5 - py) * 11);
        ry && ry((px - 0.5) * 13);
        el.style.setProperty('--mx', px * 100 + '%');
        el.style.setProperty('--my', py * 100 + '%');
      });
      el.addEventListener('pointerleave', () => { rx && rx(0); ry && ry(0); });
    });
  }

  // ---- per page ----------------------------------------------------------
  HV.after.home = () => {
    scene = HV.lungs($('#lungs'), p => { const w = $('#breathWord'); if (w) { w.textContent = p === 'in' ? L('Breathe in', 'شهيق') : L('Breathe out', 'زفير'); w.parentElement.dataset.phase = p; } });
  };

  function interact() {
    pointerFx(document);
    $$('[data-to]').forEach(a => { a.onclick = e => { e.preventDefault(); if (a.dataset.plan) $('#q-plan').value = a.dataset.plan; goTo(a.dataset.to); }; });
    if (HV.route === 'assessment') assessment();
    if (HV.route === 'clinics') clinics();
    if (HV.route === 'doctors') doctors();
    if (HV.route === 'login') login();
    if (HV.route === 'report' && $('#sendCase')) $('#sendCase').onclick = handOver;
  }

  let orb = null, next = ''; // next: the app screen to open after signing in
  function assessment() {
    const v = HV.visit, box = $('#stepBody');
    const lastStep = 3;
    const checkEmergency = () => {
      const e = $('#emer'), on = HV.isEmergency(v), was = !e.hidden;
      e.hidden = !on;
      if (on && !was) {
        e.innerHTML = `<div><b>${L('This may be an emergency', 'قد تكون هذه حالة طوارئ')}</b><p>${L('Call the ambulance now or go to the nearest emergency department. Don’t wait for a reply from the site.', 'اتصل بالإسعاف الآن أو توجه لأقرب طوارئ، ولا تنتظر ردًا من الموقع.')}</p></div><a class="btn" href="tel:123">${icon('phone', 24)}<span>${n(123)}</span></a>`;
        if (!HV.still) gsap.from(e, { y: -20, scale: 0.96, opacity: 0, duration: 0.5, ease: 'back.out(1.8)' });
      }
    };
    const breathe = () => {
      const rate = v.rr || 14;
      $('#orbText').textContent = v.rr ? L(`Moving at your ${v.rr} breaths a minute`, `يتحرك بمعدلك: ${n(v.rr)} نفسًا في الدقيقة`) : L('Follow the circle and settle your breath', 'اتبع الدائرة وهدّئ تنفسك');
      orb && orb.kill();
      if (HV.still) return;
      orb = gsap.timeline({ repeat: -1, yoyo: true }).to('.a-orb i', { scale: k => 1.5 + k * 0.28, duration: 30 / rate, ease: 'sine.inOut' }).to('.a-orb b', { scale: 1.22, duration: 30 / rate, ease: 'sine.inOut' }, 0);
    };
    const paint = dir => {
      box.innerHTML = HV.stepBody();
      $$('.a-steps li').forEach((li, i) => { li.className = i === v.step ? 'on' : i < v.step ? 'done' : ''; i === v.step ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current'); });
      $('#prev').style.visibility = v.step ? 'visible' : 'hidden';
      $('#next span').textContent = v.step === lastStep ? L('See my report', 'اعرض تقريري') : L('Continue', 'متابعة');
      wire();
      checkEmergency();
      if (dir && !HV.still) gsap.fromTo(box.children, { x: 70 * dir * (HV.lang === 'ar' ? -1 : 1), opacity: 0 }, { x: 0, opacity: 1, duration: 0.6, stagger: 0.06, clearProps: 'transform' });
      HV.refreshScroll();
    };
    const wire = () => {
      $$('[data-flag]').forEach(b => { b.onclick = () => { const k = b.dataset.flag; v.flags = v.flags.includes(k) ? v.flags.filter(x => x !== k) : v.flags.concat(k); b.setAttribute('aria-pressed', v.flags.includes(k)); checkEmergency(); }; });
      $$('[data-set]').forEach(b => { b.onclick = () => { const k = b.dataset.set; v[k] = k === 'breath' ? +b.dataset.val : b.dataset.val; $$(`[data-set="${k}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
      $$('.meas input').forEach(r => {
        const k = r.closest('[data-meas]').dataset.meas;
        const set = () => { v[k] = +r.value; r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); $('#o-' + k).textContent = n(v[k]) + ' ' + r.dataset.unit; r.closest('.meas').classList.remove('off'); checkEmergency(); };
        r.oninput = set;
        r.onchange = () => { set(); if (k === 'rr') breathe(); };
      });
      $$('[data-clear]').forEach(b => { b.onclick = () => { const k = b.dataset.clear; v[k] = null; $('#o-' + k).textContent = L('Not measured', 'لم يُقَس'); b.closest('.meas').classList.add('off'); checkEmergency(); if (k === 'rr') breathe(); }; });
      if ($('#f-name')) { $('#f-name').oninput = e => { v.name = e.target.value; }; $('#f-age').oninput = e => { v.age = latin(e.target.value).replace(/\D/g, ''); }; }
    };
    $('#prev').onclick = () => { if (v.step) { v.step--; paint(-1); } };
    $('#next').onclick = () => {
      if (v.step < lastStep) { v.step++; paint(1); if ($('.a-main').getBoundingClientRect().top < 0) goTo('.a-main'); return; }
      v.done = Date.now();
      v.step = 0;
      location.hash = 'report';
    };
    paint(0);
    breathe();
  }

  /** Hands the answers to the app's own form as a draft. That form asks for history and consent, then sends the case. */
  function handOver() {
    const v = HV.visit, text = x => (x === null ? '' : String(x));
    const fields = {
      oxygenRaw: text(v.spo2), oxygenNotMeasured: v.spo2 === null, mmrcScore: v.breath,
      coughNature: { none: 'none', dry: 'dry', wet: 'productive' }[v.cough] || '', coughLevel: v.cough === 'none' ? 'none' : '',
      symptomDuration: text(v.days), temperatureRaw: text(v.temp), respiratoryRateRaw: text(v.rr),
      criticalSymptoms: v.flags.map(f => ({ blue: 'cyanosis', pain: 'acuteChestPain', blood: 'hemoptysis', speak: 'severeDyspnea' }[f])),
      inlineConsent: false
    };
    try {
      sessionStorage.setItem('hv_respiratory_assessment_session_draft_home', JSON.stringify({
        schemaVersion: '2026-09-draft-v1', status: 'draft', storageEngine: 'sessionStorage', patientId: null, createdBy: null,
        fields, updatedAtClient: new Date().toISOString(), isSubmittedToDoctor: false
      }));
    } catch (e) { /* the form opens empty when storage is blocked */ }
    enter('screen=assessment');
  }

  /** Opens a screen of the app. The app shows its screens only to signed-in people, so others sign in here first. */
  async function enter(query) {
    let user = null;
    try { user = await HV.data.whoIsIn(); } catch (e) { location.href = HV.app(query); return; }
    if (user) { location.href = HV.app(query); return; }
    next = query;
    location.hash = 'login';
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/index.html?screen="]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    enter(a.getAttribute('href').split('?')[1]);
  });

  /** Fills the report page with the signed-in person's last saved assessment. */
  function savedReport() {
    HV.data.latest().then(r => {
      const changed = JSON.stringify(r) !== JSON.stringify(HV.record || null);
      HV.record = r;
      if (changed && HV.route === 'report' && !HV.visit.done) show('report', true);
    }).catch(() => { /* signed out or offline: the page keeps its empty state */ });
  }
  HV.after.report = () => { if (!HV.embedded && !HV.visit.done) savedReport(); };

  function clinics() {
    const list = $('#queue');
    let sorted = false;
    $('#sortQ').onclick = () => {
      sorted = !sorted;
      const items = $$('li', list), before = new Map(items.map(li => [li, li.getBoundingClientRect().top]));
      items.sort((a, b) => (sorted ? a.dataset.r - b.dataset.r || a.dataset.i - b.dataset.i : a.dataset.i - b.dataset.i)).forEach(li => list.append(li));
      $('#qMode').textContent = sorted ? L('By urgency', 'حسب الخطورة') : L('By arrival', 'حسب الوصول');
      $('#sortQ span').textContent = sorted ? L('Back to arrival order', 'ارجع لترتيب الوصول') : L('Put them in order', 'رتّب القائمة');
      if (!HV.still) items.forEach((li, i) => gsap.fromTo(li, { y: before.get(li) - li.getBoundingClientRect().top, zIndex: 9 - i }, { y: 0, duration: 0.85, delay: i * 0.05, ease: 'power3.inOut', clearProps: 'transform,zIndex' }));
    };
    const shown = { x: 0 };
    const calc = first => {
      const g = k => +$('#k-' + k).value;
      const visits = g('doc') * g('vis') * g('day'), hours = visits * g('min') / 60;
      $('#kLine').textContent = L(`${n(visits)} visits × ${n(g('min'))} minutes`, `${n(visits)} كشف × ${n(g('min'))} دقيقة`);
      const put = () => { $('#kHours').textContent = n(Math.round(shown.x)); };
      if (HV.still || first) { shown.x = hours; put(); } else gsap.to(shown, { x: hours, duration: 0.6, overwrite: true, onUpdate: put });
    };
    $$('[data-calc]').forEach(r => { r.oninput = () => { r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%'); $('#ko-' + r.id.slice(2)).textContent = n(+r.value); calc(); }; });
    calc(true);
    $('#askForm').onsubmit = e => {
      e.preventDefault();
      const bad = [['#q-clinic', x => x.trim().length > 1], ['#q-person', x => x.trim().length > 1], ['#q-phone', x => /^[+0-9 ()-]{8,30}$/.test(latin(x))], ['#q-mail', x => /^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(x.trim())]].filter(([s, ok]) => { const good = ok($(s).value); $(s).setAttribute('aria-invalid', !good); return !good; });
      const m = $('#askMsg');
      if (bad.length) { m.textContent = L('Complete the marked fields.', 'أكمل الحقول المحددة.'); $(bad[0][0]).focus(); return; }
      const go = $('#askForm button');
      go.disabled = true;
      m.textContent = L('Sending…', 'جارٍ الإرسال…');
      HV.data.askTrial({ clinic: $('#q-clinic').value.trim(), person: $('#q-person').value.trim(), email: $('#q-mail').value.trim(), phone: latin($('#q-phone').value), plan: $('#q-plan').value })
        .then(id => { $('#askForm').reset(); m.textContent = L(`Received. Your request number is ${id}.`, `وصل طلبك. رقم الطلب: ${id}`); })
        .catch(() => { m.textContent = L('Couldn’t send it. Check the connection and try again.', 'تعذر الإرسال. تحقق من الاتصال وحاول مرة أخرى.'); })
        .finally(() => { go.disabled = false; });
    };
  }

  function doctors() {
    const text = {
      ok: L('The patient’s report opens with your name and signature.', 'يُفتح تقرير المريض باسمك وتوقيعك.'),
      ask: L('The patient gets your question, and the case comes back to you.', 'يصل سؤالك إلى المريض ثم تعود الحالة إليك.'),
      no: L('The patient is told to see a doctor in person. No report opens.', 'يُطلب من المريض زيارة طبيب، ولا يُفتح تقرير.')
    };
    $$('[data-dec]').forEach(b => { b.onclick = () => { $$('[data-dec]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#decText').textContent = text[b.dataset.dec]; if (!HV.still) gsap.fromTo('#decText', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45 }); }; });
  }

  function login() {
    const m = $('#loginMsg'), mail = $('#l-mail'), pass = $('#l-pass');
    const say = (t, bad) => { m.textContent = t; m.classList.toggle('bad', !!bad); if (bad && !HV.still) gsap.fromTo('.l-card', { x: -9 }, { x: 0, duration: 0.6, ease: 'elastic.out(1.4,.3)' }); };
    const why = e => ({
      embedded: L('Sign-in doesn’t work inside another page. Open healthvibes.app directly.', 'الدخول لا يعمل داخل صفحة أخرى. افتح healthvibes.app مباشرة.'),
      'auth/invalid-email': L('That email address isn’t complete.', 'عنوان البريد غير مكتمل.'),
      'auth/too-many-requests': L('Too many tries. Wait a few minutes.', 'محاولات كثيرة. انتظر بضع دقائق.'),
      'auth/popup-closed-by-user': L('The Google window was closed before finishing.', 'أُغلقت نافذة جوجل قبل الانتهاء.'),
      'auth/unauthorized-domain': L('Google sign-in isn’t allowed on this address yet. Use email and password.', 'دخول جوجل غير مفعّل على هذا العنوان بعد. استخدم البريد وكلمة المرور.')
    }[e.code] || (/credential|password|user-not-found/.test(e.code || '') ? L('Email or password is wrong.', 'البريد أو كلمة المرور غير صحيحة.') : L('Couldn’t sign in. Check the connection and try again.', 'تعذر الدخول. تحقق من الاتصال وحاول مرة أخرى.')));
    const run = async (job, after) => {
      const b = $('#loginGo');
      b.disabled = true;
      say(L('One moment…', 'لحظة…'));
      try { await job(); after(); } catch (e) { say(why(e), true); }
      b.disabled = false;
    };
    // Administrators stay here for the dashboard; everyone else continues to their own workspace in the app.
    const inside = async () => {
      say(L('Signed in', 'تم الدخول'));
      if (next) location.href = HV.app(next); else if (await HV.data.isAdmin()) location.hash = 'admin'; else location.href = HV.app();
    };
    // The app sends people here with the screen they wanted and, after a timeout, the reason they were signed out.
    let notice = '';
    try {
      next = next || sessionStorage.getItem('hv_after_sign_in') || '';
      notice = sessionStorage.getItem('hv_sign_in_notice') || '';
      sessionStorage.removeItem('hv_after_sign_in');
      sessionStorage.removeItem('hv_sign_in_notice');
    } catch (e) { /* storage blocked */ }
    if (notice) say(notice);
    else if (next) say(next === 'screen=assessment' ? L('Sign in to continue. Your answers are kept.', 'سجّل الدخول لتكمل، وإجاباتك محفوظة.') : L('Sign in to continue.', 'سجّل الدخول لتكمل.'));
    $('#peek').onclick = e => { const on = pass.type === 'password'; pass.type = on ? 'text' : 'password'; e.currentTarget.setAttribute('aria-pressed', on); };
    $('#loginForm').onsubmit = e => {
      e.preventDefault();
      if (!/^\S+@\S+\.\S+$/.test(mail.value) || !pass.value) { say(L('Enter your email and password.', 'اكتب البريد وكلمة المرور.'), true); return; }
      run(() => HV.data.signIn(mail.value.trim(), pass.value), inside);
    };
    $('#google').onclick = () => run(HV.data.google, inside);
    $('#forgot').onclick = () => {
      if (!/^\S+@\S+\.\S+$/.test(mail.value)) { say(L('Write your email first.', 'اكتب بريدك أولًا.'), true); mail.focus(); return; }
      run(() => HV.data.reset(mail.value.trim()), () => say(L('If this email has an account, a reset link is on its way.', 'إن كان لهذا البريد حساب فسيصله رابط إعادة التعيين.')));
    };
  }

  // Someone who signed in earlier gets their account button, and an administrator the dashboard entry.
  // The Firebase files load for them only, so other visitors' first page stays light.
  let who = '';
  HV.data.onChange(m => {
    const now = (m.user ? 'u' : '') + (m.admin ? 'a' : '');
    if (now === who) return;
    who = now;
    menu(false);
    drawNav();
    movePulse(true);
  });
  if (!HV.embedded && window.indexedDB && indexedDB.databases) {
    indexedDB.databases().then(d => d.some(x => x.name === 'firebaseLocalStorageDb') && HV.data.start()).catch(() => { /* the sign-in page still works */ });
  }

  // ---- start -------------------------------------------------------------
  drawNav();
  show(wanted(), false);
  movePulse(true);
  document.fonts && document.fonts.ready.then(() => { movePulse(true); ScrollTrigger.refresh(); });
  addEventListener('resize', () => movePulse(true));
  addEventListener('scroll', () => root.classList.toggle('scrolled', scrollY > 30), { passive: true });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#menu').hidden) { menu(false); $('#burger').focus(); } });
})();
