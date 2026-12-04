const $ = s => document.querySelector(s);
const { t, L, show } = I18N;
const stage = $('#stage'), world = $('#world');
const FONT = 'Segoe UI, Arial, sans-serif';
// Cores do VGen
const BG = '#21212e', PANEL = '#272734', INK = '#ffffff', MUTED = '#a9a9ae', LIME = '#b8ff2c';
const FULL = 2824, SIDE = 900, GAP = 24, LAYOUT = 3;   // largura da folha, coluna do prazo e versão da organização
// Aparência de cada cartão, do mais importante (prazo e Extra info) ao rodapé.
const LOOKS = {
  warn: { x: 44, y: 36, gap: 16, bg: '#ff9f43', title: { size: 40, weight: 700, fill: '#1c0d00', lh: 1.3 }, text: { size: 30, fill: '#1c0d00', lh: 1.45, links: true } },
  big: { x: 0, y: 8, gap: 4, title: { size: 68, weight: 600, fill: INK, lh: 1.2 }, text: { size: 34, fill: MUTED } },
  due: { x: 52, y: 44, gap: 6, bg: LIME, title: { size: 34, weight: 600, fill: '#0c090d' }, text: { size: 86, weight: 600, fill: '#0c090d', lh: 1.17 } },
  extra: { x: 52, y: 44, gap: 18, bg: '#383843', title: { size: 34, weight: 600, fill: LIME }, text: { size: 47, fill: INK, lh: 1.48 } },
  answer: { x: 34, y: 30, gap: 8, bg: PANEL, title: { size: 28, fill: MUTED, lh: 1.33 }, text: { size: 34, fill: INK, lh: 1.44 } },
  meta: { x: 18, y: 30, gap: 4, title: { size: 24, fill: '#8c8c99', lh: 1.35 }, text: { size: 26, fill: MUTED, lh: 1.42 } },
};
// o tipo do cartão sai do título em português, qualquer que seja o idioma escolhido
const role = c => {
  const title = show(c.title, 'pt-BR');
  return c.warn ? 'warn' : c.big ? 'big' : c.th ? 'answer' : title === 'Entrega até' ? 'due' : /^extra info/i.test(title) ? 'extra' :
    /^(ID da comissão|Status|Enviado em|Início previsto|Pago em|Contatos do cliente|How will you be using this commission.*)$/i.test(title) ? 'meta' : 'answer';
};
const uid = () => crypto.randomUUID();

/* ---------- armazenamento local ---------- */
const db = new Promise((ok, no) => {
  const r = indexedDB.open('vrefboard', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('boards', { keyPath: 'id' }); r.result.createObjectStore('blobs'); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function store(name, mode, fn) {
  const t = (await db).transaction(name, mode);
  const r = fn(t.objectStore(name));
  return new Promise((ok, no) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
}

/* ---------- estado ---------- */
let board = null, tool = 'move', selected = null, view = { x: 40, y: 40, z: 0.6 };
let history = [], saveTimer;
const urls = new Map();   // chave da imagem -> object URL
const snapshot = () => { history.push(JSON.stringify(board.items)); if (history.length > 60) history.shift(); };
let unsaved = null, importing = false;
const sync = new BroadcastChannel('vrefboard');   // o mesmo pedido pode estar aberto em outra aba
async function flush(strict) {
  clearTimeout(saveTimer);
  const b = unsaved; unsaved = null;
  if (!b) return;
  try { await store('boards', 'readwrite', s => s.put(b)); sync.postMessage(b.id); }
  catch (e) { if (strict) throw e; console.error(e); toast(t('Não deu para salvar. Copie suas anotações antes de fechar esta aba.'), 15000); }
}
function save() {
  if (unsaved && unsaved !== board) flush();
  unsaved = board;
  clearTimeout(saveTimer); saveTimer = setTimeout(flush, 300);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
sync.onmessage = async e => {
  if (e.data !== board?.id || importing || unsaved || drag || $('.edit')) return;
  const fresh = await store('boards', 'readonly', s => s.get(e.data));
  if (!fresh || fresh.id !== board?.id || unsaved || drag) return;
  board = fresh; selected = null; history = [];
  await loadImages(); render();
};
function toast(msg, ms = 4000) {
  $('#toast').textContent = msg; $('#toast').classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').classList.remove('on'), ms);
}

/* ---------- desenho (o mesmo desenho serve para tela, PNG e SVG) ---------- */
function el(tag, attrs = {}, ...kids) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  e.append(...kids);
  return e;
}
const ruler = document.createElement('canvas').getContext('2d');
function wrap(str, width, size, weight) {
  ruler.font = `${weight} ${size}px ${FONT}`;
  const fits = s => ruler.measureText(s).width <= width * 0.96;   // folga para outra fonte
  const out = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (let word of para.split(' ')) {
      if (fits(line ? line + ' ' + word : word)) { line = line ? line + ' ' + word : word; continue; }
      if (line) out.push(line);
      while (!fits(word)) { let n = word.length; while (n > 1 && !fits(word.slice(0, n))) n--; out.push(word.slice(0, n)); word = word.slice(n); if (!word) break; }
      line = word;
    }
    out.push(line);
  }
  return out;
}
function textBlock(str, width, { size, weight = 400, fill, lh = 1.5, y = 0, x = 20, links }) {
  // Opções que o cliente não marcou (○) ficam apagadas.
  // Nos avisos, um endereço (mesmo quebrado em várias linhas) é clicável inteiro.
  const lines = show(str).split('\n').flatMap(p => wrap(p, width, size, weight).map(l => ({ l, dim: p.startsWith('○'), link: links && p.startsWith('https://') && p }))), step = Math.round(size * lh);
  const t = el('text', { 'font-family': FONT, 'font-size': size, 'font-weight': weight, fill });
  lines.forEach(({ l, dim, link }, i) => t.append(el('tspan', { x, y: y + size + i * step, ...(dim && { fill: MUTED }), ...(link && { 'data-link': link, 'text-decoration': 'underline', style: 'cursor:pointer' }) }, l)));
  return { node: t, height: lines.length * step };
}
function draw(it, href) {
  const g = el('g', { id: show(it.caption || it.title || it.name || t({ note: 'Nota', stroke: 'Anotação' }[it.type])).slice(0, 60), transform: `translate(${it.x} ${it.y})` });
  if (it.type === 'image') {
    g.append(el('image', { href, width: it.w, height: it.h }));
    let caption = show(it.caption);
    // nas partes de links a legenda é um nome de arquivo: fica em uma linha, mantendo o final
    while (it.th && caption.length > 4 && wrap(caption, it.w, 28, 600).length > 1) caption = '…' + caption.slice(caption.startsWith('…') ? 2 : 1);
    if (caption) g.append(textBlock(caption, it.w, { size: 28, weight: 600, fill: '#8c8c99', y: it.h + 8, x: 0 }).node);
  } else if (it.type === 'stroke') {
    g.append(el('path', { d: 'M' + it.pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L'), fill: 'none', stroke: it.color, 'stroke-width': it.size, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  } else if (it.type === 'note') {
    const body = textBlock(it.text || t('Escreva aqui'), it.w - 40, { size: 30, fill: '#1c1c26', lh: 1.45, y: 14 });
    it.h = body.height + 28;
    g.append(el('rect', { width: it.w, height: it.h, rx: 4, fill: '#ffe98a' }), body.node);
  } else {
    const kind = role(it), look = LOOKS[kind], x = look.x + (it.inset || 0), parts = [];
    let y = look.y;
    const add = (str, o, gap = 0) => { const t = textBlock(str, it.w - x - look.x, { x, y, ...o }); parts.push(t.node); y += t.height + gap; };
    if (it.title) add(it.title, look.title, look.gap);
    const [, day, year] = kind === 'due' && show(it.text).match(/^(.+?),? ((?:de )?\d{4})$/) || [];
    if (it.text) add(day || it.text, look.text);
    if (year) add(year, { ...look.text, size: 38, weight: 400 });
    it.h = Math.max(y + look.y, it.minH || 0);
    // sem cor de fundo, o retângulo invisível ainda serve para pegar o cartão com o mouse
    parts.unshift(el('rect', { width: it.w, height: it.h, rx: look.bg ? 24 : 0, fill: look.bg || PANEL, ...(!look.bg && { 'fill-opacity': 0 }) }));
    if (kind === 'meta') parts.push(el('rect', { width: it.w, height: 2, fill: '#383843' }));
    g.append(...parts);
  }
  return g;
}
function nodeFor(it) {
  const g = draw(it, urls.get(it.blob));
  g.removeAttribute('id');
  g.dataset.id = it.id;
  if (it.type === 'stroke') { const hit = g.firstChild.cloneNode(); hit.setAttribute('stroke', 'transparent'); hit.setAttribute('stroke-width', 20); g.append(hit); }
  if (it.id === selected) {
    const b = { x: 0, y: 0, width: it.w, height: it.h };
    g.append(el('rect', { ...b, fill: 'none', stroke: LIME, 'stroke-width': 2 / view.z, 'pointer-events': 'none' }));
    if (it.type !== 'stroke') g.append(el('rect', { x: it.w - 7 / view.z, y: it.h - 7 / view.z, width: 14 / view.z, height: 14 / view.z, fill: LIME, 'data-resize': '', style: 'cursor:nwse-resize' }));
  }
  return g;
}
const applyView = () => world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.z})`);
function render() {
  applyView();
  world.replaceChildren(...(board ? board.items.map(nodeFor) : []));
  $('#empty').hidden = !!board;
  for (const id of ['undo', 'tidy', 'png-save', 'png-copy', 'svg-save', 'svg-copy']) $('#' + id).disabled = !board;
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool));
  document.querySelectorAll('[data-ink]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ink === $('#color').value));
  document.body.classList.toggle('penning', tool === 'pen');
  $('#dock').hidden = !board;
  stage.setAttribute('class', tool);
}
function bounds() {
  const b = board.items, pad = 80, foot = i => i.y + i.h + (i.caption ? 54 : 0);
  const x = Math.min(...b.map(i => i.x)) - pad, y = Math.min(...b.map(i => i.y)) - pad;
  return { x, y, w: Math.max(...b.map(i => i.x + i.w)) + pad - x, h: Math.max(...b.map(foot)) + pad - y };
}
function fit() {
  if (!board?.items.length) return;
  const b = bounds(), r = stage.getBoundingClientRect();
  const room = r.height - 84;   // espaço da barra de ferramentas
  view.z = Math.min(r.width / b.w, room / b.h, 1);
  view.x = (r.width - b.w * view.z) / 2 - b.x * view.z;
  view.y = (room - b.h * view.z) / 2 - b.y * view.z;
}

/* ---------- organização ---------- */
// Notas e desenhos em cima de uma imagem acompanham a imagem.
const attached = img => board.items.filter(i => (i.type === 'note' || i.type === 'stroke') &&
  i.x + i.w / 2 > img.x && i.x + i.w / 2 < img.x + img.w && i.y + i.h / 2 > img.y && i.y + i.h / 2 < img.y + img.h);
function place(img, x, y, w, pinned = attached(img)) {
  const f = w / img.w;
  for (const a of pinned) {
    a.x = x + (a.x - img.x) * f; a.y = y + (a.y - img.y) * f;
    if (a.type === 'stroke') { a.pts = a.pts.map(p => [p[0] * f, p[1] * f]); a.w *= f; a.h *= f; a.size *= f; }
  }
  Object.assign(img, { x, y, w, h: img.h * f });
}
// Fileiras justificadas: escolhe as quebras que deixam as alturas mais parecidas.
function rows(imgs, width, target) {
  const ratio = i => i.w / i.h, best = [{ cost: 0, from: 0 }];
  for (let end = 1; end <= imgs.length; end++) {
    best[end] = { cost: Infinity };
    for (let from = 0, sum; from < end; from++) {
      sum = imgs.slice(from, end).reduce((t, i) => t + ratio(i), 0);
      const h = (width - GAP * (end - from - 1)) / sum, cost = best[from].cost + Math.log(h / target) ** 2;
      if (cost < best[end].cost) best[end] = { cost, from, h };
    }
  }
  const out = [];
  for (let end = imgs.length; end > 0; end = best[end].from) out.unshift({ imgs: imgs.slice(best[end].from, end), h: Math.min(best[end].h, 1100) });
  return out;
}
const rowGap = row => row.imgs.some(i => i.caption) ? 78 : GAP;
const tall = list => list.reduce((t, r) => t + r.h + rowGap(r), 0) - (list.length ? rowGap(list.at(-1)) : 0);
// Cartões lado a lado, com a mesma altura. Devolve onde a fileira termina.
function lineUp(cards, top, gap, weight = () => 1) {
  const total = cards.reduce((t, c) => t + weight(c), 0), room = FULL - gap * (cards.length - 1);
  let x = 0;
  for (const c of cards) { Object.assign(c, { x, y: top, w: room * weight(c) / total, minH: 0 }); draw(c); x += c.w + gap; }
  const h = Math.max(...cards.map(c => c.h));
  for (const c of cards) { c.minH = h; draw(c); }
  return top + h;
}
function tidy() {
  const cards = board.items.filter(i => i.type === 'card' && !i.th), imgs = board.items.filter(i => i.type === 'image' && !i.avatar && !i.th);
  const avatar = board.items.find(i => i.avatar), only = (...kinds) => kinds.flatMap(k => cards.filter(c => role(c) === k));
  const pins = new Map(board.items.filter(i => i.type === 'image' && !i.avatar).map(i => [i, attached(i)]));
  let top = 0;
  for (const c of only('big')) {
    Object.assign(c, { x: 0, y: top, w: FULL, inset: avatar ? 172 : 0, minH: avatar ? 136 : 0 });
    draw(c);
    if (avatar) Object.assign(avatar, { x: 0, y: top + (c.h - 136) / 2, w: 136, h: 136 });
    top += c.h + 36;
  }
  // o que não entrou no quadro vem antes de tudo, para ninguém desenhar sem saber
  for (const c of only('warn')) { Object.assign(c, { x: 0, y: top, w: FULL, minH: 0 }); draw(c); top += c.h + GAP; }
  // prazo e Extra info à esquerda, referências à direita
  const lead = only('due', 'extra'), left = lead.length ? SIDE + GAP : 0;
  let y = top;
  for (const c of lead) { Object.assign(c, { x: 0, y, w: imgs.length ? SIDE : FULL, minH: 0 }); draw(c); y += c.h + GAP; }
  let end = lead.length ? y - GAP : top;
  if (imgs.length) {
    // tamanho das imagens que mais combina com a altura da coluna da esquerda
    const goal = Math.log(Math.max(end - top, 900)), off = list => Math.abs(Math.log(tall(list)) - goal);
    const list = [550, 650, 750, 850, 950, 1050].map(t => rows(imgs, FULL - left, t)).reduce((a, b) => off(b) < off(a) ? b : a);
    const foot = top + tall(list), last = lead.at(-1);
    if (last && role(last) === 'extra' && foot > end) { last.minH = foot - last.y; draw(last); }
    let rowY = top;
    for (const row of list) {
      let x = left;
      for (const i of row.imgs) { place(i, x, rowY, row.h * i.w / i.h, pins.get(i)); x += i.w + GAP; }
      rowY += row.h + rowGap(row);
    }
    end = Math.max(end, rowY - GAP);
  }
  top = end + 36;
  const answers = only('answer'), per = answers.length > 5 ? Math.ceil(answers.length / Math.ceil(answers.length / 5)) : 5;
  for (let n = 0; n < answers.length; n += per) top = lineUp(answers.slice(n, n + per), top, GAP) + GAP;
  for (const th of new Set(board.items.map(i => i.th).filter(Boolean))) top = sheet(th, top + 48, pins);
  const meta = only('meta'), longest = c => Math.max(show(c.title).length / 2, ...show(c.text).split('\n').map(l => l.length));
  if (meta.length) lineUp(meta, top + 12, 0, c => Math.min(28, Math.max(14, longest(c))));
}

// Ficha do Toyhouse, abaixo do pedido: nome, as imagens em fileiras e os textos em três colunas.
function sheet(th, top, pins) {
  const all = board.items.filter(i => i.th === th), icon = all.find(i => i.icon), imgs = all.filter(i => i.type === 'image' && !i.icon);
  for (const c of all.filter(i => i.type === 'card' && i.big)) {
    Object.assign(c, { x: 0, y: top, w: FULL, inset: icon ? 172 : 0, minH: icon ? 136 : 0 });
    draw(c);
    if (icon) Object.assign(icon, { x: 0, y: top + (c.h - 136) / 2, w: 136, h: 136 });
    top += c.h + 36;
  }
  for (const row of imgs.length ? rows(imgs, FULL, 620) : []) {
    let x = 0;
    for (const i of row.imgs) { place(i, x, top, row.h * i.w / i.h, pins.get(i)); x += i.w + GAP; }
    top += row.h + rowGap(row);
  }
  const cols = [top, top, top], w = (FULL - GAP * 2) / 3;
  for (const c of all.filter(i => i.type === 'card' && !i.big)) {
    const n = cols.indexOf(Math.min(...cols));
    Object.assign(c, { x: n * (w + GAP), y: cols[n], w, minH: 0 });
    draw(c);
    cols[n] += c.h + GAP;
  }
  return Math.max(...cols);
}

/* ---------- importação ---------- */
async function addImage(blob, name, caption = '', at) {
  const key = uid(), url = URL.createObjectURL(blob), img = new Image();
  // só lê o tamanho, sem abrir a imagem inteira
  await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('imagem inválida')); img.src = url; });
  await store('blobs', 'readwrite', s => s.put(blob, key));
  urls.set(key, url);
  const w = 440;
  board.items.push({ id: uid(), type: 'image', blob: key, name, caption, x: at?.x ?? 480, y: at?.y ?? 0, w, h: w * img.naturalHeight / img.naturalWidth });
}
// as datas do VGen vêm em inglês; no quadro seguem o idioma escolhido
function boardDate(s) {
  const [, date, h, m, half] = s.match(/^(.+?)(?: at (\d+):(\d+)(am|pm))?$/i), day = date.includes(','), d = new Date(day ? date : '1 ' + date);
  if (isNaN(d)) return s;
  return I18N.date(d.getFullYear(), d.getMonth(), day ? d.getDate() : 0, h ? [h % 12 + (/pm/i.test(half) ? 12 : 0), +m] : null);
}
function orderCards(o) {
  const card = (title, text, look = {}) => ({ id: uid(), type: 'card', title, text, ...look, x: 0, y: 0, w: SIDE, h: 0 });
  const fact = (title, text) => text && card(title, text);
  const option = p => (p.checked ? '✓ ' : '○ ') + [p.name === 'Outro' ? L('Outro') : p.name, p.text].filter(Boolean).join(': ') + (p.price ? ` (${p.price})` : '');
  return [
    card(o.title, [o.client, o.handle, o.rating].filter(Boolean).join(' · '), { big: true }),
    fact(L('ID da comissão'), o.id),
    fact(L('Status'), o.status),
    fact(L('Enviado em'), o.submitted && boardDate(o.submitted)),
    fact(L('Início previsto'), o.start && boardDate(o.start)),
    fact(L('Entrega até'), o.due && boardDate(o.due)),
    fact(L('Pago em'), (o.paid || []).map(boardDate).join('\n')),
    o.contacts?.length && card(L('Contatos do cliente'), o.contacts.join('\n')),
    ...o.questions.map(q => card(q.question, q.options.filter(p => p.checked || p.name !== 'Outro').map(option).join('\n') || q.answer || L('Sem resposta'))),
    o.scope && card(L('Combinado na proposta'), o.scope),
  ].filter(Boolean);
}
async function roundPhoto(blob) {
  const bmp = await createImageBitmap(blob), n = Math.min(bmp.width, bmp.height), c = new OffscreenCanvas(320, 320);
  const x = c.getContext('2d');
  x.arc(160, 160, 160, 0, 7); x.clip();
  x.drawImage(bmp, (bmp.width - n) / 2, (bmp.height - n) / 2, n, n, 0, 0, 320, 320);
  return c.convertToBlob();
}
// Baixa três por vez e avisa o progresso a cada pedaço. Desiste de uma imagem só depois de 30 s sem chegar nada.
async function fetchAll(files, step) {
  let next = 0, told = 0;
  const tell = () => {
    const v = files.reduce((t, f) => t + (f.part || 0), 0) / files.length;
    if (v - told > .005) step(told = v);
  };
  const get = async f => {
    if (!f.url) throw new Error('sem link');
    const stop = new AbortController();
    let idle;
    const alive = () => { clearTimeout(idle); idle = setTimeout(() => stop.abort(), 30000); };
    try {
      alive();
      const r = await fetch(f.url, { credentials: 'include', signal: stop.signal });
      // imagem apagada do Imgur: o site entrega um quadrinho "removed" no lugar do erro
      if (!r.ok || r.url.endsWith('/removed.png')) throw new Error(r.ok ? 404 : r.status);
      const size = +r.headers.get('content-length') || 4e6, reader = r.body.getReader(), parts = [];
      for (let n = 0, c; !(c = await reader.read()).done;) {
        parts.push(c.value); n += c.value.length; alive();
        f.part = Math.max(f.part || 0, Math.min(n / size, .99)); tell();
      }
      return new Blob(parts, { type: r.headers.get('content-type') || '' });
    } finally { clearTimeout(idle); }
  };
  const worker = async () => {
    while (next < files.length) {
      const f = files[next++];
      for (let tries = 1; !f.blob && tries <= 3; tries++) {
        try { f.blob = await get(f); f.error = null; }
        catch (e) { f.error = e; if (!f.url) break; if (tries < 3) await new Promise(ok => setTimeout(ok, 1000)); }
      }
      f.part = 1; tell();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}
// Lê as fichas do Toyhouse e os links do Drive, Imgur e Discord citados no pedido. O que não abrir é anotado para o aviso.
async function readSheets(o, step) {
  const cards = [], images = [], problems = [], toy = o.toyhouse || [], total = linkCount(o);
  let closed = 0, done = 0;
  const card = (th, title, text, big) => cards.push({ id: uid(), type: 'card', th, title, text, big, x: 0, y: 0, w: SIDE, h: 0 });
  const add = (s, by, source) => {
    card(s.id, s.name, by, true);
    s.blocks.forEach(b => card(s.id, b.title, b.text));
    if (s.icon) images.push({ url: s.icon, name: 'toyhouse ' + s.id + ' ícone', caption: '', th: s.id, icon: true });
    images.push(...s.images.map(i => ({ ...i, th: s.id, source })));
  };
  for (const url of toy) {
    try {
      const s = await Toyhouse.read(url);
      add(s, ['Toyhouse · ' + s.owner, s.url].join('\n'), 'Toyhouse');
      problems.push(...s.problems.map(p => ({ ...p, source: 'Toyhouse' })));
    } catch (e) {
      console.error('Toyhouse não abriu:', url, e);
      closed++;
      problems.push({ source: 'Toyhouse', url, name: L('A ficha inteira'), why: /respondeu 404/.test(e.message) ?
        L('o site responde "página não encontrada": a ficha pode ser privada, ter sido apagada ou o link estar errado. Entre na sua conta e abra o link; se não abrir, peça ao cliente acesso ou um link novo.') :
        L('o site não deixou ler. Abra o link, passe pela verificação ou aviso se aparecer (entre na conta, se a ficha pedir) e puxe o pedido de novo.') });
    }
    step(++done / total);
  }
  const others = [[o.drive, (l, v) => Drive.read(l, v)], [o.imgur, (l, v) => Links.read('imgur', l, v)], [o.discord, (l, v) => Links.read('discord', l, v)]];
  for (const [links, read] of others) {
    if (!links?.length) continue;
    const s = await read(links, v => step((done + v * links.length) / total));
    done += links.length;
    closed += s.closed;
    if (s.images.length || s.blocks.length) add(s, s.by, s.name);
    problems.push(...s.problems.map(p => ({ ...p, source: s.name })));
  }
  return { cards, images, problems, closed };
}
const linkCount = o => ['toyhouse', 'drive', 'imgur', 'discord'].reduce((t, k) => t + (o[k]?.length || 0), 0);
// Por que uma imagem não chegou, em palavras de gente.
function reason(f, e) {
  if (!f.url) return L('não achei o link da imagem no VGen');
  if (f.hint) return f.hint;
  if (/^\d{3}$/.test(e.message)) return L('o site respondeu com o erro {0}', e.message);
  if (e.name === 'AbortError') return L('demorou demais para chegar');
  if (e.message === 'imagem inválida' || e.name === 'InvalidStateError') return L('o arquivo não abriu como imagem (formato que o navegador não lê, arquivo grande demais ou link fechado)');
  return L('a conexão com o site falhou');
}
// Um aviso por site, com nome, motivo e endereço completo de cada arquivo que ficou de fora.
function warnings(problems) {
  return [...new Set(problems.map(p => p.source))].map(source => {
    const list = problems.filter(p => p.source === source);
    const text = list.map(p => [p.name, L('Motivo: {0}', p.why), p.url].filter(Boolean).join('\n')).join('\n\n');
    return { id: uid(), type: 'card', warn: true, title: L('⚠ Não entrou no quadro · {0} ({1})', source, list.length),
      text: text + '\n\n' + L('Abra o link (clique nele), baixe o arquivo e arraste para o quadro.'), x: 0, y: 0, w: FULL, h: 0 };
  });
}
async function importOrder(o, step = () => {}) {
  const old = await store('boards', 'readonly', s => s.get(o.id));
  // Puxar do VGen sempre abre o pedido limpo, sem notas, desenhos ou mudanças de antes.
  // Só as imagens do próprio pedido que já estão salvas são aproveitadas, para não baixar de novo.
  const links = linkCount(o), share = links ? .1 : 0;
  if (links) toast(t('Lendo os links de referência…'), 60000);
  const sheets = await readSheets(o, v => step(v * share));
  const wanted = [...o.images, ...sheets.images];
  const kept = old?.items.filter(x => x.type === 'image' && (x.avatar || wanted.some(i => i.name === x.name))) || [];
  board = { id: o.id, title: o.title, items: [...orderCards(o), ...sheets.cards, ...kept] };
  await loadImages();
  board.v = LAYOUT;
  render();
  toast(t('Trazendo as imagens de referência…'), 60000);
  const files = wanted.filter(i => !board.items.some(x => x.name === i.name));
  if (o.avatar && !board.items.some(i => i.avatar)) files.unshift({ url: o.avatar, avatar: true });
  await fetchAll(files, v => step(share + v * (1 - share)));
  let failed = sheets.closed;
  const problems = [...sheets.problems, ...(o.otherFiles || []).map(name => ({ source: 'VGen', name, why: L('não é uma imagem; o arquivo continua no pedido'), url: o.url }))];
  for (const i of files) {
    try {
      if (i.error) throw i.error;
      await addImage(i.avatar || i.icon ? await roundPhoto(i.blob) : i.blob, i.avatar ? L('Foto de {0}', o.client) : i.name, i.caption);
      if (i.avatar) board.items.at(-1).avatar = true;
      if (i.th) Object.assign(board.items.at(-1), { th: i.th, icon: i.icon });
    } catch (e) {
      console.error('Imagem não carregou:', i.name || 'foto do cliente', e);
      failed++;
      problems.push({ source: i.source || 'VGen', name: i.avatar ? L('Foto do cliente') : i.icon ? L('Ícone do personagem') : i.caption || i.name, why: reason(i, e), url: i.page || i.url || o.url });
    }
  }
  board.items.push(...warnings(problems));
  tidy();
  save();
  await flush(true);
  toast(problems.length > 1 ? t('Atenção: {0} itens não entraram no quadro. Veja o aviso laranja no topo.', problems.length) :
    t(problems.length ? 'Atenção: 1 item não entrou no quadro. Veja o aviso laranja no topo.' : 'Pedido pronto para anotar.'), problems.length ? 12000 : 4000);
  return failed;
}
// O quadro carrega em uma aba de fundo e só aparece quando o botão do VGen chega a 100%.
function followOrder(from) {
  const port = chrome.tabs.connect(from, { name: 'vrefboard' });
  const send = m => { try { port.postMessage(m); } catch {} };   // a página do VGen pode ter sido fechada
  const me = chrome.tabs.getCurrent();
  const show = async () => chrome.tabs.update((await me).id, { active: true });
  const closeIfHidden = async () => { await flush(); if (document.hidden) chrome.tabs.remove((await me).id); };
  let gone = false, ended = false, shown = false;
  const reveal = async () => { shown = true; await show(); fit(); render(); toast($('#toast').textContent, 6000); };
  // sem a página do VGen para avisar, o quadro aparece assim que estiver pronto
  port.onDisconnect.addListener(() => { void chrome.runtime.lastError; gone = true; if (ended && !shown) reveal(); });
  port.onMessage.addListener(m => { if (m === 'show') reveal(); else { shown = true; closeIfHidden(); } });
  return {
    step: v => send({ step: v }),
    end(missing) { ended = true; gone ? reveal() : send({ missing }); },
    fail() { send({ error: true }); if (!gone) closeIfHidden(); },
  };
}
async function loadImages() {
  for (const i of board.items) if (i.blob && !urls.has(i.blob)) urls.set(i.blob, URL.createObjectURL(await store('blobs', 'readonly', s => s.get(i.blob))));
}
async function openBoard(id) {
  let vgen = null, missing = 0;
  try {
    await I18N.ready;
    await flush();
    const key = 'pending:' + id, area = globalThis.chrome?.storage?.local;
    const order = id && area ? (await area.get(key))[key] : null;
    selected = null; history = [];
    if (order) {
      importing = true;
      if (order.from) vgen = followOrder(order.from);
      await area.remove(key);
      missing = await importOrder(order, vgen?.step);
    } else {
      // pelo ícone da extensão não vem pedido: volta o último quadro aberto
      const last = id || localStorage.getItem('ultimo');
      board = (last && await store('boards', 'readonly', s => s.get(last))) || null;
      if (board) await loadImages();
    }
    // quadro salvo antes desta organização
    if (board && board.v !== LAYOUT) { tidy(); board.v = LAYOUT; save(); await flush(); }
    if (board) localStorage.setItem('ultimo', board.id);
    document.title = board?.title || 'vRefboard';
    fit(); render();
    vgen?.end(missing);
  } catch (e) {
    console.error(e);
    toast(t('Não deu para abrir este pedido. Tente de novo pelo VGen.'), 15000);
    vgen?.fail();
  }
  importing = false;
}

/* ---------- exportação ---------- */
async function dataURL(key, maxSide) {
  const blob = await store('blobs', 'readonly', s => s.get(key)), bmp = await createImageBitmap(blob);
  const f = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, c.width, c.height);
  let alpha = false;
  if (blob.type !== 'image/jpeg') { const d = x.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length && !alpha; i += 4) alpha = d[i] < 250; }
  return alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
}
// loose: sem fundo e sem grupo em volta de elemento sozinho, para mover cada peça à vontade.
async function toSVG(maxSide, { loose = false } = {}) {
  const b = bounds();
  const root = el('svg', { xmlns: 'http://www.w3.org/2000/svg', width: Math.ceil(b.w), height: Math.ceil(b.h), viewBox: `${b.x} ${b.y} ${b.w} ${b.h}` });
  if (!loose) root.append(el('rect', { id: t('Fundo'), x: b.x, y: b.y, width: b.w, height: b.h, fill: BG }));
  for (const it of board.items) {
    const g = draw(it, it.blob && await dataURL(it.blob, maxSide)), only = g.firstChild;
    if (!loose || g.childNodes.length > 1) { root.append(g); continue; }
    only.setAttribute('id', g.id);
    only.setAttribute('transform', g.getAttribute('transform'));
    root.append(only);
  }
  if (loose) root.querySelectorAll('text').forEach(t => t.setAttribute('font-family', 'Segoe UI'));
  return { b, svg: new XMLSerializer().serializeToString(root) };
}
function download(blob, ext) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = board.title.replace(/[\\/:*?"<>|]/g, '').trim() + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function makePNG(maxSide = 6000) {
  const { b, svg } = await toSVG(2000), img = new Image();
  img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await img.decode();
  // quadro muito comprido (ficha do Toyhouse): mede pela largura para o texto continuar legível
  const long = Math.max(b.w, b.h), f = Math.min(2, maxSide / Math.min(long, Math.min(b.w, b.h) * 2), 16000 / long), c = document.createElement('canvas');
  c.width = b.w * f; c.height = b.h * f;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('PNG vazio')), 'image/png'));
}
async function busy(btn, fn) {
  if (!board) return toast(t('Abra um pedido primeiro.'));
  btn.disabled = true;
  toast(t('Preparando…'), 60000);
  try { await fn(); } catch (e) {
    console.error(e);
    toast(t(e.name === 'NotAllowedError' ? 'O Chrome bloqueou a cópia. Clique no quadro e tente de novo.' : 'Não deu certo. Tente de novo.'), 6000);
  }
  btn.disabled = false;
}
const svgBlob = async type => new Blob([(await toSVG(2500, { loose: true })).svg], { type });
const copy = (type, blob) => navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
$('#png-save').onclick = e => busy(e.currentTarget, async () => { download(await makePNG(), '.png'); toast(t('PNG salvo nos downloads.')); });
$('#png-copy').onclick = e => busy(e.currentTarget, async () => { await copy('image/png', makePNG(4000)); toast(t('PNG copiado. Cole com Ctrl+V.')); });
$('#svg-save').onclick = e => busy(e.currentTarget, async () => { download(await svgBlob('image/svg+xml'), '.svg'); toast(t('SVG salvo nos downloads.')); });
// Como texto, porque é assim que o Figma reconhece um SVG colado.
$('#svg-copy').onclick = e => busy(e.currentTarget, async () => { await copy('text/plain', svgBlob('text/plain')); toast(t('SVG copiado. Cole com Ctrl+V.')); });

/* ---------- interação ---------- */
const point = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.z, y: (e.clientY - r.top - view.y) / view.z }; };
const byId = id => board.items.find(i => i.id === id);
let drag = null;
stage.onpointerdown = e => {
  if (!board) return;
  document.activeElement?.blur();
  stage.setPointerCapture(e.pointerId);
  const p = point(e), hit = e.target.closest('[data-id]');
  if (e.button === 1 || (tool === 'move' && !hit)) { selected = null; drag = { pan: true, x: e.clientX - view.x, y: e.clientY - view.y }; render(); return; }
  if (e.button) return;
  snapshot();
  if (tool === 'pen') {
    const it = { id: uid(), type: 'stroke', color: $('#color').value, size: 4 / view.z, pts: [[0, 0]], x: p.x, y: p.y, w: 0, h: 0 };
    board.items.push(it); drag = { pen: it }; return;
  }
  if (tool === 'note') {
    const it = { id: uid(), type: 'note', text: '', x: p.x, y: p.y, w: 420, h: 0 };
    board.items.push(it); selected = it.id; tool = 'move'; render(); save(); drag = { edit: it }; return;
  }
  const it = byId(hit.dataset.id);
  selected = it.id;
  drag = { link: e.target.dataset.link, it, start: p, x: it.x, y: it.y, w: it.w, resize: 'resize' in e.target.dataset, pinned: it.type === 'image' ? attached(it) : [] };
  render();
};
stage.onpointermove = e => {
  if (!drag) return;
  if (drag.pan) { view.x = e.clientX - drag.x; view.y = e.clientY - drag.y; applyView(); return; }
  const p = point(e);
  if (drag.pen) { drag.pen.pts.push([p.x - drag.pen.x, p.y - drag.pen.y]); }
  else if (drag.it) {
    const { it, start } = drag, dx = p.x - start.x, dy = p.y - start.y;
    drag.moved = drag.moved || Math.hypot(dx, dy) * view.z > 3;
    if (!drag.moved) return;
    const w = drag.resize ? Math.max(120, drag.w + dx) : drag.w, x = drag.resize ? drag.x : drag.x + dx, y = drag.resize ? drag.y : drag.y + dy;
    it.type === 'image' ? place(it, x, y, w, drag.pinned) : Object.assign(it, { x, y, w });
  } else return;
  const changed = drag.pen ? [drag.pen] : [drag.it, ...drag.pinned];
  for (const i of changed) {
    const old = world.querySelector(`[data-id="${i.id}"]`);
    old ? old.replaceWith(nodeFor(i)) : world.append(nodeFor(i));
  }
};
stage.onpointerup = stage.onpointercancel = e => {
  const d = drag; drag = null;
  if (!d || d.pan) return;
  if (d.pen) {
    const s = d.pen, xs = s.pts.map(p => p[0]), ys = s.pts.map(p => p[1]), mx = Math.min(...xs), my = Math.min(...ys);
    s.w = Math.max(...xs) - mx; s.h = Math.max(...ys) - my; s.x += mx; s.y += my;
    s.pts = s.pts.map(p => [p[0] - mx, p[1] - my]);
  }
  if (d.it && !d.moved) history.pop();
  if (d.link && !d.moved && e.type === 'pointerup') window.open(d.link, '_blank', 'noopener');
  if (d.pen || d.moved || d.edit) board.mine = true;
  render(); save();
  if (d.edit) edit(d.edit);
};
stage.ondblclick = e => {
  const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-id]'), it = hit && byId(hit.dataset.id);
  if (it && (it.type === 'note' || it.type === 'card')) { snapshot(); edit(it); }
};
function edit(it) {
  const t = document.createElement('textarea'), r = stage.getBoundingClientRect();
  t.className = 'edit'; t.value = show(it.text);
  t.style.cssText = `left:${r.left + view.x + it.x * view.z}px;top:${r.top + view.y + it.y * view.z}px;width:${it.w}px;height:${Math.max(it.h, 140)}px;transform:scale(${Math.max(view.z, 0.7)})`;
  t.onblur = () => { if (show(it.text) !== t.value) { it.edited = board.mine = true; it.text = t.value; } t.remove(); render(); save(); };
  // Enter conclui e Shift+Enter pula linha; isComposing: o Enter que só confirma um acento ou ideograma
  t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey && !e.isComposing)) { e.preventDefault(); t.blur(); } };
  document.body.append(t); t.focus();
}
stage.addEventListener('wheel', e => {
  e.preventDefault();
  const p = point(e), r = stage.getBoundingClientRect();
  view.z = Math.min(4, Math.max(0.05, view.z * Math.exp(-e.deltaY * 0.0012)));
  view.x = e.clientX - r.left - p.x * view.z; view.y = e.clientY - r.top - p.y * view.z;
  selected ? render() : applyView();   // só o contorno da seleção muda com o zoom
}, { passive: false });
const undo = () => { if (board && history.length) { board.items = JSON.parse(history.pop()); selected = null; render(); save(); } };
onkeydown = e => {
  if (!board || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
  if (e.ctrlKey || e.metaKey) return;
  const pick = { v: 'move', p: 'pen', n: 'note' }[e.key.toLowerCase()];
  if (pick) { tool = pick; render(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { snapshot(); board.items = board.items.filter(i => i.id !== selected); board.mine = true; selected = null; render(); save(); }
};
async function addFiles(files, at) {
  const imgs = [...files].filter(f => f.type.startsWith('image/'));
  if (!board || !imgs.length) return;
  snapshot();
  let bad = 0;
  for (const [n, f] of imgs.entries()) {
    try { await addImage(f, f.name, '', { x: at.x + n * 464, y: at.y }); } catch (e) { console.error(e); bad++; }
  }
  if (bad === imgs.length) history.pop(); else board.mine = true;
  if (bad) toast(bad > 1 ? t('{0} imagens não abriram.', bad) : t('1 imagem não abriu.'));
  render(); save();
}
ondragover = e => e.preventDefault();
ondrop = e => { e.preventDefault(); addFiles(e.dataTransfer.files, point(e)); };
onpaste = e => addFiles(e.clipboardData.files, point({ clientX: innerWidth / 2, clientY: innerHeight / 2 }));
document.querySelectorAll('[data-tool]').forEach(b => { b.onclick = () => { tool = b.dataset.tool; b.blur(); render(); }; });
document.querySelectorAll('[data-ink]').forEach(b => { b.style.setProperty('--ink-color', b.dataset.ink); b.onclick = () => { $('#color').value = b.dataset.ink; b.blur(); render(); }; });
$('#color').oninput = render;
$('#undo').onclick = undo;
// Resetar: o pedido volta ao arranjo inicial, sem notas nem desenhos. O Desfazer traz tudo de volta.
$('#tidy').onclick = () => {
  if (!board) return;
  snapshot();
  board.items = board.items.filter(i => i.type !== 'note' && i.type !== 'stroke');
  board.mine = false;
  selected = null; tidy(); fit(); render(); save();
  toast(t('Quadro resetado. Desfazer traz as anotações de volta.'));
};
/* ---------- idioma ---------- */
function translatePage() {
  document.documentElement.lang = I18N.lang;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-t-title]').forEach(e => { e.title = t(e.dataset.tTitle); });
  document.querySelectorAll('[data-t-label]').forEach(e => e.setAttribute('aria-label', t(e.dataset.tLabel)));
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === I18N.lang));
}
I18N.onChange(() => {
  document.activeElement?.blur();
  translatePage();
  if (!board || importing) return;
  // o tamanho dos textos muda: sem mudanças da pessoa, o quadro é arrumado de novo; com elas, nada sai do lugar
  if (!board.mine) { tidy(); fit(); save(); }
  render();
});
document.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => { b.blur(); I18N.set(b.dataset.lang); }; });
translatePage();
onhashchange = () => openBoard(decodeURIComponent(location.hash.slice(1)));
openBoard(decodeURIComponent(location.hash.slice(1)));
