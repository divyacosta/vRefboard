// Gera um zip por navegador, com as instruções dentro. Uso: node empacotar.js [pasta para testes no Firefox]
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'vrefboard-')), tar = process.platform === 'win32' ? 'C:/Windows/System32/tar.exe' : 'bsdtar';
const zip = (name, cwd) => execFileSync(tar, ['-a', '-cf', path.join(__dirname, name), ...fs.readdirSync(cwd)], { cwd });
// BOM e CRLF para o Bloco de notas mostrar os acentos e as linhas em qualquer Windows
const guide = (dir, pt, en) => [['Como instalar.txt', pt], ['How to install.txt', en]].forEach(([file, text]) => fs.writeFileSync(path.join(dir, file), '\ufeff' + text.replace(/\n/g, '\r\n')));

// O Chrome e os navegadores feitos a partir dele usam os mesmos arquivos; só as instruções mudam.
for (const name of ['Chrome', 'Edge', 'Opera', 'Brave', 'Vivaldi']) {
  const id = name.toLowerCase(), dir = path.join(out, id);
  fs.cpSync(path.join(__dirname, 'extensao'), path.join(dir, 'vRefboard'), { recursive: true });
  guide(dir, `Como instalar o vRefboard no ${name}

1. Extraia o zip e guarde a pasta vRefboard em um lugar fixo, porque o navegador usa os arquivos dela.
2. No ${name}, abra ${id}://extensions
3. Ligue o Modo do desenvolvedor.
4. Clique em "Carregar sem compactação" (o nome pode mudar um pouco) e escolha a pasta vRefboard, a que tem o arquivo manifest.json dentro.
5. Se o VGen já estava aberto, recarregue a página.
`, `How to install vRefboard on ${name}

1. Unzip the file and keep the vRefboard folder somewhere permanent, because the browser uses the files in it.
2. In ${name}, open ${id}://extensions
3. Turn on Developer mode.
4. Click "Load unpacked" (the wording may differ a little) and choose the vRefboard folder, the one with manifest.json inside.
5. If VGen was already open, reload the page.
`);
  zip(`vRefboard-${id}.zip`, dir);
}

const firefox = path.join(out, 'firefox');
fs.cpSync(path.join(__dirname, 'extensao'), firefox, { recursive: true });
const m = JSON.parse(fs.readFileSync(path.join(firefox, 'manifest.json'), 'utf8'));
delete m.minimum_chrome_version;
m.background = { scripts: ['background.js'] };
m.browser_specific_settings = { gecko: { id: 'vrefboard@extensao', strict_min_version: '128.0', data_collection_permissions: { required: ['none'] } } };
fs.writeFileSync(path.join(firefox, 'manifest.json'), JSON.stringify(m, null, 2));
guide(firefox, `Como instalar o vRefboard no Firefox

1. Não precisa extrair o zip.
2. No Firefox, abra about:debugging#/runtime/this-firefox
3. Clique em "Carregar extensão temporária" e escolha o zip.
4. Se o VGen já estava aberto, recarregue a página.

O Firefox remove a extensão quando é fechado. Repita os passos 2 e 3 quando abrir de novo.
`, `How to install vRefboard on Firefox

1. No need to unzip the file.
2. In Firefox, open about:debugging#/runtime/this-firefox
3. Click "Load Temporary Add-on" and choose the zip.
4. If VGen was already open, reload the page.

Firefox removes the extension when it is closed. Repeat steps 2 and 3 when you open it again.
`);
zip('vRefboard-firefox.zip', firefox);
if (process.argv[2]) fs.cpSync(firefox, process.argv[2], { recursive: true });
fs.rmSync(out, { recursive: true });
