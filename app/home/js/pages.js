// Page templates. Every string has both languages; only the current one is written to the page.
(function () {
  const { L, n, icon, esc } = HV;
  const v = HV.visit;
  const btn = (href, text, cls) => `<a class="btn ${cls || ''}" href="#${href}" data-mag><span>${text}</span>${icon('arrow', 20)}</a>`;
  const ecg = 'M0 60H150l16-24 20 58 30-86 26 74 14-22H520';

  HV.nav = () => [
    ['home', L('Home', 'الرئيسية')],
    ['assessment', L('Assessment', 'التقييم')],
    ['report', L('Medical report', 'التقرير الطبي')],
    ['clinics', L('Clinics', 'العيادات')],
    ['doctors', L('Doctors', 'الأطباء')]
  ].concat(HV.data.me.admin ? [['admin', L('Admin', 'الإدارة')]] : []);

  // ------------------------------------------------------------------ home --
  HV.pages.home = () => `
  <section class="hero">
    <canvas id="lungs" role="img" aria-label="${L('Moving model of a pair of lungs breathing in and out', 'نموذج متحرك لرئتين تتنفسان')}"></canvas>
    <div class="wrap hero-in">
      <div class="hero-copy">
        <h1 data-split>${L('Take a breath. A doctor reads every result.', 'خُذ نفسًا. كل نتيجة يقرؤها طبيب.')}</h1>
        <p data-in>${L('Enter your symptoms and oxygen reading. A doctor reviews them, and only then does your report open.', 'سجّل أعراضك وقراءة الأكسجين. يراجعها طبيب، وبعدها فقط يُفتح تقريرك.')}</p>
        <div class="row" data-in>${btn('assessment', L('Start the assessment', 'ابدأ التقييم'), 'mint')}<a class="btn line" href="#report" data-mag><span>${L('See the report', 'شاهد التقرير')}</span></a></div>
      </div>
      <div class="breath" data-in><i></i><span id="breathWord">${L('Breathe in', 'شهيق')}</span></div>
    </div>
  </section>

  <section class="journey" id="journey">
    <div class="wrap journey-in">
      <div class="j-text">
        <h2>${L('From symptoms to a signed report', 'من الأعراض إلى تقرير موقّع')}</h2>
        <ol>${[
          [L('You describe it', 'أنت تصف الحالة'), L('Breathlessness, cough, oxygen, temperature. A danger sign shows the ambulance number at once.', 'ضيق النفس والسعال والأكسجين والحرارة. وأي علامة خطر تُظهر رقم الإسعاف فورًا.')],
          [L('It is put in order', 'تُرتَّب الحالات'), L('Clinical rules place urgent cases first in the doctor’s list. This is an aid, not a diagnosis.', 'قواعد سريرية تضع الحالات العاجلة أول قائمة الطبيب. هذا ترتيب مساعد وليس تشخيصًا.')],
          [L('A doctor decides', 'الطبيب يقرر'), L('Approve, reject or ask for more. No result reaches you before that.', 'يعتمد أو يرفض أو يطلب معلومات إضافية. ولا تصلك نتيجة قبل ذلك.')],
          [L('Your report opens', 'يُفتح تقريرك'), L('One clear page with your readings, the doctor’s words and what to do next.', 'صفحة واحدة واضحة فيها قراءاتك وكلام الطبيب والخطوة التالية.')]
        ].map((s, i) => `<li data-step="${i}"><h3>${s[0]}</h3><p>${s[1]}</p></li>`).join('')}</ol>
      </div>
      <div class="j-stage" aria-hidden="true">
        <svg class="j-line" viewBox="0 0 520 120" preserveAspectRatio="none"><path class="base" d="${ecg}"/><path class="live" d="${ecg}"/></svg>
        <div class="j-card c1"><b>${L('Symptoms', 'الأعراض')}</b>
          ${[L('Breathlessness', 'ضيق النفس'), L('Cough', 'السعال'), L('Oxygen', 'الأكسجين')].map((x, i) => `<div class="fakebar"><span>${x}</span><i style="--w:${[62, 38, 80][i]}%"></i></div>`).join('')}</div>
        <div class="j-card c2"><b>${L('Doctor’s list', 'قائمة الطبيب')}</b>
          ${[['r', L('Critical', 'حرج')], ['y', L('Urgent', 'مستعجل')], ['g', L('Routine', 'روتيني')]].map(x => `<div class="q ${x[0]}"><i></i><span>${x[1]}</span></div>`).join('')}</div>
        <div class="j-card c3"><b>${L('Doctor’s decision', 'قرار الطبيب')}</b>
          <div class="dec on">${icon('check', 20)}${L('Approve', 'اعتماد')}</div><div class="dec">${icon('plus', 20)}${L('Ask for more', 'طلب معلومات')}</div><div class="dec">${icon('close', 20)}${L('Reject', 'رفض')}</div></div>
        <div class="j-card c4"><b>${L('Medical report', 'التقرير الطبي')}</b>
          <svg viewBox="0 0 200 110"><path class="arc" d="M20 100a80 80 0 0 1 160 0"/><path class="arc on" pathLength="1" d="M20 100a80 80 0 0 1 160 0"/></svg>
          <div class="sig"><svg viewBox="0 0 160 50"><path pathLength="1" d="M6 36c14-30 24-32 22-8-2 16 14-18 22-14s-8 24 6 16 12-22 22-18-2 20 12 14 20-16 62-12"/></svg></div></div>
      </div>
    </div>
  </section>

  <section class="band wrap">
    <h2 class="rise">${L('Five conditions, one place', 'خمس حالات في مكان واحد')}</h2>
    <div class="conds">${[
      ['lungs', L('Breathing and chest', 'التنفس والصدر'), L('The full assessment: symptoms, oxygen, breathing rate and a doctor’s review.', 'التقييم الكامل: الأعراض والأكسجين ومعدل التنفس ومراجعة الطبيب.'), L('Open the tracker', 'افتح المتابعة')],
      ['heart', L('Blood pressure', 'ضغط الدم'), L('Pressure and pulse readings over time.', 'قراءات الضغط والنبض مع الوقت.'), L('Open the tracker', 'افتح المتابعة')],
      ['drop', L('Blood disorders', 'أمراض الدم'), L('Haemoglobin and pain episodes.', 'الهيموجلوبين ونوبات الألم.'), L('Open the tracker', 'افتح المتابعة')],
      ['scale', L('Weight', 'الوزن'), L('Body mass index and its trend.', 'مؤشر كتلة الجسم واتجاهه.'), L('Open the tracker', 'افتح المتابعة')],
      ['sugar', L('Diabetes', 'السكري'), L('Fasting, random and three-month sugar.', 'السكر الصائم والعشوائي والتراكمي.'), L('Coming soon', 'قريبًا')]
    ].map((c, i) => `<article class="cond rise ${i ? '' : 'big'} ${i === 4 ? 'soon' : ''}" data-tilt>
        <span class="orb">${icon(c[0], i ? 34 : 72)}</span><h3>${c[1]}</h3><p>${c[2]}</p>
        ${i ? (i === 4 ? `<em>${c[3]}</em>` : `<a class="txt stretch" href="${HV.app('screen=' + ['', 'hypertension', 'blood-disorders', 'obesity'][i])}">${c[3]}</a>`) : btn('assessment', L('Start', 'ابدأ'), 'dark')}</article>`).join('')}</div>
  </section>

  <section class="urgent">
    <div class="wrap urgent-in">
      <a class="n123" href="tel:123" data-tilt aria-label="${L('Call the ambulance, 123', 'اتصل بالإسعاف 123')}">${n(123)}</a>
      <div>
        <h2>${L('Can’t breathe? Don’t fill in a form.', 'لا تستطيع التنفس؟ لا تملأ نموذجًا.')}</h2>
        <p>${L('Blue lips, sudden chest pain, coughing blood or trouble speaking means an ambulance now, not an app.', 'زرقة الشفاه أو ألم صدر مفاجئ أو سعال مصحوب بدم أو صعوبة في الكلام تعني الإسعاف الآن، لا التطبيق.')}</p>
        <p class="fine">${L('The ordering model has been tested on synthetic data only and is not clinically validated, which is why a doctor decides every time.', 'نموذج الترتيب اختُبر على بيانات صناعية فقط ولم يُعتمد سريريًا، ولهذا يقرر الطبيب في كل مرة.')}</p>
      </div>
    </div>
  </section>

  <section class="band wrap">
    <h2 class="rise">${L('Where do you come in?', 'من أين تدخل؟')}</h2>
    <div class="doors">${[
      ['user', 'assessment', L('I’m a patient', 'أنا مريض'), L('Start an assessment and follow your report.', 'ابدأ التقييم وتابع تقريرك.')],
      ['doctor', 'doctors', L('I’m a doctor', 'أنا طبيب'), L('Apply for verification and review your cases.', 'قدّم طلب التوثيق وراجع حالاتك.')],
      ['clinic', 'clinics', L('I run a clinic', 'أدير عيادة'), L('Try it free for 30 days with three doctors.', 'جرّبه ٣٠ يومًا مجانًا مع ثلاثة أطباء.')]
    ].map(d => `<a class="door rise" href="#${d[1]}" data-tilt>${icon(d[0], 44)}<h3>${d[2]}</h3><p>${d[3]}</p><span class="go">${icon('arrow', 24)}</span></a>`).join('')}</div>
  </section>`;

  // ------------------------------------------------------------ assessment --
  const FLAGS = () => [
    ['blue', L('Blue lips or face', 'زرقة الشفاه أو الوجه')],
    ['pain', L('Sudden, severe chest pain', 'ألم صدر حاد ومفاجئ')],
    ['blood', L('Coughing up blood', 'سعال مصحوب بدم')],
    ['speak', L('Too breathless to speak', 'ضيق نفس يمنع الكلام')]
  ];
  HV.breathText = () => [
    L('Only with hard exercise', 'مع المجهود الشديد فقط'),
    L('When hurrying or going uphill', 'عند الإسراع أو صعود مرتفع'),
    L('I walk slower than others my age', 'أمشي أبطأ ممن في عمري'),
    L('I stop after about 100 metres', 'أتوقف بعد نحو ١٠٠ متر'),
    L('Even when dressing', 'حتى عند ارتداء الملابس')
  ];
  HV.coughText = () => ({ none: L('No cough', 'لا يوجد سعال'), dry: L('Dry', 'جاف'), wet: L('With phlegm', 'مع بلغم') });

  const steps = () => [L('Danger signs', 'علامات الخطر'), L('Symptoms', 'الأعراض'), L('Readings', 'القياسات'), L('Check', 'المراجعة')];
  const slider = (id, label, min, max, step, unit, start) => {
    const has = v[id] !== null;
    return `<div class="meas ${has ? '' : 'off'}" data-meas="${id}">
      <div class="meas-top"><label for="f-${id}">${label}</label><output id="o-${id}">${has ? n(v[id]) + ' ' + unit : L('Not measured', 'لم يُقَس')}</output></div>
      <input type="range" id="f-${id}" min="${min}" max="${max}" step="${step}" value="${has ? v[id] : start}" data-unit="${unit}" style="--p:${((has ? v[id] : start) - min) / (max - min) * 100}%">
      <button type="button" class="txt" data-clear="${id}">${L('I didn’t measure it', 'لم أقِسه')}</button></div>`;
  };

  HV.stepBody = () => {
    if (v.step === 0) return `<h2>${L('Any of these right now?', 'هل لديك أي من هذه الآن؟')}</h2>
      <div class="flags">${FLAGS().map(f => `<button type="button" class="flag" data-flag="${f[0]}" aria-pressed="${v.flags.includes(f[0])}">${icon('alert', 26)}<span>${f[1]}</span></button>`).join('')}</div>
      <p class="mut">${L('If none applies, continue.', 'إن لم ينطبق شيء، تابع.')}</p>`;
    if (v.step === 1) return `<h2>${L('How does breathing feel?', 'كيف تشعر أثناء التنفس؟')}</h2>
      <fieldset><legend>${L('When do you get breathless?', 'متى تشعر بضيق النفس؟')}</legend><div class="scale">${HV.breathText().map((x, i) => `<button type="button" data-set="breath" data-val="${i}" aria-pressed="${v.breath === i}"><i style="--s:${0.35 + i * 0.16}"></i><span>${x}</span></button>`).join('')}</div></fieldset>
      <fieldset><legend>${L('Cough', 'السعال')}</legend><div class="chips">${Object.entries(HV.coughText()).map(([k, x]) => `<button type="button" data-set="cough" data-val="${k}" aria-pressed="${v.cough === k}">${x}</button>`).join('')}</div></fieldset>
      ${slider('days', L('How long has it lasted?', 'منذ متى بدأت الأعراض؟'), 1, 60, 1, L('days', 'يوم'), 3)}`;
    if (v.step === 2) return `<h2>${L('Your readings', 'قياساتك')}</h2><p class="mut">${L('Move a slider only if you measured it.', 'حرّك المؤشر فقط إذا كنت قد قِست القيمة.')}</p>
      ${slider('spo2', L('Blood oxygen', 'أكسجين الدم'), 70, 100, 1, L('%', '٪'), 97)}
      ${slider('rr', L('Breaths per minute', 'عدد الأنفاس في الدقيقة'), 8, 45, 1, L('/min', 'في الدقيقة'), 16)}
      ${slider('temp', L('Temperature', 'درجة الحرارة'), 34, 42, 0.1, L('°C', '°م'), 37)}`;
    return `<h2>${L('Check before sending', 'راجع قبل الإرسال')}</h2>
      <div class="two"><div class="field"><label for="f-name">${L('Name on the report', 'الاسم في التقرير')}</label><input id="f-name" autocomplete="off" maxlength="60" value="${esc(v.name)}"></div>
      <div class="field"><label for="f-age">${L('Age', 'العمر')}</label><input id="f-age" inputmode="numeric" maxlength="3" value="${esc(v.age)}"></div></div>
      <dl class="sum">${HV.summary().map(r => `<div><dt>${r[0]}</dt><dd class="${r[1] ? '' : 'none'}">${r[1] || L('Not entered', 'لم يُدخل')}</dd></div>`).join('')}</dl>
      <p class="note">${L('Nothing has been sent yet. Continue to add your history, give consent and send it to the doctor. Your answers go with you.', 'لم يُرسل شيء بعد. تابع لتضيف تاريخك المرضي وتوافق ثم ترسل للطبيب، وستنتقل إجاباتك معك.')}</p>`;
  };
  HV.summary = (v = HV.visit) => [
    [L('Breathlessness', 'ضيق النفس'), v.breath === null ? '' : HV.breathText()[v.breath]],
    [L('Cough', 'السعال'), v.cough ? HV.coughText()[v.cough] : ''],
    [L('Duration', 'المدة'), v.days === null ? '' : n(v.days) + ' ' + L(v.days === 1 ? 'day' : 'days', 'يوم')],
    [L('Blood oxygen', 'أكسجين الدم'), v.spo2 === null ? '' : n(v.spo2) + L('%', '٪')],
    [L('Breaths per minute', 'الأنفاس في الدقيقة'), v.rr === null ? '' : n(v.rr)],
    [L('Temperature', 'الحرارة'), v.temp === null ? '' : n(v.temp) + ' ' + L('°C', '°م')]
  ];

  HV.pages.assessment = () => `
  <section class="page wrap assess">
    <div class="a-side">
      <h1 data-split>${L('Breathing assessment', 'تقييم التنفس')}</h1>
      <ol class="a-steps">${steps().map((s, i) => `<li class="${i === v.step ? 'on' : i < v.step ? 'done' : ''}">${s}</li>`).join('')}</ol>
      <div class="a-orb" aria-hidden="true"><i></i><i></i><i></i><b></b></div>
      <p class="mut" id="orbText"></p>
    </div>
    <div class="a-main" data-in>
      <div id="emer" class="emer" role="alert" hidden></div>
      <div id="stepBody">${HV.stepBody()}</div>
      <div class="a-foot"><button type="button" class="btn line" id="prev"><span>${L('Back', 'السابق')}</span></button><button type="button" class="btn mint" id="next" data-mag><span></span>${icon('arrow', 20)}</button></div>
    </div>
  </section>`;

  // ---------------------------------------------------------------- report --
  const R = 92, A0 = 150, SPAN = 240;
  const at = (deg, r) => [130 + r * Math.cos(deg * Math.PI / 180), 130 + r * Math.sin(deg * Math.PI / 180)].map(x => x.toFixed(1));
  const arc = (a, b, r) => `M${at(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${at(b, r)}`;
  const deg = x => A0 + (x - 70) / 30 * SPAN;
  function gauge(x) {
    const tone = x === null ? '' : x < 92 ? 'r' : x < 95 ? 'y' : 'g';
    const word = x === null ? L('Not measured', 'لم يُقَس') : x < 92 ? L('Dangerously low', 'منخفض بدرجة خطرة') : x < 95 ? L('Below normal', 'أقل من الطبيعي') : L('Normal range', 'في النطاق الطبيعي');
    return `<div class="gauge ${tone}"><svg viewBox="0 0 260 214" role="img" aria-label="${L('Blood oxygen', 'أكسجين الدم')}: ${x === null ? word : n(x) + '%, ' + word}">
      <path class="z r" d="${arc(deg(70), deg(91.6), R + 16)}"/><path class="z y" d="${arc(deg(92.4), deg(94.6), R + 16)}"/><path class="z g" d="${arc(deg(95.4), deg(100), R + 16)}"/>
      <path class="track" d="${arc(A0, A0 + SPAN, R)}"/>${x === null ? '' : `<path class="val" pathLength="1" style="--v:1" d="${arc(A0, Math.max(deg(x), A0 + 1), R)}"/>`}
      <text class="tk" x="${at(deg(92), R + 32)[0]}" y="${at(deg(92), R + 32)[1]}">${n(92)}</text><text class="tk" x="${at(deg(95), R + 32)[0]}" y="${+at(deg(95), R + 32)[1] + 6}">${n(95)}</text>
      <text class="big" x="130" y="142">${x === null ? '—' : n(x)}</text><text class="un" x="130" y="168">${L('% oxygen', '٪ أكسجين')}</text></svg><strong>${word}</strong></div>`;
  }
  const range = (label, x, min, max, lo, hi, unit) => {
    const pc = y => Math.max(0, Math.min(100, (y - min) / (max - min) * 100));
    const out = x !== null && (x < lo || x > hi);
    return `<div class="rng ${out ? 'out' : ''}"><div><span>${label}</span><b>${x === null ? '—' : n(x) + ' ' + unit}</b></div>
      <div class="bar"><i style="inset-inline-start:${pc(lo)}%;width:${pc(hi) - pc(lo)}%"></i>${x === null ? '' : `<u style="inset-inline-start:${pc(x)}%"></u>`}</div>
      <small>${L('Usual adult range', 'المعتاد للبالغين')} ${n(lo)}–${n(hi)}</small></div>`;
  };

  HV.pages.report = () => {
    const saved = !HV.visit.done && HV.record;
    const v = saved || HV.visit;
    const ok = !!(saved && saved.approved);
    const any = v.done || v.spo2 !== null || v.breath !== null || v.rr !== null || v.temp !== null;
    const emer = HV.isEmergency(v);
    return `
  <section class="page wrap report">
    <div class="r-head">
      <div><h1 data-split>${L('Medical report', 'التقرير الطبي')}</h1>
      <p class="mut" data-in>${ok ? L('Your doctor approved this report. Open it to see the treatment plan and the signature.', 'اعتمد طبيبك هذا التقرير. افتحه لترى خطة العلاج والتوقيع.') : saved ? L('Your answers reached us. The doctor’s part opens after approval.', 'وصلت إجاباتك. يُفتح جزء الطبيب بعد الاعتماد.') : any ? L('Filled from the answers you just gave. It has not been sent to a doctor yet.', 'ممتلئ من إجاباتك الآن، ولم يُرسل إلى الطبيب بعد.') : L('No readings yet. Finish the assessment and this page fills in, or sign in to see your saved report.', 'لا توجد قراءات بعد. أكمل التقييم وستمتلئ هذه الصفحة، أو سجّل الدخول لترى تقريرك المحفوظ.')}</p></div>
      <div class="row" data-in>${ok ? `<a class="btn mint" href="${HV.app('screen=report&caseId=' + encodeURIComponent(saved.id))}" data-mag><span>${L('Open the signed report', 'افتح التقرير الموقّع')}</span>${icon('arrow', 20)}</a>` : saved ? `<a class="btn mint" href="${HV.app('screen=pending&caseId=' + encodeURIComponent(saved.id))}" data-mag><span>${L('Follow my case', 'تابع حالتي')}</span>${icon('arrow', 20)}</a>` : any ? `${btn('assessment', L('Edit answers', 'عدّل الإجابات'), 'line')}<button type="button" class="btn mint" id="sendCase" data-mag><span>${L('Continue and send', 'تابع وأرسل للطبيب')}</span>${icon('arrow', 20)}</button>` : btn('assessment', L('Start the assessment', 'ابدأ التقييم'), 'mint')}</div>
    </div>
    <article class="sheet" data-in>
      <header><img src="img/logo-mark.webp" alt="" width="76" height="52"><div><b>${L('Health Vibe', 'هيلث فايب')}</b><span>${L('Breathing assessment report', 'تقرير تقييم التنفس')}</span></div>
        <span class="stamp ${ok ? 'ok' : ''}">${ok ? icon('check', 18) + L('Approved by a doctor', 'اعتمده طبيب') : saved ? icon('clock', 18) + L('With the doctor', 'لدى الطبيب') : any ? icon('clock', 18) + L('Not sent yet', 'لم يُرسل بعد') : L('No readings yet', 'لا توجد قراءات')}</span></header>
      ${emer ? `<div class="s-emer">${icon('alert', 26)}<div><b>${L('These answers include a danger sign', 'الإجابات تتضمن علامة خطر')}</b><p>${L('Call 123 or go to the nearest emergency department now. Don’t wait for this report.', 'اتصل بالإسعاف ١٢٣ أو توجه لأقرب طوارئ الآن، ولا تنتظر هذا التقرير.')}</p></div></div>` : ''}
      <dl class="who"><div><dt>${L('Patient', 'المريض')}</dt><dd>${esc(v.name) || '—'}</dd></div><div><dt>${L('Age', 'العمر')}</dt><dd>${/^\d+$/.test(v.age) ? n(+v.age) : '—'}</dd></div>
        <div><dt>${L('Date', 'التاريخ')}</dt><dd>${v.done ? HV.date(v.done, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</dd></div><div><dt>${L('Reviewing doctor', 'الطبيب المراجع')}</dt><dd>${saved && saved.doctor ? esc(saved.doctor) : L('Not assigned', 'لم يُحدد')}</dd></div></dl>
      <div class="s-grid">
        ${gauge(v.spo2)}
        <div class="s-vit">${range(L('Breaths per minute', 'الأنفاس في الدقيقة'), v.rr, 8, 45, 12, 20, '')}${range(L('Temperature', 'درجة الحرارة'), v.temp, 34, 42, 36.1, 37.2, L('°C', '°م'))}
          <dl class="mini">${HV.summary(v).slice(0, 3).map(r => `<div><dt>${r[0]}</dt><dd>${r[1] || '—'}</dd></div>`).join('')}</dl></div>
      </div>
      ${ok ? `<div class="doc"><div class="lock">${icon('check', 28)}</div><div><h2>${L('The doctor’s diagnosis', 'تشخيص الطبيب')}</h2><p class="dx">${esc(saved.diagnosis) || L('Written in the signed report.', 'مكتوب في التقرير الموقّع.')}</p></div></div>` : `<div class="doc"><div class="lock">${icon('lock', 26)}</div><div><h2>${L('The doctor’s part', 'جزء الطبيب')}</h2><p>${L('Diagnosis, treatment and next steps appear here after a doctor approves. Nothing is written automatically.', 'يظهر هنا التشخيص والعلاج والخطوات التالية بعد اعتماد الطبيب. لا يُكتب شيء تلقائيًا.')}</p></div></div>
      <div class="s-lines">${[L('Diagnosis', 'التشخيص'), L('Treatment', 'العلاج'), L('Follow-up', 'المتابعة')].map(x => `<div><span>${x}</span><i></i></div>`).join('')}</div>`}
      <footer><ol class="track4">${[[L('Entered', 'أُدخل'), any], [L('Received', 'استُلم'), !!saved], [L('Reviewed', 'رُوجع'), ok], [L('Approved', 'اعتُمد'), ok]].map(x => `<li class="${x[1] ? 'on' : ''}">${x[0]}</li>`).join('')}</ol>
        <div class="seal"><span>${L('Signature and verification code after approval', 'التوقيع ورمز التحقق بعد الاعتماد')}</span></div></footer>
    </article>
  </section>`;
  };

  // --------------------------------------------------------------- clinics --
  HV.queue = [
    ['g', () => L('Routine follow-up', 'متابعة روتينية')], ['y', () => L('Cough for days, oxygen slightly low', 'سعال منذ أيام وأكسجين أقل قليلًا')],
    ['g', () => L('Mild cold', 'نزلة برد خفيفة')], ['r', () => L('Very low oxygen', 'أكسجين منخفض جدًا')], ['y', () => L('Asthma flare', 'أزمة ربو')]
  ];
  HV.pages.clinics = () => `
  <section class="c-hero">
    <div class="wrap c-hero-in">
      <div><h1 data-split>${L('Who should the doctor see first?', 'من يجب أن يراه الطبيب أولًا؟')}</h1>
        <p data-in>${L('Patients fill in symptoms before they arrive. Your list opens already in order.', 'يسجل المرضى أعراضهم قبل الوصول، فتُفتح قائمتك مرتبة.')}</p>
        <div class="row" data-in><button class="btn mint" type="button" id="sortQ" data-mag><span>${L('Put them in order', 'رتّب القائمة')}</span></button><a class="btn line" href="#clinics" data-to="#ask"><span>${L('Request a trial', 'اطلب تجربة')}</span></a></div></div>
      <div class="board" data-in><div class="board-top"><b>${L('Waiting now', 'في الانتظار الآن')}</b><span id="qMode">${L('By arrival', 'حسب الوصول')}</span></div>
        <ul id="queue">${HV.queue.map((q, i) => `<li class="q ${q[0]}" data-r="${{ r: 0, y: 1, g: 2 }[q[0]]}" data-i="${i}"><i></i><span>${q[1]()}</span><em>${{ r: L('Critical', 'حرج'), y: L('Urgent', 'مستعجل'), g: L('Routine', 'روتيني') }[q[0]]}</em></li>`).join('')}</ul>
        <small>${L('Illustration, not real patients', 'مثال توضيحي، ليسوا مرضى حقيقيين')}</small></div>
    </div>
  </section>

  <section class="band wrap calc">
    <div class="rise"><h2>${L('How much time would you get back?', 'كم من الوقت ستسترد؟')}</h2><p class="mut">${L('Your own numbers, simple multiplication. No assumptions added.', 'أرقامك أنت وعملية ضرب بسيطة، بلا افتراضات مضافة.')}</p>
      ${[['doc', L('Doctors', 'الأطباء'), 1, 30, 3], ['vis', L('Visits per doctor per day', 'كشوفات كل طبيب يوميًا'), 5, 80, 20], ['min', L('Minutes saved per visit', 'الدقائق الموفرة في كل كشف'), 1, 15, 3], ['day', L('Working days per month', 'أيام العمل في الشهر'), 10, 30, 22]]
        .map(x => `<div class="meas"><div class="meas-top"><label for="k-${x[0]}">${x[1]}</label><output id="ko-${x[0]}">${n(x[4])}</output></div><input type="range" data-calc id="k-${x[0]}" min="${x[2]}" max="${x[3]}" value="${x[4]}" style="--p:${(x[4] - x[2]) / (x[3] - x[2]) * 100}%"></div>`).join('')}</div>
    <div class="calc-out rise" data-tilt><b id="kHours"></b><span>${L('hours a month', 'ساعة في الشهر')}</span><p id="kLine"></p></div>
  </section>

  <section class="band plans-band"><div class="wrap">
    <h2 class="rise">${L('Start free, then pick a size', 'ابدأ مجانًا ثم اختر الحجم')}</h2>
    <div class="plans">${[
      ['pilot', L('Trial', 'التجربة'), L('Free', 'مجانًا'), L('for 30 days', 'لمدة ٣٠ يومًا'), [L('One clinic', 'عيادة واحدة'), L('Up to 3 doctors', 'حتى ٣ أطباء'), L('No bank card', 'بدون بطاقة بنكية')]],
      ['solo', L('One doctor', 'طبيب واحد'), n(1250), L('EGP a month', 'جنيه شهريًا'), [L('One doctor account', 'حساب طبيب واحد'), L('Up to 200 assessments a month', 'حتى ٢٠٠ تقييم شهريًا'), L('Digital reports', 'تقارير رقمية')]],
      ['center', L('Medical centre', 'مركز طبي'), n(2950), L('EGP a month', 'جنيه شهريًا'), [L('Up to 5 doctors', 'حتى ٥ أطباء'), L('Unlimited assessments', 'تقييمات بلا حد'), L('Your logo on reports', 'شعارك على التقارير'), L('Performance dashboard', 'لوحة متابعة الأداء')]],
      ['enterprise', L('Hospital or group', 'مستشفى أو مجموعة'), L('By branches', 'حسب الفروع'), L('agreed in the contract', 'يُحدد في العقد'), [L('Unlimited doctors and branches', 'أطباء وفروع بلا حد'), L('Links to your systems', 'ربط بأنظمتكم'), L('Account manager', 'مدير حساب')]]
    ].map(p => `<article class="plan rise ${p[0]}" data-tilt><h3>${p[1]}</h3><div class="price ${p[0] === 'enterprise' || p[0] === 'pilot' ? 'w' : ''}">${p[2]}</div><small>${p[3]}</small><ul>${p[4].map(f => `<li>${icon('check', 20)}${f}</li>`).join('')}</ul><a class="btn ${p[0] === 'pilot' ? 'mint' : 'line'}" href="#clinics" data-to="#ask" data-plan="${p[0]}"><span>${L('Choose', 'اختر')}</span></a></article>`).join('')}</div>
    
  </div></section>

  <section class="band wrap ask" id="ask">
    <div class="rise"><h2>${L('Request a trial', 'اطلب تجربة')}</h2><p class="mut">${L('A few answers. We call you back.', 'إجابات قليلة، ثم نتصل بك.')}</p></div>
    <form id="askForm" class="rise" novalidate>
      <div class="field"><label for="q-clinic">${L('Clinic name', 'اسم العيادة')}</label><input id="q-clinic" autocomplete="organization"></div>
      <div class="field"><label for="q-person">${L('Your name', 'اسمك')}</label><input id="q-person" autocomplete="name"></div>
      <div class="field"><label for="q-phone">${L('Phone', 'رقم الهاتف')}</label><input id="q-phone" type="tel" autocomplete="tel"></div>
      <div class="field"><label for="q-mail">${L('Email', 'البريد الإلكتروني')}</label><input id="q-mail" type="email" autocomplete="email" dir="ltr"></div>
      <div class="field wide"><label for="q-plan">${L('Plan', 'الباقة')}</label><select id="q-plan"><option value="pilot">${L('Trial', 'التجربة')}</option><option value="solo">${L('One doctor', 'طبيب واحد')}</option><option value="center">${L('Medical centre', 'مركز طبي')}</option><option value="enterprise">${L('Hospital or group', 'مستشفى أو مجموعة')}</option></select></div>
      <button class="btn mint" data-mag><span>${L('Send request', 'أرسل الطلب')}</span>${icon('arrow', 20)}</button>
      <p class="msg" id="askMsg" role="status"></p>
    </form>
  </section>`;

  // --------------------------------------------------------------- doctors --
  HV.pages.doctors = () => `
  <section class="page wrap docs">
    <div class="docs-in"><div><h1 data-split>${L('You make the decision. We keep the list.', 'القرار لك، والقائمة علينا.')}</h1>
      <p class="lead" data-in>${L('Independent doctors review the cases assigned to them and sign their own reports.', 'يراجع الأطباء المستقلون الحالات المسندة إليهم ويوقّعون تقاريرهم بأنفسهم.')}</p>
      <div class="row" data-in><a class="btn mint" href="${HV.app('doctorApply=1')}" data-mag><span>${L('Apply for verification', 'قدّم طلب التوثيق')}</span>${icon('arrow', 20)}</a><a class="btn line" href="${HV.app('screen=doctor')}" data-mag><span>${L('Open my cases', 'افتح حالاتي')}</span></a></div></div>
      <div class="case" data-in data-tilt aria-label="${L('Try the decision buttons', 'جرّب أزرار القرار')}">
        <div class="case-top"><span class="pill y">${L('Urgent', 'مستعجل')}</span><small>${L('Illustration', 'مثال توضيحي')}</small></div>
        <h3>${L('Breathing assessment', 'تقييم تنفس')}</h3>
        <ul><li>${L('Dry cough', 'سعال جاف')}</li><li>${L('Breathless when hurrying', 'ضيق نفس عند الإسراع')}</li><li>${L('Oxygen slightly low', 'أكسجين أقل قليلًا من الطبيعي')}</li></ul>
        <div class="case-act"><button type="button" data-dec="ok">${icon('check', 20)}${L('Approve', 'اعتماد')}</button><button type="button" data-dec="ask">${icon('plus', 20)}${L('Ask', 'استفسار')}</button><button type="button" data-dec="no">${icon('close', 20)}${L('Reject', 'رفض')}</button></div>
        <p id="decText" role="status">${L('Choose a decision to see what the patient gets.', 'اختر قرارًا لترى ما يصل إلى المريض.')}</p></div></div>
  </section>
  <section class="band wrap"><h2 class="rise">${L('Three steps to join', 'ثلاث خطوات للانضمام')}</h2>
    <ol class="join">${[
      ['user', L('Open a doctor account', 'افتح حساب طبيب'), L('Use your professional details.', 'استخدم بياناتك المهنية.')],
      ['file', L('Send your documents', 'أرسل مستنداتك'), L('Registration and practice licence.', 'القيد وترخيص مزاولة المهنة.')],
      ['doctor', L('Start reviewing', 'ابدأ المراجعة'), L('Access opens after your documents are approved.', 'يُفتح الوصول بعد اعتماد مستنداتك.')]
    ].map(s => `<li class="rise">${icon(s[0], 40)}<h3>${s[1]}</h3><p>${s[2]}</p></li>`).join('')}</ol></section>`;

  // ----------------------------------------------------------------- login --
  HV.pages.login = () => `
  <section class="login">
    <div class="l-art" aria-hidden="true"><img src="img/logo-mark.webp" alt=""><svg viewBox="0 0 520 120" preserveAspectRatio="none"><path pathLength="1" d="${ecg}"/></svg></div>
    <div class="l-form"><div class="l-card" data-in>
      <h1>${L('Sign in', 'تسجيل الدخول')}</h1>
      <form id="loginForm" novalidate>
        <div class="field"><label for="l-mail">${L('Email', 'البريد الإلكتروني')}</label><input id="l-mail" type="email" autocomplete="username" dir="ltr"></div>
        <div class="field"><label for="l-pass">${L('Password', 'كلمة المرور')}</label><div class="pw"><input id="l-pass" type="password" autocomplete="current-password" dir="ltr"><button type="button" id="peek" aria-pressed="false" aria-label="${L('Show password', 'إظهار كلمة المرور')}">${icon('eye')}</button></div></div>
        <button type="button" class="txt" id="forgot">${L('Forgot your password?', 'نسيت كلمة المرور؟')}</button>
        <button class="btn mint full" id="loginGo" data-mag><span>${L('Sign in', 'دخول')}</span>${icon('arrow', 20)}</button>
        <button type="button" class="btn line full" id="google"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.6a4.800 4.800 0 0 1-2.100 3.100v2.6h3.400c2-1.800 3.100-4.5 3.100-7.600Z"/><path fill="#34A853" d="M12 22.5c2.800 0 5.200-.9 6.900-2.6l-3.400-2.6a6.300 6.300 0 0 1-9.400-3.300H2.6v2.700a10.5 10.5 0 0 0 9.400 5.800Z"/><path fill="#FBBC05" d="M6.100 14a6.300 6.300 0 0 1 0-4V7.300H2.6a10.5 10.5 0 0 0 0 9.400Z"/><path fill="#EA4335" d="M12 5.700c1.5 0 2.900.5 4 1.600l3-3A10.5 10.5 0 0 0 2.6 7.300L6.100 10A6.300 6.300 0 0 1 12 5.700Z"/></svg><span>${L('Continue with Google', 'المتابعة بحساب جوجل')}</span></button>
        <p class="msg" id="loginMsg" role="status"></p>
      </form>
      <p class="mut">${L('No account yet?', 'ليس لديك حساب؟')} <a href="${HV.app('action=signup')}">${L('Create an account', 'أنشئ حسابًا')}</a></p>
    </div></div>
  </section>`;

  HV.footer = () => `<div class="wrap"><div class="f-top"><img src="img/logo-mark.webp" alt="${L('Health Vibe', 'هيلث فايب')}" width="110" height="75"><nav aria-label="${L('Footer', 'روابط أسفل الصفحة')}">${HV.nav().map(x => `<a href="#${x[0]}">${x[1]}</a>`).join('')}<a href="${HV.app('screen=patient')}">${L('My account', 'حسابي')}</a><a href="/index.html#safety">${L('Safety and privacy', 'الأمان والخصوصية')}</a><a href="#admin">${L('Admin dashboard', 'لوحة الإدارة')}</a></nav></div>
    <p>${L('Health Vibe doesn’t replace a doctor or an ambulance. In an emergency call 123.', 'هيلث فايب لا يغني عن الطبيب أو الإسعاف. في الطوارئ اتصل بالرقم ١٢٣.')}</p></div>`;
})();
