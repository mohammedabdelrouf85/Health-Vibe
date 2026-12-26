// Particle lungs. All motion happens in the vertex shader, so the main thread only sends a few numbers per frame.
HV.lungs = function (canvas, onBreath) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) { canvas.classList.add('nogl'); return { stop() {} }; }

  const small = innerWidth < 760;
  const data = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const push = (x, y, z, kind) => data.push(x, y, z, kind, rnd());

  // Lobes: a cone that is wide at the base, flattened towards the middle, with a notch for the heart.
  const perSide = small ? 4200 : 8200;
  for (const side of [-1, 1]) {
    for (let i = 0; i < perSide; i++) {
      const t = Math.pow(rnd(), 1.25);
      const a = rnd() * Math.PI * 2;
      let r = 0.62 * Math.pow(1 - t, 0.46) * Math.min(1, 0.55 + t * 5);
      if (rnd() < 0.3) r *= Math.sqrt(rnd());
      const c = Math.cos(a), s = Math.sin(a);
      let lateral = c > 0 ? c * r * 0.86 : c * r * 0.42;
      if (side === 1 && c < 0.2 && t > 0.08 && t < 0.46) lateral += 0.17 * Math.sin((t - 0.08) / 0.38 * Math.PI) * (0.2 - c);
      const x = side * (0.17 + 0.23 * Math.pow(1 - t, 0.6) + lateral);
      const y = -0.98 + t * 1.78 - 0.2 * Math.max(0, c) * (1 - t);
      push(x, y, s * r * 0.8, 0);
    }
  }
  // Airway: windpipe, then branches that split seven times.
  const line = (p, q, w, dense) => {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    for (let i = 0, m = Math.ceil(len * dense); i < m; i++) {
      const k = i / m, j = () => (rnd() - 0.5) * w;
      push(p[0] + (q[0] - p[0]) * k + j(), p[1] + (q[1] - p[1]) * k + j(), p[2] + (q[2] - p[2]) * k + j(), 1);
    }
  };
  line([0, 1.28, 0], [0, 0.46, 0], 0.1, small ? 500 : 900);
  const inside = q => {
    const t = (q[1] + 0.86) / 1.78, x = Math.abs(q[0]);
    if (t < 0.02 || t > 0.95) return false;
    return x > 0.1 && x < 0.8 * (0.17 + 0.23 * Math.pow(1 - t, 0.6) + 0.53 * Math.pow(1 - t, 0.46) * Math.min(1, 0.55 + t * 5));
  };
  const grow = (p, ang, tilt, len, depth) => {
    let q;
    // A branch that would leave the lobe turns downwards and shortens until it fits.
    for (let i = 0; i < 9; i++) {
      q = [p[0] + Math.sin(ang) * len * Math.cos(tilt), p[1] - Math.cos(ang) * len * Math.cos(tilt), p[2] + Math.sin(tilt) * len];
      if (inside(q)) break;
      if (i === 8) return;
      ang += (Math.sign(p[0] || ang) * 0.12 - ang) * 0.28;
      len *= 0.86;
    }
    line(p, q, 0.045 * Math.pow(0.68, 7 - depth), (small ? 130 : 210));
    if (depth > 0) {
      const spread = 0.42 + rnd() * 0.22;
      grow(q, ang + spread, tilt + (rnd() - 0.5) * 0.9, len * (0.7 + rnd() * 0.12), depth - 1);
      grow(q, ang - spread * 0.85, tilt + (rnd() - 0.5) * 0.9, len * (0.7 + rnd() * 0.12), depth - 1);
    }
  };
  grow([0, 0.46, 0], 0.92, 0, 0.34, small ? 5 : 6);
  grow([0, 0.46, 0], -0.92, 0, 0.34, small ? 5 : 6);

  const vs = `
    attribute vec3 p; attribute float k; attribute float s;
    uniform float b, t, asp, dpr, show; uniform vec2 rot; uniform vec3 place;
    varying vec4 col;
    void main(){
      vec3 q = p;
      float lobe = 1. - k;
      vec3 hub = vec3(sign(p.x) * .2, .25, 0.);
      q = mix(q, hub + (q - hub) * vec3(1. + .12 * b, 1. + .09 * b, 1. + .16 * b), lobe * .85 + .15);
      q += lobe * .012 * vec3(sin(t * 1.1 + s * 40.), cos(t * .9 + s * 61.), sin(t * 1.3 + s * 23.));
      float burst = 1. - show;
      q += normalize(p + .001) * burst * burst * (1.2 + s * 2.6);
      float cy = cos(rot.x), sy = sin(rot.x), cx = cos(rot.y), sx = sin(rot.y);
      q = vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy);
      q = vec3(q.x, q.y * cx - q.z * sx, q.y * sx + q.z * cx);
      float d = 3.4 - q.z;
      float f = 2.5 / d * place.z;
      gl_Position = vec4(q.x * f / asp + place.x, q.y * f + place.y, 0., 1.);
      float front = smoothstep(-.7, .7, q.z);
      gl_PointSize = dpr * (mix(1.3, 2.6, front) + k * .7 + step(.985, s) * 2.2) * clamp(place.z, .6, 1.3);
      float along = clamp((p.x + 1.05) / 2.1, 0., 1.);
      vec3 mint = vec3(.24, .95, .70), sky = vec3(.22, .74, 1.), lilac = vec3(.77, .64, 1.);
      vec3 c = along < .5 ? mix(mint, sky, along * 2.) : mix(sky, lilac, along * 2. - 1.);
      float path = 1.28 - p.y + abs(p.x) * .5;
      float wave = exp(-18. * pow(path - fract(t * .1) * 3.4, 2.));
      c = mix(c, vec3(1.), k * .45 + wave * .5);
      float al = mix(.16 + .5 * front, .75, k) + wave * .45;
      col = vec4(c, al * show * show);
    }`;
  const fs = `precision mediump float; varying vec4 col;
    void main(){ vec2 c = gl_PointCoord - .5; float a = smoothstep(.5, .12, length(c)); gl_FragColor = vec4(col.rgb * col.a * a, col.a * a * .6); }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  [['p', 3, 0], ['k', 1, 12], ['s', 1, 16]].forEach(([name, size, off]) => {
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 20, off);
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const U = {};
  ['b', 't', 'asp', 'dpr', 'show', 'rot', 'place'].forEach(u => { U[u] = gl.getUniformLocation(prog, u); });

  const count = data.length / 5;
  const state = { show: HV.still ? 1 : 0, scroll: 0, px: 0, py: 0 };
  const aim = { x: 0, y: 0 };
  let dpr = 1, wide = true, visible = true;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.75);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    wide = w / h > 1.05;
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (HV.still) draw(1.6);
  };
  const onMove = e => { aim.x = e.clientX / innerWidth - 0.5; aim.y = e.clientY / innerHeight - 0.5; };

  // One breath: four seconds in, six seconds out.
  let phase = '';
  function draw(t) {
    const c = t % 10;
    const inhale = c < 4;
    const b = inhale ? (1 - Math.cos(c / 4 * Math.PI)) / 2 : (1 + Math.cos((c - 4) / 6 * Math.PI)) / 2;
    const now = inhale ? 'in' : 'out';
    if (now !== phase) { phase = now; onBreath && onBreath(now); }
    state.px += (aim.x - state.px) * 0.055;
    state.py += (aim.y - state.py) * 0.055;
    const dir = HV.lang === 'ar' ? -1 : 1;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.b, b);
    gl.uniform1f(U.t, t);
    gl.uniform1f(U.asp, canvas.width / canvas.height);
    gl.uniform1f(U.dpr, dpr);
    gl.uniform1f(U.show, state.show);
    gl.uniform2f(U.rot, Math.sin(t * 0.22) * 0.42 + state.px * 1.3 + state.scroll * 1.5, state.py * 0.6);
    if (wide) gl.uniform3f(U.place, dir * 0.46, -0.02 + state.scroll * 0.25, 1.04 + state.scroll * 0.5);
    else gl.uniform3f(U.place, 0, 0.36 + state.scroll * 0.2, 0.52);
    gl.drawArrays(gl.POINTS, 0, count);
  }
  const t0 = performance.now();
  const tick = () => { if (visible && !document.hidden) draw((performance.now() - t0) / 1000); };

  size();
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; });
  io.observe(canvas);
  if (!HV.still) {
    addEventListener('pointermove', onMove, { passive: true });
    gsap.ticker.add(tick);
    gsap.to(state, { show: 1, duration: 2.4, ease: 'power3.out', delay: 0.15 });
  } else { onBreath && onBreath('in'); }

  return {
    state,
    stop() {
      gsap.ticker.remove(tick);
      removeEventListener('pointermove', onMove);
      ro.disconnect();
      io.disconnect();
      const lose = gl.getExtension('WEBGL_lose_context');
      lose && lose.loseContext();
    }
  };
};
