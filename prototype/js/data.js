// Real numbers only. Reads the live Firestore project with the signed-in administrator's own access.
// Nothing here writes, and no patient name, e-mail or note is kept: documents are reduced to counts at once.
HV.data = (function () {
  const SDK = 'https://www.gstatic.com/firebasejs/10.4.0/';
  // The public web configuration the live site already ships in app/config.js.
  const CONFIG = {
    apiKey: 'AIzaSyANyIglmiKcdM0I2EKkjPhzMjKR58o8BRM',
    authDomain: 'health-vibes-a4b3b.firebaseapp.com',
    projectId: 'health-vibes-a4b3b',
    appId: '1:21682568356:web:d38947f11647fdfef13a31'
  };
  const MAX_CASES = 500;
  let fb = null, starting = null;
  const listeners = [];
  const me = { ready: false, user: null, admin: false, reachable: !HV.embedded };

  const tell = () => listeners.forEach(f => f(me));

  function start() {
    if (HV.embedded) return Promise.reject(Object.assign(new Error('embedded'), { code: 'embedded' }));
    if (starting) return starting;
    starting = (async () => {
      const [app, auth, fs] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${SDK}firebase-${m}.js`)));
      const inst = app.initializeApp(CONFIG);
      fb = { auth, fs, a: auth.getAuth(inst), db: fs.getFirestore(inst) };
      await new Promise(resolve => {
        auth.onAuthStateChanged(fb.a, async user => {
          me.user = user;
          me.admin = false;
          if (user) {
            try {
              const { claims } = await user.getIdTokenResult();
              me.admin = claims.role === 'super_admin' || claims.isOwner === true;
            } catch (e) { /* offline: treated as not an administrator */ }
          }
          me.ready = true;
          resolve();
          tell();
        });
      });
      return fb;
    })().catch(e => { starting = null; me.reachable = false; tell(); throw e; });
    return starting;
  }

  async function signIn(email, password) {
    await start();
    return fb.auth.signInWithEmailAndPassword(fb.a, email, password);
  }
  async function google() {
    await start();
    return fb.auth.signInWithPopup(fb.a, new fb.auth.GoogleAuthProvider());
  }
  async function reset(email) {
    await start();
    return fb.auth.sendPasswordResetEmail(fb.a, email);
  }
  const signOut = () => fb && fb.auth.signOut(fb.a);

  const ms = v => {
    if (!v) return 0;
    if (typeof v === 'number') return v;
    if (v.toMillis) return v.toMillis();
    if (v.seconds) return v.seconds * 1000;
    return Date.parse(v) || 0;
  };

  /** Same rule the live site uses to leave test and sample records out. */
  function isSample(id, r) {
    if (r.isDemo === true || r.isTest === true || r.isMock === true || r.isSample === true || r.isSeed === true) return true;
    if (['test', 'demo', 'sandbox'].includes(r.environment) || r.env === 'test') return true;
    if (/^(demo_|mock_|test_case_|sample_|seed_|fake_)/i.test(id)) return true;
    const mail = String(r.patientEmail || r.userEmail || r.email || '').toLowerCase();
    if (/^(test_case_|demo_user_)/.test(mail) || mail === 'demo@healthvibe.ai' || /mock_patient|test_patient/.test(mail)) return true;
    return /^(demo patient|test patient|مريض تجريبي|حالة تجريبية)/i.test(String(r.patientName || r.name || r.displayName || ''));
  }

  /** Each reading settles on its own, so one refused collection never hides the others. */
  async function load(days) {
    await start();
    const { fs, db } = fb;
    const col = name => fs.collection(db, name);
    const from = days ? Date.now() - days * 864e5 : 0;
    const since = days ? [fs.where('createdAt', '>=', new Date(from))] : [];
    const count = async (name, ...w) => (await fs.getCountFromServer(fs.query(col(name), ...w))).data().count;

    const jobs = {
      users: () => count('users'),
      usersNew: () => (days ? count('users', ...since) : count('users')),
      doctors: () => count('users', fs.where('doctorApplicationStatus', '==', 'approved')),
      applications: () => count('doctor_applications', fs.where('status', '==', 'pending')),
      leads: () => count('clinic_leads'),
      hypertension: () => count('hypertension_records'),
      blood: () => count('blood_disorders_cases'),
      obesity: () => count('obesity_measurements'),
      diabetes: () => count('diabetes_records'),
      cases: async () => {
        const snap = await fs.getDocs(fs.query(col('cases'), fs.orderBy('createdAt', 'desc'), fs.limit(MAX_CASES)));
        const rows = [];
        snap.forEach(d => {
          const r = d.data();
          if (isSample(d.id, r)) return;
          const at = ms(r.submittedAt || r.createdAt);
          if (at < from) return;
          const approved = r.doctorApproved === true || ['approved', 'closed'].includes(r.status);
          const o2 = Number(r.oxygenLevel || r.o2) || null;
          const pr = String(r.priority || '').toLowerCase();
          rows.push({
            at,
            approved,
            approvedAt: ms(r.approvedAt),
            doctor: approved ? (r.approvingDoctorName || r.doctorIdentity?.name || '') : '',
            diagnosis: approved ? String(r.clinicalDiagnosis || r.officialDiagnosis || '').trim() : '',
            priority: pr === 'urgent' || pr === 'emergency' || (o2 && o2 < 90) ? 'urgent' : pr === 'high' ? 'high' : 'normal'
          });
        });
        return { rows, capped: snap.size === MAX_CASES };
      },
      appointments: async () => {
        const states = ['pending', 'confirmed', 'completed', 'cancelled'];
        const got = await Promise.all(states.map(s => count('appointments', fs.where('status', '==', s))));
        return Object.fromEntries(states.map((s, i) => [s, got[i]]));
      },
      rating: async () => {
        const snap = await fs.getDocs(fs.query(col('feedbacks'), fs.orderBy('createdAt', 'desc'), fs.limit(200)));
        const all = [];
        snap.forEach(d => { const r = Number(d.data().rating); if (r >= 1 && r <= 5 && !isSample(d.id, d.data())) all.push(r); });
        return { count: all.length, avg: all.length ? all.reduce((a, b) => a + b, 0) / all.length : null };
      }
    };
    const names = Object.keys(jobs);
    const res = await Promise.allSettled(names.map(k => jobs[k]()));
    const out = { at: Date.now(), from, days, errors: {} };
    names.forEach((k, i) => {
      if (res[i].status === 'fulfilled') out[k] = res[i].value;
      else { out[k] = null; out.errors[k] = res[i].reason?.code || 'error'; }
    });
    return out;
  }

  return { me, start, signIn, google, reset, signOut, load, onChange: f => listeners.push(f) };
})();
