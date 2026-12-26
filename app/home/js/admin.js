// Admin dashboard. Shows a number only when the database returned it; otherwise says why there is none.
(function () {
  const { L, n, icon, esc, $, $$ } = HV;
  const S = HV.adminState = { days: 30, data: null, busy: false, error: '' };

  const locked = () => !HV.data.me.admin;
  /** Wraps a reading: a number, or the reason it is missing. */
  function val(key, x, opt) {
    const d = S.data;
    if (locked()) return `<b class="void">${L('No data', 'لا توجد بيانات')}</b>`;
    if (!d) return `<b class="void">${S.busy ? L('Reading…', 'جارٍ القراءة…') : L('No data', 'لا توجد بيانات')}</b>`;
    if (d.errors[key]) return `<b class="void bad">${L('Couldn’t read', 'تعذرت القراءة')}</b>`;
    if (x === null || x === undefined) return `<b class="void">${L('No data', 'لا توجد بيانات')}</b>`;
    return `<b data-count="${x}" ${opt ? `data-opt='${JSON.stringify(opt)}'` : ''}>${n(x, opt)}</b>`;
  }
  const tile = (label, key, x, note, opt, cls) => `<div class="tile ${cls || ''}"><span>${label}</span>${val(key, x, opt)}<small>${note || ''}</small></div>`;
  const missing = (ic, label, why) => `<div class="tile off"><span>${icon(ic, 22)}${label}</span><b class="void">${L('No data', 'لا توجد بيانات')}</b><small>${why}</small></div>`;
  const empty = () => `<p class="empty">${locked() ? L('Opens after an administrator signs in.', 'يظهر بعد دخول حساب الأدمن.') : S.busy ? L('Reading…', 'جارٍ القراءة…') : L('No records in this period.', 'لا توجد سجلات في هذه الفترة.')}</p>`;

  function bars(rows) {
    const max = Math.max(...rows.map(r => r[1] || 0));
    if (!max) return empty();
    return `<div class="bars">${rows.map(r => `<div class="bar-row" title="${esc(r[0])}: ${r[1] === null ? '' : n(r[1])}"><span>${esc(r[0])}</span><div><i style="width:${(r[1] || 0) / max * 100}%"></i></div><b>${r[1] === null ? L('error', 'خطأ') : n(r[1])}</b></div>`).join('')}</div>`;
  }
  const tally = list => Object.entries(list.reduce((o, k) => (k ? (o[k] = (o[k] || 0) + 1, o) : o), {})).sort((a, b) => b[1] - a[1]);

  function series(rows, days) {
    const out = [];
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (days) {
      for (let i = days - 1; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); out.push({ t: +x, c: 0 }); }
    } else {
      const first = rows.length ? new Date(Math.min(...rows.map(r => r.at || Date.now()))) : d;
      for (let x = new Date(first.getFullYear(), first.getMonth(), 1); x <= d; x = new Date(x.getFullYear(), x.getMonth() + 1, 1)) out.push({ t: +x, c: 0 });
    }
    rows.forEach(r => { for (let i = out.length - 1; i >= 0; i--) if (r.at >= out[i].t) { out[i].c++; break; } });
    return out;
  }
  const label = t => HV.date(t, S.days ? { day: 'numeric', month: 'short' } : { month: 'short', year: 'numeric' });

  let ro = null;
  function chart(pts) {
    const box = $('#chart');
    if (!box) return;
    const draw = () => {
      const W = box.clientWidth, H = 260, l = 34, r = 12, b = 30, t = 14;
      const max = Math.max(4, ...pts.map(p => p.c));
      const top = Math.ceil(max / 4) * 4;
      const x = i => l + (pts.length < 2 ? (W - l - r) / 2 : i / (pts.length - 1) * (W - l - r));
      const y = c => H - b - c / top * (H - b - t);
      const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.c).toFixed(1)}`).join('');
      const every = Math.max(1, Math.ceil(pts.length / Math.max(2, Math.floor(W / 110))));
      box.innerHTML = `<svg width="${W}" height="${H}" direction="ltr" role="img" aria-label="${L('Assessments over time', 'التقييمات مع الوقت')}">
        ${[0, 1, 2, 3, 4].map(k => `<line class="gr" x1="${l}" x2="${W - r}" y1="${y(top * k / 4)}" y2="${y(top * k / 4)}"/><text x="${l - 8}" y="${y(top * k / 4) + 4}" text-anchor="end">${n(top * k / 4)}</text>`).join('')}
        ${pts.map((p, i) => (i % every ? '' : `<text x="${x(i)}" y="${H - 8}" text-anchor="${i ? 'middle' : 'start'}">${label(p.t)}</text>`)).join('')}
        <path class="ar" d="${path}L${x(pts.length - 1)} ${H - b}L${x(0)} ${H - b}Z"/><path class="ln" d="${path}"/>
        <g class="cur" hidden><line y1="${t}" y2="${H - b}"/><circle r="5"/></g></svg><div class="tip" hidden></div>`;
      const cur = $('.cur', box), tip = $('.tip', box);
      box.onpointermove = e => {
        const px = e.clientX - box.getBoundingClientRect().left;
        const i = Math.max(0, Math.min(pts.length - 1, Math.round((px - l) / ((W - l - r) / Math.max(1, pts.length - 1)))));
        cur.removeAttribute('hidden');
        $('line', cur).setAttribute('x1', x(i));
        $('line', cur).setAttribute('x2', x(i));
        $('circle', cur).setAttribute('cx', x(i));
        $('circle', cur).setAttribute('cy', y(pts[i].c));
        tip.hidden = false;
        tip.textContent = `${n(pts[i].c)} · ${label(pts[i].t)}`;
        tip.style.left = Math.max(60, Math.min(W - 60, x(i))) + 'px';
      };
      box.onpointerleave = () => { cur.setAttribute('hidden', ''); tip.hidden = true; };
    };
    ro && ro.disconnect();
    ro = new ResizeObserver(draw);
    ro.observe(box);
  }

  function view() {
    const d = S.data, me = HV.data.me;
    const rows = d?.cases?.rows || null;
    const done = rows ? rows.filter(r => r.approved) : null;
    const waits = done ? done.filter(r => r.approvedAt > r.at && r.at).map(r => (r.approvedAt - r.at) / 36e5) : [];
    const wait = waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : null;
    const span = S.days ? L(`Last ${S.days} days`, `آخر ${n(S.days)} ${S.days < 11 ? 'أيام' : 'يومًا'}`) : L('Since the start', 'منذ البداية');
    const no = L('The site doesn’t record this yet. Needs a visit counter with the visitor’s consent.', 'الموقع لا يسجل هذا بعد. يحتاج عدّاد زيارات بموافقة الزائر.');
    const conditions = d ? [
      [L('Breathing and chest', 'التنفس والصدر'), rows ? rows.length : null], [L('Blood pressure', 'ضغط الدم'), d.hypertension], [L('Blood disorders', 'أمراض الدم'), d.blood],
      [L('Weight', 'الوزن'), d.obesity], [L('Diabetes', 'السكري'), d.diabetes]] : [];
    const banner = me.admin ? '' : `<div class="gate">${icon('lock', 34)}<div><h2>${HV.embedded ? L('Live numbers don’t open in this preview', 'الأرقام الحية لا تفتح في هذه المعاينة') : me.user ? L('This account isn’t an administrator', 'هذا الحساب ليس حساب أدمن') : L('Sign in as an administrator', 'ادخل بحساب الأدمن')}</h2>
      <p>${HV.embedded ? L('This link has no connection to your database, so every box says “No data”. The hosted copy reads the real numbers after you sign in.', 'هذا الرابط غير متصل بقاعدة بياناتك، ولذلك تظهر «لا توجد بيانات». النسخة المستضافة تقرأ الأرقام الحقيقية بعد دخولك.') : L('The numbers come straight from the live database, and only an administrator account may read them.', 'الأرقام تأتي مباشرة من قاعدة البيانات الحية، ولا يقرؤها إلا حساب أدمن.')}</p></div>
      ${HV.embedded ? '' : `<a class="btn mint" href="#login"><span>${me.user ? L('Switch account', 'بدّل الحساب') : L('Sign in', 'دخول')}</span></a>`}</div>`;
    return `
    <div class="ad-head"><div><h1>${L('Admin dashboard', 'لوحة الإدارة')}</h1>
      <p class="mut">${d ? L('Read at', 'قُرئت الساعة') + ' ' + HV.date(d.at, { hour: 'numeric', minute: '2-digit' }) : L('Every number is read from the database, or left empty.', 'كل رقم يُقرأ من قاعدة البيانات أو يُترك فارغًا.')}</p></div>
      <div class="ad-tools"><div class="chips" role="group" aria-label="${L('Period', 'الفترة')}">${[7, 30, 90, 0].map(x => `<button type="button" data-days="${x}" aria-pressed="${S.days === x}">${x ? L(`${x} days`, `${n(x)} ${x < 11 ? 'أيام' : 'يومًا'}`) : L('All', 'الكل')}</button>`).join('')}</div>
        <button type="button" class="round" id="adRefresh" aria-label="${L('Refresh', 'تحديث')}" ${me.admin ? '' : 'disabled'}>${icon('refresh')}</button>
        <button type="button" class="round" id="adExport" aria-label="${L('Export as a table', 'تصدير كجدول')}" ${d && !HV.embedded ? '' : 'disabled'}>${icon('down')}</button>
        ${me.admin ? `<a class="btn mint sm" href="${HV.app('screen=admin')}"><span>${L('Manage users and requests', 'إدارة المستخدمين والطلبات')}</span></a>` : ''}
        ${me.user ? `<button type="button" class="btn line" id="adOut"><span>${L('Sign out', 'خروج')}</span></button>` : ''}</div></div>
    ${banner}
    ${S.error ? `<p class="note bad">${S.error}</p>` : ''}
    <div class="tiles">
      ${tile(L('Users', 'المستخدمون'), 'users', d?.users, L('All accounts', 'كل الحسابات'), null, 'lead')}
      ${tile(L('New users', 'مستخدمون جدد'), 'usersNew', d?.usersNew, span)}
      ${tile(L('Doctors', 'الأطباء'), 'doctors', d?.doctors, L('Approved', 'معتمدون'))}
      ${tile(L('Doctor requests', 'طلبات الأطباء'), 'applications', d?.applications, L('Waiting for you', 'بانتظارك'))}
    </div>
    <div class="ad-grid">
      <section class="pan w2"><div class="pan-h"><h2>${L('Assessments', 'التقييمات')}</h2>${tileNum('cases', rows?.length, span)}</div>
        <div id="chart">${rows?.length ? '' : empty()}</div>
        ${rows?.length ? `<details><summary>${L('Show as a table', 'اعرضها كجدول')}</summary><div class="scroll"><table><thead><tr><th>${L('Date', 'التاريخ')}</th><th>${L('Assessments', 'التقييمات')}</th></tr></thead><tbody>${series(rows, S.days).filter(p => p.c).map(p => `<tr><td>${label(p.t)}</td><td>${n(p.c)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
        ${d?.cases?.capped ? `<p class="note">${L('Based on the latest 500 assessments.', 'محسوبة من أحدث ٥٠٠ تقييم.')}</p>` : ''}</section>
      <section class="pan"><h2>${L('Conditions', 'الأمراض')}</h2>${d ? bars(conditions) : empty()}<small class="mut">${L('Records per condition, no names. All dates except breathing.', 'عدد السجلات لكل حالة بلا أسماء. لكل التواريخ ما عدا التنفس.')}</small></section>
      <section class="pan w3 use"><h2>${L('How people use the site', 'استخدام الموقع')}</h2><div class="tiles">${missing('eye', L('Visits', 'الزيارات'), no)}${missing('clock', L('Average time on site', 'متوسط مدة البقاء'), no)}${missing('users', L('Started but didn’t finish', 'بدأوا ولم يكملوا'), L('Saved drafts are private to each patient, so this needs its own counter.', 'المسودات خاصة بكل مريض، لذلك يحتاج هذا عدّادًا مستقلًا.'))}</div></section>
      <section class="pan"><div class="pan-h"><h2>${L('Doctors’ reports', 'تقارير الأطباء')}</h2>${tileNum('cases', done?.length, span)}</div>${done ? bars(tally(done.map(r => r.doctor || L('Name not recorded', 'الاسم غير مسجل'))).slice(0, 6)) : empty()}</section>
      <section class="pan"><h2>${L('Confirmed diagnoses', 'التشخيصات المعتمدة')}</h2>${done ? bars(tally(done.map(r => r.diagnosis)).slice(0, 6)) : empty()}</section>
      <section class="pan"><h2>${L('Priority', 'الأولوية')}</h2>${rows ? bars([[L('Urgent', 'عاجل'), rows.filter(r => r.priority === 'urgent').length], [L('High', 'مرتفع'), rows.filter(r => r.priority === 'high').length], [L('Normal', 'عادي'), rows.filter(r => r.priority === 'normal').length]]) : empty()}</section>
      <section class="pan w3 use"><h2>${L('Service', 'الخدمة')}</h2><div class="tiles">
        ${tile(L('Average wait for a doctor', 'متوسط انتظار الطبيب'), 'cases', wait, L('Hours, until approval', 'بالساعات حتى الاعتماد'), { maximumFractionDigits: 1 })}
        ${tile(L('Waiting for review', 'بانتظار المراجعة'), 'cases', rows ? rows.length - done.length : null, span)}
        ${tile(L('Appointments', 'المواعيد'), 'appointments', d?.appointments ? Object.values(d.appointments).reduce((a, b) => a + b, 0) : null, d?.appointments ? `${n(d.appointments.confirmed)} ${L('confirmed', 'مؤكد')}` : L('All dates', 'كل التواريخ'))}
        ${tile(L('Patient rating', 'تقييم المستخدمين'), 'rating', d?.rating?.avg, d?.rating?.count ? L(`Out of 5, ${d.rating.count} ratings`, `من ٥، عدد ${n(d.rating.count)}`) : L('Out of 5', 'من ٥'), { maximumFractionDigits: 1 })}
        ${tile(L('Clinic requests', 'طلبات العيادات'), 'leads', d?.leads, L('All dates', 'كل التواريخ'))}</div></section>
    </div>`;
  }
  const tileNum = (key, x, note) => `<div class="pan-n">${val(key, x)}<small>${note}</small></div>`;

  async function read() {
    S.busy = true;
    S.error = '';
    render();
    try { S.data = await HV.data.load(S.days); }
    catch (e) { S.error = L('Couldn’t reach the database. Check the connection and refresh.', 'تعذر الوصول لقاعدة البيانات. تحقق من الاتصال ثم حدّث.'); }
    S.busy = false;
    render(true);
  }

  function csv() {
    const d = S.data, rows = d.cases?.rows || [], done = rows.filter(r => r.approved);
    const t = [[L('Metric', 'المؤشر'), L('Value', 'القيمة')], [L('Users', 'المستخدمون'), d.users], [L('New users', 'مستخدمون جدد'), d.usersNew], [L('Doctors', 'الأطباء'), d.doctors],
      [L('Doctor requests', 'طلبات الأطباء'), d.applications], [L('Assessments', 'التقييمات'), d.cases ? rows.length : ''], [L('Doctors’ reports', 'تقارير الأطباء'), d.cases ? done.length : ''],
      [L('Blood pressure', 'ضغط الدم'), d.hypertension], [L('Blood disorders', 'أمراض الدم'), d.blood], [L('Weight', 'الوزن'), d.obesity], [L('Diabetes', 'السكري'), d.diabetes], [L('Clinic requests', 'طلبات العيادات'), d.leads]];
    const text = '\ufeff' + t.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = `health-vibe-${S.days || 'all'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function render(animate) {
    const box = $('#admin');
    if (!box) return;
    box.innerHTML = view();
    const rows = S.data?.cases?.rows;
    if (rows?.length) chart(series(rows, S.days));
    $$('[data-days]', box).forEach(b => { b.onclick = () => { S.days = +b.dataset.days; HV.data.me.admin ? read() : render(); }; });
    $('#adRefresh').onclick = read;
    $('#adExport').onclick = csv;
    if ($('#adOut')) $('#adOut').onclick = () => { S.data = null; HV.data.signOut(); };
    if (animate && !HV.still) {
      $$('[data-count]', box).forEach(el => {
        const end = +el.dataset.count, opt = el.dataset.opt ? JSON.parse(el.dataset.opt) : { maximumFractionDigits: 0 }, o = { x: 0 };
        gsap.to(o, { x: end, duration: 1.1, ease: 'power3.out', onUpdate: () => { el.textContent = n(o.x, opt); }, onComplete: () => { el.textContent = n(end, opt); } });
      });
      gsap.from($$('.bar-row i', box), { scaleX: 0, duration: 1, stagger: 0.05, ease: 'power3.out' });
      const ln = $('.ln', box);
      if (ln) { const len = ln.getTotalLength(); gsap.fromTo(ln, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut' }); }
    }
    HV.refreshScroll();
  }

  HV.pages.admin = () => `<section class="page wrap admin" id="admin">${view()}</section>`;
  HV.after.admin = () => {
    render();
    if (HV.embedded) return;
    if (HV.data.me.admin) { if (!S.data) read(); } else HV.data.start().catch(() => render());
  };
  HV.data.onChange(me => { if (HV.route === 'admin') { if (me.admin && !S.data && !S.busy) read(); else render(); } });
})();
