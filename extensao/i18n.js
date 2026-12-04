// Dois idiomas: o texto no código é o português (Brasil); o inglês (EUA) vem desta lista.
// t() devolve o texto no idioma escolhido, para o que aparece e some (botão, avisos rápidos).
// L() devolve uma marca para o que fica guardado no quadro; show() a lê no idioma escolhido, então trocar de idioma
// muda também um quadro já montado. O que o cliente ou o site escreveu nunca é traduzido.
globalThis.I18N = (() => {
  const EN = {
    // botão na página do VGen
    'Abrir no vRefboard': 'Open in vRefboard',
    'Lendo… {0}%': 'Reading… {0}%',
    'Recarregue a página': 'Reload the page',
    'Abra um pedido primeiro': 'Open a request first',
    'O quadro não abriu, tente de novo': 'The board didn’t open, try again',
    'O quadro foi fechado, tente de novo': 'The board was closed, try again',
    'Não deu para montar o quadro': 'Couldn’t build the board',
    'Faltaram {0} referências, tente de novo': '{0} references are missing, try again',
    'Faltou 1 referência, tente de novo': '1 reference is missing, try again',
    'Não deu certo, tente de novo': 'That didn’t work, try again',
    // barra e telas do quadro
    'Salvar': 'Save',
    'Copiar': 'Copy',
    'Ferramentas': 'Tools',
    'Mover': 'Move',
    'Mover (V)': 'Move (V)',
    'Caneta': 'Pen',
    'Caneta (P)': 'Pen (P)',
    'Cor da caneta': 'Pen color',
    'Vermelho': 'Red',
    'Azul': 'Blue',
    'Verde': 'Green',
    'Branco': 'White',
    'Outra cor': 'Another color',
    'Nota': 'Note',
    'Nota (N)': 'Note (N)',
    'Resetar': 'Reset',
    'Desfazer': 'Undo',
    'Desfazer (Ctrl+Z)': 'Undo (Ctrl+Z)',
    'Nenhum pedido aberto': 'No request open',
    'Abra um pedido no VGen e clique em “Abrir no vRefboard”.': 'Open a request on VGen and click “Open in vRefboard”.',
    'Ir para meus pedidos': 'Go to my requests',
    // mensagens do quadro
    'Não deu para salvar. Copie suas anotações antes de fechar esta aba.': 'Couldn’t save. Copy your notes before closing this tab.',
    'Lendo os links de referência…': 'Reading the reference links…',
    'Trazendo as imagens de referência…': 'Fetching the reference images…',
    'Atenção: {0} itens não entraram no quadro. Veja o aviso laranja no topo.': 'Heads up: {0} items didn’t make it into the board. See the orange warning at the top.',
    'Atenção: 1 item não entrou no quadro. Veja o aviso laranja no topo.': 'Heads up: 1 item didn’t make it into the board. See the orange warning at the top.',
    'Pedido pronto para anotar.': 'Request ready for your notes.',
    'Não deu para abrir este pedido. Tente de novo pelo VGen.': 'Couldn’t open this request. Try again from VGen.',
    'Abra um pedido primeiro.': 'Open a request first.',
    'Preparando…': 'Preparing…',
    'O Chrome bloqueou a cópia. Clique no quadro e tente de novo.': 'The browser blocked the copy. Click the board and try again.',
    'Não deu certo. Tente de novo.': 'That didn’t work. Try again.',
    'PNG salvo nos downloads.': 'PNG saved to your downloads.',
    'PNG copiado. Cole com Ctrl+V.': 'PNG copied. Paste with Ctrl+V.',
    'SVG salvo nos downloads.': 'SVG saved to your downloads.',
    'SVG copiado. Cole com Ctrl+V.': 'SVG copied. Paste with Ctrl+V.',
    'Quadro resetado. Desfazer traz as anotações de volta.': 'Board reset. Undo brings your notes back.',
    '{0} imagens não abriram.': '{0} images didn’t open.',
    '1 imagem não abriu.': '1 image didn’t open.',
    // o desenho do quadro
    'Anotação': 'Drawing',
    'Escreva aqui': 'Write here',
    'Fundo': 'Background',
    'ID da comissão': 'Commission ID',
    'Status': 'Status',
    'Enviado em': 'Submitted',
    'Início previsto': 'Estimated start',
    'Entrega até': 'Due by',
    'Pago em': 'Paid on',
    'Contatos do cliente': 'Client contacts',
    'Combinado na proposta': 'Agreed in the proposal',
    'Sem resposta': 'No response',
    'Outro': 'Other',
    'Foto de {0}': 'Photo of {0}',
    'Foto do cliente': 'Client photo',
    'Ícone do personagem': 'Character icon',
    // o que ficou de fora
    '⚠ Não entrou no quadro · {0} ({1})': '⚠ Not in the board · {0} ({1})',
    'Motivo: {0}': 'Reason: {0}',
    'Abra o link (clique nele), baixe o arquivo e arraste para o quadro.': 'Open the link (click it), download the file and drag it onto the board.',
    'não achei o link da imagem no VGen': 'couldn’t find the image link on VGen',
    'o site respondeu com o erro {0}': 'the site answered with error {0}',
    'demorou demais para chegar': 'it took too long to arrive',
    'o arquivo não abriu como imagem (formato que o navegador não lê, arquivo grande demais ou link fechado)': 'the file didn’t open as an image (a format the browser can’t read, a file that is too big or a private link)',
    'a conexão com o site falhou': 'the connection to the site failed',
    'não é uma imagem; o arquivo continua no pedido': 'it isn’t an image; the file is still in the request',
    // Toyhouse
    'A ficha inteira': 'The whole character page',
    'o site responde "página não encontrada": a ficha pode ser privada, ter sido apagada ou o link estar errado. Entre na sua conta e abra o link; se não abrir, peça ao cliente acesso ou um link novo.': 'the site says "page not found": the character may be private or deleted, or the link may be wrong. Log in to your account and open the link; if it still doesn’t open, ask the client for access or a new link.',
    'o site não deixou ler. Abra o link, passe pela verificação ou aviso se aparecer (entre na conta, se a ficha pedir) e puxe o pedido de novo.': 'the site didn’t let us read it. Open the link, get past the check or warning if one shows up (log in if the character asks for it) and pull the request again.',
    'Aba "{0}" da ficha': '"{0}" tab of the character',
    'o site não deixou ler': 'the site didn’t let us read it',
    '{0} de {1} imagens da galeria de {2}': '{0} of {1} images in the gallery of {2}',
    'não aparecem para a conta em que você está (imagem escondida ou restrita)': 'they don’t show up for the account you are using (hidden or restricted images)',
    'Imagem do perfil guardada fora do Toyhouse': 'Profile image hosted outside Toyhouse',
    'o vRefboard não lê esse site': 'vRefboard doesn’t read that site',
    'Perfil': 'Profile',
    'Ficha no Toyhouse': 'Toyhouse character',
    'Marcadores do perfil': 'Profile tooltips',
    'Links do perfil': 'Profile links',
    'Personagens ligados': 'Linked characters',
    'Histórias': 'Stories',
    'Mundos': 'Worlds',
    'Posse e termos': 'Ownership and terms',
    'Créditos da galeria': 'Gallery credits',
    'sem crédito': 'no credit',
    'com {0}': 'with {0}',
    // Google Drive
    ' (prévia)': ' (preview)',
    'este tipo de arquivo não tem como aparecer no quadro': 'this kind of file can’t be shown in the board',
    'a pasta passa de {0} imagens e o quadro traz só as primeiras': 'the folder has more than {0} images and the board only brings the first ones',
    'sem nome': 'untitled',
    'Pasta {0}': 'Folder {0}',
    'a pasta não abriu': 'the folder didn’t open',
    'pasta funda demais; o quadro desce até dois níveis': 'the folder is too deep; the board goes down two levels',
    'documento dentro de pasta não é lido': 'documents inside folders aren’t read',
    'Documento do Google': 'Google Doc',
    'Link do Drive que não abriu': 'Drive link that didn’t open',
    'ele precisa estar como "Qualquer pessoa com o link" ou compartilhado com a conta em que você está logada. Peça acesso ao cliente e puxe o pedido de novo.': 'it must be set to "Anyone with the link" or shared with the account you are logged in to. Ask the client for access and pull the request again.',
    // Imgur e Discord
    'o link do Discord venceu ou o arquivo foi apagado (esses links valem por pouco tempo). Peça ao cliente para mandar a imagem de novo.': 'the Discord link expired or the file was deleted (these links only last a short while). Ask the client to send the image again.',
    'o Imgur não entrega esta imagem: ela pode ter sido apagada, ser privada ou o site estar bloqueado para você': 'Imgur won’t deliver this image: it may have been deleted, be private, or the site may be blocked for you',
    'Resto do álbum do Imgur': 'Rest of the Imgur album',
    'só a capa pôde ser lida; abra o link para ver se há mais imagens': 'only the cover could be read; open the link to see if there are more images',
    'Vídeo {0} do álbum': 'Video {0} of the album',
    'o quadro não mostra vídeo': 'the board doesn’t show video',
    'álbum {0} · {1}': 'album {0} · {1}',
    'Página do Imgur': 'Imgur page',
    'perfis, buscas e marcadores não são lidos; só imagens e álbuns': 'profiles, searches and tags aren’t read; only images and albums',
    'Mensagem ou canal do Discord': 'Discord message or channel',
    'o vRefboard não lê conversas; só o endereço direto de uma imagem': 'vRefboard doesn’t read chats; only the direct address of an image',
    'não é uma imagem que o quadro mostra': 'it isn’t an image the board can show',
    'Link do {0} que não abriu': '{0} link that didn’t open',
  };
  const area = globalThis.chrome?.storage?.local, listeners = [];
  // sem escolha guardada, vale o idioma do navegador
  let lang = /^pt/i.test(navigator.language) ? 'pt-BR' : 'en-US';
  const fill = (s, v, to) => (to === 'pt-BR' ? s : EN[s] ?? s).replace(/\{(\d)\}/g, (_, n) => v[n]);
  const t = (s, ...v) => fill(s, v, lang);
  const L = (s, ...v) => '\u0001' + JSON.stringify([s, ...v]) + '\u0002';
  // data guardada no quadro: ano, mês, dia (0 quando só há o mês) e, se houver, [hora, minuto]
  const date = (y, m, d, time) => '\u0001' + JSON.stringify([0, y, m, d, time]) + '\u0002';
  function show(str, to = lang) {
    return String(str ?? '').replace(/\u0001([^\u0001\u0002]*)\u0002/g, (_, json) => {
      const [s, ...v] = JSON.parse(json);
      if (s !== 0) return fill(s, v.map(x => (typeof x === 'string' ? show(x, to) : x)), to);
      const [y, m, d, time] = v, when = new Date(y, m, d || 1, ...(time || []));
      const day = when.toLocaleDateString(to, { day: d ? 'numeric' : undefined, month: 'long', year: 'numeric' });
      return time ? `${day}, ${when.toLocaleTimeString(to, { hour: to === 'pt-BR' ? '2-digit' : 'numeric', minute: '2-digit' })}` : day;
    });
  }
  function use(next) {
    if (!/^(pt-BR|en-US)$/.test(next) || next === lang) return;
    lang = next;
    listeners.forEach(f => f());
  }
  // a escolha vale para o botão do VGen e para todas as abas do quadro
  const ready = Promise.resolve(area?.get('lang')).then(r => use(r?.lang)).catch(e => console.error('vRefboard:', e));
  globalThis.chrome?.storage?.onChanged?.addListener((changes, where) => { if (where === 'local') use(changes.lang?.newValue); });
  return {
    t, L, date, show, ready,
    get lang() { return lang; },
    set(next) { use(next); area?.set({ lang: next }); },
    onChange: f => listeners.push(f),
  };
})();
