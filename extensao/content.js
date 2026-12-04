// Só lê o pedido que está aberto, e só quando o botão é clicado.
(() => {
  const ITEM = '[data-request-form-screen-item]';
  const IMG = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
  const text = e => (e ? (e.innerText || '').trim() : '');
  const oops = m => Object.assign(new Error(m), { forUser: true });
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function readFiles(q, qp) {
    const files = [];
    q.querySelectorAll('span').forEach(s => {
      if (s.closest('button') || !text(s)) return;
      let a = s.parentElement;
      while (a !== q && !a.querySelector('p')) a = a.parentElement;
      const p = a.querySelector('p');
      if (p && p !== qp && !p.contains(s)) files.push({ title: text(p), file: text(s), el: p });
    });
    return files;
  }

  function readQuestion(q) {
    let c = q;
    while (c.children.length === 1) c = c.children[0];
    const qp = c.querySelector('p');
    const desc = [...c.children].find(x => x.tagName === 'P' && x !== qp);
    const options = [...c.querySelectorAll('input[type=checkbox],input[type=radio]')].map(i => {
      const label = i.closest('label'), row = label.parentElement;
      const other = row.querySelector('input:not([type=checkbox]):not([type=radio])');
      return { name: text(label) || 'Outro', price: text(row.querySelector('p')), checked: i.checked, text: other ? other.value : '' };
    });
    const files = options.length ? [] : readFiles(q, qp);
    let answer = '';
    if (!options.length && !files.length) {
      answer = [...c.querySelectorAll('textarea,input')].map(x => x.value.trim()).find(Boolean) ||
        [...c.children].filter(x => x !== desc && !x.contains(qp)).map(text).filter(Boolean).join('\n');
      if (answer === 'No response') answer = '';
    }
    return { question: text(qp).replace(/\*$/, ''), options, files, answer };
  }

  function readOrder() {
    const items = [...document.querySelectorAll(ITEM)];
    if (!items.length) return null;
    let modal = items[0];
    while (modal.parentElement && !/COMM#/.test(modal.innerText)) modal = modal.parentElement;
    const lines = modal.innerText.split('\n').map(s => s.trim()).filter(Boolean);
    const at = lines.findIndex(l => /^COMM#/.test(l));
    if (at < 0) return null;
    const after = (label, n = 1) => { const i = lines.indexOf(label); return i < 0 ? '' : lines[i + n] || ''; };
    const c = lines.indexOf('Client');
    const label = [...modal.querySelectorAll('*')].find(e => !e.children.length && text(e) === 'Client');
    let box = label;
    while (box && box !== modal && !box.querySelector('img')) box = box.parentElement;
    const contacts = [...(box?.querySelectorAll('li') || [])].filter(l => l.querySelector('svg') && text(l)).map(l => {
      const a = l.querySelector('a[href]');
      return a ? text(l) + ': @' + (new URL(a.href).pathname.split('/').filter(Boolean).pop() || '') : 'Discord: ' + text(l);
    });
    const img = box?.querySelector('img');
    return {
      id: lines[at], title: lines[at + 1],
      status: lines.slice(0, at).slice(-2).join(', '),
      submitted: (lines[at + 2] || '').startsWith('Submitted') ? lines[at + 2].replace('Submitted ', '') : '',
      start: after('Estimated start'), due: after('Guaranteed by'),
      paid: lines.map((l, i) => /^Paid via/.test(l) ? lines[i + 1] : '').filter(Boolean),
      client: lines[c + 1], handle: lines[c + 2],
      rating: /^\d+%$/.test(lines[c + 3]) ? lines[c + 3] + ' ' + (lines[c + 4] || '') : '',
      avatar: img ? img.currentSrc || img.src : '', contacts,
      scope: [...modal.querySelectorAll('textarea')].find(t => /^Confirm what/.test(t.placeholder))?.value.trim() || '',
      questions: items.map(readQuestion),
    };
  }

  // Os links das imagens só existem com a galeria aberta: abre, anota e fecha.
  async function readImages(files, step) {
    const images = files.filter(f => IMG.test(f.file));
    if (!images.length) return [];
    const loaded = () => [...document.querySelectorAll('img')].filter(i => /^https:\/\/api\.vgen\.co\/download\?.*reference=true/.test(i.src));
    const seen = new Set(), shown = new Set();
    images[0].el.click();
    // espera todas; só desiste depois de 10 s sem aparecer nenhuma nova
    for (let i = 0; i < 40 && seen.size < images.length; i++) {
      await wait(250);
      const n = seen.size;
      loaded().forEach(x => { seen.add(x.src); shown.add(x); });
      if (seen.size > n) { i = 0; step(seen.size / images.length); }
    }
    let root = loaded()[0];
    while (root && getComputedStyle(root).position !== 'fixed') root = root.parentElement;
    if (root) {
      const top = [...root.querySelectorAll('button')].map(b => ({ b, r: b.getBoundingClientRect() })).filter(x => x.r.top < 100);
      top.sort((a, b) => b.r.left - a.r.left)[0]?.b.click();
    }
    // a galeria fechada continuaria baixando as mesmas imagens e disputando a internet com o quadro
    for (let i = 0; i < 20 && [...shown].some(x => x.isConnected); i++) await wait(50);
    shown.forEach(x => { if (!x.isConnected) x.removeAttribute('src'); });
    // Duas imagens podem ter o mesmo nome: cada uma fica com um link e um nome só dela.
    const urls = [...seen], free = [...urls], count = {};
    const fits = f => u => [f.file, encodeURIComponent(f.file)].includes(new URL(u).searchParams.get('encodedFileName'));
    return images.map((f, i) => {
      const at = free.findIndex(fits(f)), exact = at < 0 ? urls.find(fits(f)) : free.splice(at, 1)[0];
      const n = count[f.file] = (count[f.file] || 0) + 1;
      return { name: n > 1 ? `${f.file} (${n})` : f.file, caption: f.title === f.file ? '' : f.title, url: exact || (urls.length === images.length ? urls[i] : '') };
    });
  }

  // Acompanha o quadro, que baixa as imagens em uma aba de fundo. Devolve quantas faltaram e como mandar a aba aparecer ou fechar.
  const sendToBoard = (order, step) => new Promise((ok, no) => {
    const late = setTimeout(() => { chrome.runtime.onConnect.removeListener(link); no(oops('O quadro não abriu, tente de novo')); }, 20000);
    function link(port) {
      clearTimeout(late);
      chrome.runtime.onConnect.removeListener(link);
      const closed = () => oops('O quadro foi fechado, tente de novo');
      const tell = m => { try { port.postMessage(m); } catch { throw closed(); } };
      port.onMessage.addListener(m => {
        if (m.error) no(oops('Não deu para montar o quadro'));
        else if ('missing' in m) ok({ tell, missing: m.missing });
        else step(m.step);
      });
      port.onDisconnect.addListener(() => no(closed()));
    }
    chrome.runtime.onConnect.addListener(link);
    chrome.runtime.sendMessage({ type: 'open-board', order }).then(r => { if (r?.error) throw new Error(r.error); }).catch(e => { clearTimeout(late); chrome.runtime.onConnect.removeListener(link); no(e); });
  });

  const tried = new Set();   // pedidos em que faltou imagem: a segunda tentativa abre com o que tiver
  const botao = vrbBotao('Abrir no vRefboard', async () => {
    botao.busy();
    try {
      // a extensão foi recarregada com esta página aberta
      if (!chrome.runtime?.id) throw oops('Recarregue a página');
      const order = readOrder();
      if (!order) throw oops('Abra um pedido primeiro');
      const files = order.questions.flatMap(q => q.files);
      order.images = await readImages(files, v => botao.progress(v * .2));
      order.otherFiles = files.filter(f => !IMG.test(f.file)).map(f => f.title === f.file ? f.file : f.title + ' (' + f.file + ')');
      order.questions = order.questions.filter(q => !q.files.length).map(({ files, ...q }) => q);
      const { tell, missing } = await sendToBoard(order, v => botao.progress(.2 + v * .79));
      if (missing && !tried.has(order.id)) {
        tried.add(order.id);
        tell('close');
        throw oops(missing > 1 ? `Faltaram ${missing} imagens, tente de novo` : 'Faltou 1 imagem, tente de novo');
      }
      tried.delete(order.id);
      await botao.progress(1);
      botao.done();
      await wait(450);   // deixa ver o 100%
      tell('show');
      botao.reset();
    } catch (e) {
      console.error('vRefboard:', e);
      botao.fail(e.forUser ? e.message : chrome.runtime?.id ? 'Não deu certo, tente de novo' : 'Recarregue a página');
    }
  });
  setInterval(() => botao.show(location.pathname.startsWith('/creator') && !!document.querySelector(ITEM)), 700);
})();
