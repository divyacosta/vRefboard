// Imgur e imagens do Discord citados no pedido. Cada site ganha a sua parte do quadro.
const Links = (() => {
  const { L } = I18N;
  const PICTURE = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
  const short = s => (s.length > 34 ? '…' + s.slice(-33) : s);
  const EXPIRED = L('o link do Discord venceu ou o arquivo foi apagado (esses links valem por pouco tempo). Peça ao cliente para mandar a imagem de novo.');
  const GONE = L('o Imgur não entrega esta imagem: ela pode ter sido apagada, ser privada ou o site estar bloqueado para você');

  async function page(url) {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await fetch(url, { credentials: 'include', signal: stop.signal });
      if (!r.ok) throw new Error('Imgur respondeu ' + r.status);
      return await r.text();
    } finally { clearTimeout(late); }
  }

  function picture(out, id, ext, link, caption) {
    if (out.images.some(i => i.name === 'imgur ' + id)) return;
    out.images.push({ name: 'imgur ' + id, caption, page: link, hint: GONE, url: `https://i.imgur.com/${id}.${ext}` });
  }

  // Álbum: a versão para embutir traz a lista das imagens. Sem ela, sobra a imagem de capa e um aviso.
  async function album(out, id, link) {
    let found = [];
    try {
      const html = (await page(`https://imgur.com/a/${id}/embed?pub=true`)).replace(/\\\//g, '/');
      found = [...html.matchAll(/"hash":"(\w{5,10})"[^{}]*?"ext":"\.(\w{3,5})/g)].map(m => [m[1], m[2]]);
      if (!found.length) found = [...html.matchAll(/i\.imgur\.com\/(\w{7})[a-z]?\.(png|jpe?g|gif|webp)/g)].map(m => [m[1], m[2]]);
    } catch (e) { console.error('Imgur:', link, e); }
    if (!found.length) {
      const doc = new DOMParser().parseFromString(await page(link), 'text/html');
      const cover = doc.querySelector('meta[property="og:image"]')?.content.match(/i\.imgur\.com\/(\w+)\.(\w{3,5})/);
      if (!cover) throw new Error('álbum sem imagens');
      found = [[cover[1], cover[2]]];
      out.problems.push({ name: L('Resto do álbum do Imgur'), why: L('só a capa pôde ser lida; abra o link para ver se há mais imagens'), url: link });
    }
    [...new Map(found)].forEach(([hash, ext], n) => {
      if (/^(mp4|webm)$/i.test(ext)) return out.problems.push({ name: L('Vídeo {0} do álbum', n + 1), why: L('o quadro não mostra vídeo'), url: `https://i.imgur.com/${hash}.${ext}` });
      picture(out, hash, ext, link, L('álbum {0} · {1}', id, n + 1));
    });
  }

  async function imgur(out, link) {
    const u = new URL(link), parts = u.pathname.split('/').filter(Boolean);
    if (u.hostname === 'i.imgur.com') {
      const [, id, ext] = parts[0]?.match(/^(\w+)\.(\w+)$/) || [null, parts[0], 'jpg'];
      if (/^(mp4|webm)$/i.test(ext)) return out.problems.push({ name: parts[0], why: L('o quadro não mostra vídeo'), url: link });
      return picture(out, id, ext === 'gifv' ? 'gif' : ext, link, id);
    }
    // o identificador é o fim do endereço, mesmo quando vem com o título na frente
    const id = parts.at(-1)?.split('.')[0].split('-').at(-1);
    if (parts[0] === 'a' || parts[0] === 'gallery') return album(out, id, link);
    if (parts.length !== 1) return out.problems.push({ name: L('Página do Imgur'), why: L('perfis, buscas e marcadores não são lidos; só imagens e álbuns'), url: link });
    picture(out, id, 'jpg', link, id);
  }

  function discord(out, link) {
    const u = new URL(link);
    if (!/^\/attachments\//.test(u.pathname)) return out.problems.push({ name: L('Mensagem ou canal do Discord'), why: L('o vRefboard não lê conversas; só o endereço direto de uma imagem'), url: link });
    const parts = u.pathname.split('/').filter(Boolean), file = decodeURIComponent(parts.at(-1));
    if (!PICTURE.test(file)) return out.problems.push({ name: file, why: L('não é uma imagem que o quadro mostra'), url: link });
    // o endereço original, sem os pedidos de redução de tamanho
    u.hostname = 'cdn.discordapp.com';
    for (const k of ['width', 'height', 'format', 'quality']) u.searchParams.delete(k);
    out.images.push({ name: `discord ${parts.at(-2)} ${file}`, caption: short(file), page: link, hint: EXPIRED, url: u.href });
  }

  const SITES = { imgur: ['Imgur', imgur], discord: ['Discord', discord] };

  // Devolve a parte do quadro de um site, o que ficou de fora e quantos links não abriram.
  async function read(site, links, step = () => {}) {
    const [name, one] = SITES[site], out = { images: [], problems: [] };
    let closed = 0;
    for (const [n, link] of links.entries()) {
      try { await one(out, link); }
      catch (e) {
        console.error(name + ' não abriu:', link, e);
        closed++;
        out.problems.push({ name: L('Link do {0} que não abriu', name), why: GONE, url: link });
      }
      step((n + 1) / links.length);
    }
    return { id: site, name, by: links.join('\n'), icon: '', images: out.images, blocks: [], problems: out.problems, closed };
  }

  return { read };
})();
