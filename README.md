# vRefboard

Extensão de navegador para artistas do VGen. Funciona no Chrome, Edge, Opera, Brave e Vivaldi, e em teste no Firefox. Com um clique, ela abre o pedido de comissão em um quadro com as imagens de referência e as respostas do cliente, pronto para anotar e exportar.

![Quadro com as referências e as respostas do cliente](imagens/quadro.png)

## Como instalar

### Chrome, Edge, Opera, Brave e Vivaldi

1. Baixe o zip do seu navegador:

   | Navegador | Arquivo | Página de extensões |
   |---|---|---|
   | Chrome | [vRefboard-chrome.zip](../../releases/latest/download/vRefboard-chrome.zip) | `chrome://extensions` |
   | Edge | [vRefboard-edge.zip](../../releases/latest/download/vRefboard-edge.zip) | `edge://extensions` |
   | Opera | [vRefboard-opera.zip](../../releases/latest/download/vRefboard-opera.zip) | `opera://extensions` |
   | Brave | [vRefboard-brave.zip](../../releases/latest/download/vRefboard-brave.zip) | `brave://extensions` |
   | Vivaldi | [vRefboard-vivaldi.zip](../../releases/latest/download/vRefboard-vivaldi.zip) | `vivaldi://extensions` |

2. Extraia o arquivo: clique nele com o botão direito e escolha **Extrair tudo**. Guarde a pasta em um lugar fixo, porque o navegador usa os arquivos dela.
3. Abra a página de extensões do seu navegador, que está na tabela acima.
4. Ligue o **Modo do desenvolvedor**.
5. Clique em **Carregar sem compactação** (o nome muda um pouco em cada navegador) e escolha a pasta **vRefboard**, a que tem o arquivo `manifest.json` dentro.

Se o VGen já estava aberto, recarregue a página. É preciso ter a versão 102 do Chrome ou mais nova.

### Firefox

No Firefox a extensão ainda precisa ser carregada de novo cada vez que ele é aberto.

1. Baixe o [vRefboard-firefox.zip](../../releases/latest/download/vRefboard-firefox.zip). Não precisa extrair.
2. Abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária** e escolha o zip.

É preciso ter a versão 128 ou mais nova.

## Como usar

1. Abra um pedido em [vgen.co/creator](https://vgen.co/creator).
2. Clique em **Abrir no vRefboard**, no canto inferior direito.
3. Espere chegar a 100%. O quadro abre sozinho.

![Botão mostrando o progresso da leitura](imagens/botao.png)

No quadro você pode mover as peças, desenhar, escrever notas e arrastar outras imagens para dentro. Nas notas, **Enter** conclui e **Shift+Enter** pula linha. **Resetar** apaga as notas e os desenhos e põe as peças de volta no lugar (o **Desfazer** traz de volta). Para levar a outro programa, salve ou copie em PNG ou SVG. No SVG, cada elemento fica solto.

Cada vez que você clica no botão do VGen, o pedido abre limpo, sem as anotações de antes: salve ou copie antes de puxar de novo. O ícone da extensão, na barra do navegador, reabre o último quadro como você deixou. Para rever outro, abra o pedido no VGen e clique no botão de novo.

## Português e inglês

Os botões **PT** e **EN**, no topo do quadro, escolhem entre português (Brasil) e inglês (EUA). Sem escolha, vale o idioma do navegador. A troca vale para o quadro, os avisos e o botão do VGen; o que o cliente escreveu não é traduzido. Se você já moveu peças ou anotou, nada sai do lugar na troca: use **Resetar** (ou puxe o pedido de novo) se os textos ficarem apertados.

**In English:** vRefboard opens a VGen commission request in a board you can annotate and export. Use the **PT / EN** buttons at the top of the board to switch the language. Each zip includes installation steps in English (`How to install.txt`).

## Fichas do Toyhouse

Se o pedido citar um personagem do [Toyhouse](https://toyhou.se), o quadro ganha uma parte com a ficha dele: ícone e dono, todas as imagens da galeria com o crédito de cada uma, os textos do perfil, relacionamentos, personagens ligados, posse e termos. Só o Toyhouse é lido; outros sites ficam como link.

Se a ficha não abrir, um aviso no quadro mostra o link: abra no navegador, passe pela verificação ou aviso do site (entre na conta, se a ficha pedir) e puxe o pedido de novo.

## Links do Google Drive

Arquivos, pastas e documentos do Drive citados no pedido entram em uma parte própria do quadro. Imagens vêm no tamanho original; PSD, PDF, vídeo e outros formatos vêm como prévia; documentos vêm como texto; o que não tem prévia vai para o aviso com o link. Uma pasta traz até 60 imagens.

O link precisa estar como "Qualquer pessoa com o link" ou compartilhado com a conta em que você está logada.

## Imgur e Discord

Imagens e álbuns do Imgur e endereços diretos de imagem do Discord citados no pedido ganham a sua parte no quadro. Links do Discord vencem depois de um tempo; conversas e canais não são lidos.

## Quando um arquivo não entra

Um aviso laranja no topo do quadro mostra o nome de cada arquivo que ficou de fora, o motivo e o endereço completo. Clique no endereço, baixe o arquivo e arraste para o quadro.

## Como atualizar

Baixe o zip novo, substitua os arquivos na mesma pasta e clique em recarregar no vRefboard, na página de extensões. Não remova a extensão nem mude a pasta de lugar: isso apaga os seus quadros.

## Privacidade

A extensão só lê o pedido que você abriu, quando você clica no botão, e os links do Toyhouse, Google Drive, Imgur e Discord citados nele (esses sites recebem a visita como se você abrisse o link). Os quadros ficam salvos no seu computador e nada é enviado para outro lugar.

## Para quem programa

Não há dependências: o código está em `extensao/`, e `node empacotar.js` gera um zip para cada navegador. Para testar com um pedido de exemplo, rode `node teste/server.js` e abra `http://localhost:4178/teste/index.html`.

---

Projeto independente, sem ligação com o VGen.
