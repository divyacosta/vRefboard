// Lê a ficha de um personagem do Toyhouse ligada no pedido: perfil, galeria com créditos, ligações e posse.
const Toyhouse = (() => {
  const { L } = I18N;
  const SITE = 'https://toyhou.se';
  const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DD|DIV|DL|DT|FIGURE|FOOTER|H[1-6]|HEADER|HR|LI|OL|P|PRE|SECTION|TABLE|TR|UL)$/;
  const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|BUTTON|FORM|INPUT|SELECT|TEXTAREA|SVG|IFRAME)$/i;
  const clean = s => s.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
  const line = e => (e ? clean(textOf(e)).replace(/\n/g, ' ') : '');
  const ownImage = u => /^https:\/\/([\w-]+\.)?toyhou\.se\/.+\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(u);

  // O documento lido não está na tela, então innerText não serve: monta as quebras de linha aqui.
  function textOf(node) {
    if (node.nodeType === 3) return node.nodeValue.replace(/\s+/g, ' ');
    if (node.nodeType !== 1 || SKIP.test(node.tagName)) return '';
    if (node.tagName === 'BR') return '\n';
    const kids = [...node.children];
    // rótulo e valor lado a lado ("Age" … "22 years old")
    if (kids.length === 2 && (node.matches('.fields-field') || /\bd-flex\b/.test(node.className) || /\bd-flex\b/.test(node.parentElement?.className))) {
      const [a, b] = kids.map(k => clean(textOf(k)));
      if (a && b && a.length < 30 && b.length < 80 && !/\n/.test(a + b)) return `\n${a}: ${b}\n`;
    }
    const s = [...node.childNodes].map(textOf).join('');
    return BLOCK.test(node.tagName) ? `\n${s}\n` : s;
  }

  // Divide o texto do perfil pelos títulos que quem criou a ficha usou.
  function sections(root, first) {
    const out = [{ title: first, parts: [] }];
    const walk = node => {
      if (node.nodeType === 1 && /^H[1-6]$/.test(node.tagName)) out.push({ title: line(node), parts: [] });
      else if (node.nodeType === 1 && node.querySelector('h1,h2,h3,h4,h5,h6')) node.childNodes.forEach(walk);
      else out.at(-1).parts.push(textOf(node));
    };
    root.childNodes.forEach(walk);
    return out.map(s => ({ title: s.title || first, text: clean(s.parts.join('')) })).filter(s => s.text);
  }

  async function page(path) {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await fetch(SITE + path, { credentials: 'include', signal: stop.signal });
      if (!r.ok) throw new Error('Toyhouse respondeu ' + r.status);
      return new DOMParser().parseFromString(await r.text(), 'text/html');
    } finally { clearTimeout(late); }
  }

  function profile(doc) {
    const content = doc.querySelector('.profile-content-content')?.cloneNode(true);
    const images = [], links = [], marks = [], extra = [];
    if (!content) return { sections: extra, images, links, marks };
    content.querySelectorAll('img[src], [style*="url("]').forEach(e => {
      const u = e.getAttribute('src') || e.getAttribute('style').match(/url\(\s*["']?([^"')]+)/)?.[1];
      if (u) images.push(new URL(u, SITE).href);
    });
    content.querySelectorAll('[data-original-title], [title]').forEach(e => {
      const t = (e.getAttribute('data-original-title') || e.getAttribute('title')).trim();
      if (t && !e.matches('.datetime')) marks.push(t);
    });
    content.querySelectorAll('a[href^="http"], iframe[src]').forEach(e => {
      const u = e.getAttribute('href') || e.getAttribute('src');
      if (!/^https?:\/\/(www\.)?toyhou\.se\b/i.test(u)) links.push([line(e), u].filter(Boolean).join(': '));
    });
    // abas (relacionamentos e afins): cada uma vira uma seção com o nome da aba
    const panes = [...content.querySelectorAll('.tab-pane[id]')];
    for (const pane of panes) {
      const tabs = [...content.querySelectorAll('a')].filter(a => a.getAttribute('href') === '#' + pane.id);
      const name = tabs.map(line).find(Boolean) || '';
      // abas sem nome são sobras do modelo da ficha, com texto de enchimento
      const text = /^[-–—\s]*$/.test(name) ? '' : clean(textOf(pane));
      if (text) extra.push({ title: name, text });
      tabs.forEach(a => (a.closest('.nav') || a).remove());
      pane.remove();
    }
    return { sections: [...sections(content, L('Perfil')), ...extra], images, links, marks };
  }

  async function gallery(base) {
    const images = [];
    let path = base + '/gallery';
    for (let n = 0; path && n < 10; n++) {
      const doc = await page(path);
      doc.querySelectorAll('li.gallery-item').forEach(li => {
        const url = li.querySelector('a.magnific-item')?.getAttribute('href');
        if (!url) return;
        const credits = li.querySelector('.image-credits');
        const artists = [...(credits?.querySelectorAll('.artist-credit') || [])].map(line).filter(Boolean);
        const date = [...(credits?.querySelectorAll(':scope > div') || [])].map(line).find(t => /\d{4}/.test(t) && /\d:\d\d/.test(t)) || '';
        const others = [...li.querySelectorAll('.image-characters a')].map(line).filter(Boolean);
        const notes = [...li.querySelectorAll('.image-details > div')].map(line).filter(t => t && !/^Viewing /.test(t));
        images.push({ url: new URL(url, SITE).href, artist: artists.join(', '), date, others, notes: notes.join(' ') });
      });
      const next = doc.querySelector('.pagination a[rel=next]')?.getAttribute('href');
      path = next ? next.replace(/^https?:\/\/toyhou\.se/, '') : '';
    }
    return images;
  }

  // Abas secundárias: se uma falhar, o resto da ficha continua valendo.
  async function tab(base, name, empty, problems) {
    try {
      const main = (await page(`${base}/${name}`)).querySelector('.content-main');
      main?.querySelectorAll('h1, .links-header, .breadcrumb, .pagination').forEach(e => e.remove());
      const text = main ? clean(textOf(main)).replace(/^Please read the .+\n?/gm, '').replace(/^View Ownership Log\n?/gm, '') : '';
      return empty.test(text) ? '' : text;
    } catch (e) {
      console.error('Toyhouse:', name, e);
      problems.push({ name: L('Aba "{0}" da ficha', name), why: L('o site não deixou ler'), url: `${SITE}${base}/${name}` });
      return '';
    }
  }

  async function read(url) {
    const base = new URL(url).pathname.match(/^\/\d+[^/]*/)[0], id = base.match(/\d+/)[0];
    const doc = await page(base);
    const name = line(doc.querySelector('.profile-name-info h1'));
    // sem login, aviso de conteúdo ou ficha fechada: a página vem sem o personagem
    if (!name) throw new Error('ficha fechada');
    const owner = line(doc.querySelector('.profile-name-info h2'));
    const facts = [...doc.querySelectorAll('.profile-info-content .fields-field')].map(f => {
      const value = f.querySelector('.field-value');
      return `${line(f.querySelector('.field-title'))}: ${value?.querySelector('.datetime')?.getAttribute('data-original-title') || line(value)}`;
    });
    const total = +[...doc.querySelectorAll('.sidebar li')].map(line).map(t => t.match(/^Gallery (\d+)$/)?.[1]).find(Boolean) || 0;
    const about = profile(doc), problems = [];
    const [pics, links, stories, worlds, ownership] = await Promise.all([
      gallery(base),
      tab(base, 'links', /^$|no links/i, problems),
      tab(base, 'literatures', /no stories found/i, problems),
      tab(base, 'worlds', /not in any worlds/i, problems),
      tab(base, 'ownership', /^$/, problems),
    ]);

    const seen = new Set(), images = [];
    const add = (u, caption) => {
      if (!ownImage(u) || seen.has(u.split('?')[0])) return;
      seen.add(u.split('?')[0]);
      images.push({ url: u, caption, name: `toyhouse ${id} ${u.split('?')[0].split('/').pop()}` });
    };
    // crédito que é um endereço vira só o nome na legenda; o endereço inteiro fica nos créditos
    const short = a => a.replace(/https?:\/\/(?:www\.)?([^\/\s,]+)\/(?:[^\s,]*\/)?~?([^\/\s,?]+)\/?/g, '$2 ($1)');
    pics.forEach((p, i) => add(p.url, `${i + 1}${p.artist ? ' · ' + short(p.artist) : ''}`));
    about.images.forEach(u => add(u, L('Perfil')));

    const credits = pics.map((p, i) => [`${i + 1}. ${p.artist || L('sem crédito')}`, p.date, p.others.length && L('com {0}', p.others.join(', ')), p.notes].filter(Boolean).join(' · '));
    if (total > pics.length) problems.push({ name: L('{0} de {1} imagens da galeria de {2}', total - pics.length, total, name), why: L('não aparecem para a conta em que você está (imagem escondida ou restrita)'), url: `${SITE}${base}/gallery` });
    // imagem do perfil guardada em outro site: não é lida, mas o endereço fica à mão
    [...new Set(about.images)].filter(u => !/^https?:\/\/([\w-]+\.)?toyhou\.se\//i.test(u)).forEach(u =>
      problems.push({ name: L('Imagem do perfil guardada fora do Toyhouse'), why: L('o vRefboard não lê esse site'), url: u }));
    const block = (title, text) => ({ title, text });
    return {
      id, name, owner, url: SITE + base, problems,
      icon: doc.querySelector('.profile-name-icon')?.getAttribute('src') || '',
      images,
      blocks: [
        block(L('Ficha no Toyhouse'), facts.join('\n')),
        ...about.sections,
        block(L('Marcadores do perfil'), [...new Set(about.marks)].join('\n')),
        block(L('Links do perfil'), [...new Set(about.links)].join('\n')),
        block(L('Personagens ligados'), links),
        block(L('Histórias'), stories),
        block(L('Mundos'), worlds),
        block(L('Posse e termos'), ownership),
        block(L('Créditos da galeria'), credits.join('\n')),
      ].filter(b => b.text),
    };
  }

  return { read };
})();
