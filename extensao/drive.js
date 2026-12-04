// Lê os links do Google Drive citados no pedido: arquivos, pastas e documentos. Tudo vai para uma parte só do quadro.
const Drive = (() => {
  const { t, L } = I18N;
  const SITE = 'https://drive.google.com';
  const PICTURE = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
  const NEVER = /\.(zip|rar|7z|tar|gz|exe|msi|apk|dmg|iso|mp3|wav|ogg|flac|abr|brush|brushset|sut|ttf|otf)$/i;   // sem prévia possível
  const LIMIT = 60;   // pasta enorme pesaria demais em um PC lento

  async function get(url) {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await fetch(url, { credentials: 'include', signal: stop.signal });
      if (!r.ok) throw new Error('Drive respondeu ' + r.status);
      return await r.text();
    } finally { clearTimeout(late); }
  }
  const html = async url => new DOMParser().parseFromString(await get(url), 'text/html');
  const key = u => { const k = u.searchParams.get('resourcekey'); return k ? '&resourcekey=' + encodeURIComponent(k) : ''; };

  function parse(link) {
    const u = new URL(link), p = u.pathname;
    const folder = p.match(/\/folders\/([\w-]+)/)?.[1] || (/folderview/.test(p) && u.searchParams.get('id'));
    if (folder) return { kind: 'folder', id: folder, extra: key(u) };
    const doc = p.match(/\/document\/(?:u\/\d+\/)?d\/([\w-]+)/)?.[1];
    if (doc) return { kind: 'doc', id: doc, extra: key(u) };
    const file = p.match(/\/d\/([\w-]+)/)?.[1] || u.searchParams.get('id');
    return file ? { kind: 'file', id: file, extra: key(u) } : null;
  }

  // a legenda cabe em uma linha: de um caminho comprido fica o final, onde está o nome
  const short = s => (s.length > 34 ? '…' + s.slice(-33) : s);

  // Imagem vem no tamanho original. O resto vem como a prévia que o Drive gera, inclusive arquivo sem extensão no nome,
  // que costuma ser imagem. Se o Drive não gerar a prévia, o download falha e o aviso do quadro mostra o link.
  function file(out, id, name, extra, folder) {
    const label = folder ? `${folder} / ${name}` : name;
    const original = PICTURE.test(name), typed = /\.[a-z0-9]{2,10}$/i.test(name);
    const page = `${SITE}/file/d/${id}/view${extra.replace('&', '?')}`;
    if (NEVER.test(name)) return out.problems.push({ name: label, why: L('este tipo de arquivo não tem como aparecer no quadro'), url: page });
    if (out.images.length >= LIMIT) return out.problems.push({ name: label, why: L('a pasta passa de {0} imagens e o quadro traz só as primeiras', LIMIT), url: page });
    out.images.push({
      page,
      name: 'drive ' + id,
      caption: short(label) + (original || !typed ? '' : L(' (prévia)')),
      url: original ? `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t${extra}` : `${SITE}/thumbnail?id=${id}&sz=w4000${extra}`,
    });
  }

  async function folder(out, id, extra, parent, depth) {
    const doc = await html(`${SITE}/embeddedfolderview?id=${id}${extra}`);
    const entries = [...doc.querySelectorAll('.flip-entry')];
    // pasta fechada devolve a página de login, que não tem nem a lista
    if (!entries.length && !doc.querySelector('.flip-entries, .flip-list, .flip-grid')) throw new Error('pasta fechada');
    const title = doc.title.trim(), path = parent ? `${parent} / ${title}` : title;
    for (const e of entries) {
      const href = e.querySelector('a[href]')?.getAttribute('href');
      const name = e.querySelector('.flip-entry-title')?.textContent.trim() || t('sem nome');
      if (!href) continue;
      const item = parse(new URL(href, SITE).href);
      if (!item) continue;
      if (item.kind === 'file') file(out, item.id, name, item.extra, path);
      else if (item.kind === 'folder' && depth < 2) {
        try { await folder(out, item.id, item.extra, path, depth + 1); }
        catch (err) { console.error('Drive:', name, err); out.problems.push({ name: L('Pasta {0}', `${path} / ${name}`), why: L('a pasta não abriu'), url: new URL(href, SITE).href }); }
      } else out.problems.push({ name: `${path} / ${name}`, why: L(item.kind === 'folder' ? 'pasta funda demais; o quadro desce até dois níveis' : 'documento dentro de pasta não é lido'), url: new URL(href, SITE).href });
    }
  }

  async function one(out, link) {
    const item = parse(link);
    if (!item) throw new Error('link sem arquivo');
    if (item.kind === 'folder') return folder(out, item.id, item.extra, '', 0);
    if (item.kind === 'doc') {
      const base = `https://docs.google.com/document/d/${item.id}`;
      const r = (await get(`${base}/export?format=txt${item.extra}`)).replace(/^﻿/, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
      if (/^<!DOCTYPE html/i.test(r)) throw new Error('documento fechado');
      return out.texts.push({ title: L('Documento do Google'), text: r || base });
    }
    const doc = await html(`${SITE}/file/d/${item.id}/view?usp=sharing${item.extra}`);
    const name = (doc.querySelector('meta[property="og:title"]')?.content || doc.title.replace(/\s*-\s*Google Drive\s*$/, '')).trim();
    if (!name || /^(Google Drive|Sign in|Fazer login)/i.test(name)) throw new Error('arquivo fechado');
    return file(out, item.id, name, item.extra);
  }

  // Devolve a parte do quadro, o que ficou de fora e quantos links não abriram.
  async function read(links, step = () => {}) {
    const out = { images: [], texts: [], problems: [] };
    let closed = 0;
    for (const [n, link] of links.entries()) {
      try { await one(out, link); }
      catch (e) {
        console.error('Drive não abriu:', link, e);
        closed++;
        out.problems.push({ name: L('Link do Drive que não abriu'), url: link, why: L('ele precisa estar como "Qualquer pessoa com o link" ou compartilhado com a conta em que você está logada. Peça acesso ao cliente e puxe o pedido de novo.') });
      }
      step((n + 1) / links.length);
    }
    return { id: 'drive', name: 'Google Drive', by: links.join('\n'), icon: '', images: out.images, blocks: out.texts, problems: out.problems, closed };
  }

  return { read };
})();
