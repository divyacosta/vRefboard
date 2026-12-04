# vRefboard

Extensão do Chrome para artistas do VGen. Com um clique, ela abre o pedido de comissão em um quadro com as imagens de referência e as respostas do cliente, pronto para anotar e exportar.

![Quadro com as referências e as respostas do cliente](imagens/quadro.png)

## Como instalar

1. Baixe o [vRefboard.zip](../../releases/latest/download/vRefboard.zip).
2. Extraia o arquivo: clique nele com o botão direito e escolha **Extrair tudo**. Guarde a pasta em um lugar fixo, porque o Chrome usa os arquivos dela.
3. No Chrome, abra `chrome://extensions`.
4. Ligue o **Modo do desenvolvedor**, no canto superior direito.
5. Clique em **Carregar sem compactação** e escolha a pasta **vRefboard**, a que tem o arquivo `manifest.json` dentro.

Se o VGen já estava aberto, recarregue a página.

## Como usar

1. Abra um pedido em [vgen.co/creator](https://vgen.co/creator).
2. Clique em **Abrir no vRefboard**, no canto inferior direito.
3. Espere chegar a 100%. O quadro abre sozinho.

![Botão mostrando o progresso da leitura](imagens/botao.png)

No quadro você pode mover as peças, desenhar, escrever notas e arrastar outras imagens para dentro. Para levar a outro programa, salve ou copie em PNG ou SVG. No SVG, cada elemento fica solto.

Para rever quadros antigos, clique no ícone da extensão na barra do Chrome.

## Como atualizar

Baixe o zip novo, substitua os arquivos na mesma pasta e clique em recarregar no vRefboard, em `chrome://extensions`. Não remova a extensão nem mude a pasta de lugar: isso apaga os seus quadros.

## Privacidade

A extensão só lê o pedido que você abriu, quando você clica no botão. Os quadros ficam salvos no seu computador e nada é enviado para outro lugar.

## Para quem programa

Não há build nem dependências: o código está em `extensao/`. Para testar com um pedido de exemplo, rode `node teste/server.js` e abra `http://localhost:4178/teste/index.html`.

---

Projeto independente, sem ligação com o VGen.
