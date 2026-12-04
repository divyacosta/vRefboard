// Botão "Abrir no vRefboard" e a luz em volta dele. A luz é um shader pequeno que só roda com o botão na tela.
globalThis.vrbBotao = (label, onClick) => {
  const SCALE = .75, GAP = 28;   // resolução da luz (difusa, não precisa ser cheia) e distância do botão até as bordas, igual ao CSS
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const luz = document.createElement('canvas'), btn = document.createElement('button'), bar = document.createElement('i'), text = document.createElement('span');
  luz.id = 'vrb-luz'; luz.setAttribute('aria-hidden', 'true');
  btn.id = 'vrb-botao'; btn.type = 'button'; text.textContent = label; btn.append(bar, text);
  btn.onclick = onClick;
  document.body.append(luz, btn);

  const FRAG = `precision highp float;
uniform vec2 size, lean; uniform vec4 box; uniform float scale, time, energy, pull, pulse, bad;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i=0;i<2;i++){ s += a*noise(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }
void main(){
  vec2 q = vec2(size.x - gl_FragCoord.x, gl_FragCoord.y) / scale;
  vec2 p = q - box.xy, k = abs(p) - box.zw + 12.;
  float D = max(length(max(k, 0.)) + min(max(k.x, k.y), 0.) - 12., 0.);   // distância até o contorno do botão
  vec2 s = mat2(.8, .6, -.6, .8) * p / 330.;
  float a = fbm(s*.9 + vec2(time*.06, -time*.08));
  float b = fbm(s*1.3 + a*1.5 + vec2(-time*.07, time*.05));
  float d = max(D + (b - .375) * 190. * smoothstep(4., 170., D) * pull, 0.);      // solta longe, com a forma do botão perto
  float reach = 330. * energy * (1. + .35 * dot(p / (length(p) + 60.), lean));
  float t = clamp(1. - d / max(reach, 1.), 0., 1.);
  float wave = pow(.5 + .5*sin(sqrt(d)*1.5 + time*3.2), mix(1.2, 3.5, t)) * pow(t, 1.9) * pull;   // parado, fica só o degradê
  float rim = exp(-D / 14.) * max(pull, bad);
  float ring = exp(-pow((D - (1. - pulse)*300.) / 26., 2.)) * pulse;
  float light = pow(t, 2.)*mix(.68, .5, pull) + rim*.4 + wave*.42 + ring*.5;
  light *= smoothstep(0., 120., size.x/scale - q.x) * smoothstep(0., 120., size.y/scale - q.y);
  vec3 color = mix(vec3(.722,1.,.173), vec3(.9,1.,.62), clamp(rim*.4 + wave*.35 + ring*.4, 0., .6));
  color = mix(color, vec3(1., .45, .36), bad);
  float alpha = clamp(light + (hash(gl_FragCoord.xy) - .5) / 90. * step(.004, light), 0., .78);
  gl_FragColor = vec4(color * alpha, alpha);
}`;
  const gl = luz.getContext('webgl', { premultipliedAlpha: true, antialias: false, failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' });
  let U = null;
  if (gl) {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0, 1); }'], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      U = Object.fromEntries(['size', 'lean', 'box', 'scale', 'time', 'energy', 'pull', 'pulse', 'bad'].map(n => [n, gl.getUniformLocation(program, n)]));
    }
  }
  // sem placa de vídeo, ou se ela não der conta, a luz vira um degradê simples em CSS
  const plain = () => { U = null; luz.classList.add('vrb-sem-gl'); };
  if (!U) plain();
  luz.addEventListener('webglcontextlost', plain);

  const now = { energy: 0, pull: 0, x: 0, y: 0, pulse: 0, bad: 0, time: 20 }, aim = { x: 0, y: 0 };
  let on = false, busy = false, hover = false, frame = 0, last = 0, shown = 0, goal = 0, timer = 0, full = null, held = false, bad = false, back = 0, slow = 0;
  const ease = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));
  function draw() {
    const w = Math.round(luz.clientWidth * SCALE), h = Math.round(luz.clientHeight * SCALE), bw = btn.offsetWidth / 2, bh = btn.offsetHeight / 2;
    if (luz.width !== w || luz.height !== h) { luz.width = w; luz.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(U.size, w, h); gl.uniform2f(U.lean, now.x, now.y);
    gl.uniform1f(U.scale, SCALE); gl.uniform4f(U.box, GAP + bw, GAP + bh, bw, bh);
    for (const k of ['time', 'energy', 'pull', 'pulse', 'bad']) gl.uniform1f(U[k], now[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(t) {
    frame = 0;
    if (!U) return;
    const gap = Math.max(0, t - last), dt = Math.min(gap / 1000, .05); last = t;
    slow = Math.max(0, slow + (gap > 34 && gap < 1000 ? 1 : -.5));
    if (slow > 20) return plain();
    const energy = !on ? 0 : busy ? .8 + shown * .25 : hover ? .94 : .84;
    if (still.matches) Object.assign(now, { energy, pull: 0, pulse: 0, x: 0, y: 0, bad: +bad });
    else {
      now.time += dt * (busy ? 1.5 : 1);
      now.energy = ease(now.energy, energy, 4, dt);
      now.pull = ease(now.pull, busy ? 1 : 0, 5, dt);
      now.bad = ease(now.bad, +bad, 8, dt);
      now.x = ease(now.x, aim.x, 5, dt); now.y = ease(now.y, aim.y, 5, dt);
      now.pulse = Math.max(0, now.pulse - dt / .9);
    }
    draw();
    // com a luz parada não há o que redesenhar
    const moving = busy || now.pull > .002 || now.pulse || [[now.energy, energy], [now.bad, +bad], [now.x, aim.x], [now.y, aim.y]].some(([a, b]) => Math.abs(a - b) > .002);
    if (!still.matches && moving) run();
  }
  function run() {
    luz.classList.toggle('vrb-lendo', busy); luz.classList.toggle('vrb-erro', bad);
    if (!frame && U) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  btn.onpointerenter = () => { hover = true; run(); };
  btn.onpointerleave = () => { hover = false; run(); };
  addEventListener('pointermove', e => {
    if (!on) return;
    const x = (innerWidth - GAP - btn.offsetWidth / 2 - e.clientX) / innerWidth, y = (innerHeight - GAP - btn.offsetHeight / 2 - e.clientY) / innerHeight, near = Math.max(0, 1 - Math.hypot(x, y));
    const n = Math.hypot(x, y) || 1;
    aim.x = x / n * near; aim.y = y / n * near;
    run();
  }, { passive: true });

  function say(words) {
    if (text.textContent === words) return;
    text.textContent = words;
    text.animate(still.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.23, 1, .32, 1)' });
  }
  // A porcentagem sobe contando, sem pular de um número para outro.
  function count() {
    const t = performance.now(), dt = (t - count.t) / 1000; count.t = t;
    shown = Math.min(goal, ease(shown, goal, 6, dt) + dt * .04);
    bar.style.transform = `scaleX(${shown})`;
    text.textContent = I18N.t('Lendo… {0}%', Math.floor(shown * 100));
    if (shown >= 1) { clearInterval(timer); full?.(); }
  }
  return {
    show(next) {
      if (next === on || (!next && held)) return;   // não some no meio da leitura nem antes de o erro ser lido
      on = next;
      luz.classList.toggle('vrb-on', on); btn.classList.toggle('vrb-on', on);
      last = performance.now(); run();
    },
    busy() {
      busy = held = btn.disabled = true; bad = false; shown = goal = 0; count.t = performance.now();
      btn.classList.remove('vrb-erro'); btn.classList.add('vrb-lendo');
      clearTimeout(back); clearInterval(timer); timer = setInterval(count, 33);
      count(); run();
    },
    progress(v) { goal = Math.max(goal, Math.min(v, 1)); return new Promise(ok => { if (v >= 1) full = ok; }); },
    done() { busy = false; now.pulse = 1; run(); },
    fail(words) {
      reset(); held = bad = true;
      btn.classList.add('vrb-erro'); say(words); run();
      back = setTimeout(reset, 6000);
    },
    reset,
    rename(words) { label = words; if (!busy && !bad) say(label); },
  };
  function reset() {
    busy = held = bad = btn.disabled = false;
    clearInterval(timer); clearTimeout(back);
    btn.classList.remove('vrb-lendo', 'vrb-erro');
    say(label); run();
  }
};
