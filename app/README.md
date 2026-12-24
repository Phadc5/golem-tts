# Golem TTS Live — casca nativa Windows

criado por Pedrão_PH

Janela própria do Golem TTS feita com **Neutralinojs** (grátis, sem chaves).
No Windows ela usa o **WebView2** (o motor do Edge) — é isso que permite ao
`speechSynthesis` enxergar as **vozes naturais pt-BR do Edge**. Por isso
Neutralinojs, e não Electron.

## Como funciona

1. Ao abrir, a casca confere se o motor Node responde em
   `http://localhost:4322/api/status`.
2. Se não responder, ela liga o motor **escondido** (sem janela preta):
   PowerShell `Start-Process -WindowStyle Hidden` rodando `node server.js`
   na pasta do app (a mesma do `GolemTTS.exe`; se `server.js` não estiver
   ali, tenta `%USERPROFILE%\GolemTTS`). O Node é procurado primeiro em
   `C:\Program Files\nodejs\node.exe`, depois no PATH. O comando vai em
   `-EncodedCommand` (base64), então pastas com espaços/acentos não quebram.
   Registro do motor: `motor.log` / `motor-erro.log` na pasta do app
   (se o log estiver preso, tenta de novo sem log). Espera até ~15s.
3. Com o motor no ar, o app de verdade abre num iframe para
   `http://localhost:4322`. Se o motor não subir, aparece uma mensagem em
   português com botão **Tentar de novo**.
4. Janela sem barra do Windows (borderless), com barra própria no tema
   vermelho/roxo: arrastar pela barra, duplo clique maximiza/restaura,
   botões minimizar / maximizar / fechar. Tamanho inicial 1180×860 e a
   janela lembra tamanho/posição (`useSavedState`).

## Bandeja e fechar

- **X (ou Alt+F4) esconde para a bandeja do sistema** — o motor e a leitura
  da live continuam rodando. Para voltar: menu da bandeja → **Abrir o
  Golem TTS**. (Clicar direto no ícone da bandeja não reabre: limitação do
  Neutralinojs, só o menu funciona.)
- **Sair** no menu da bandeja encerra a casca e, **somente se foi esta casca
  que ligou o motor**, encerra o motor junto (sem processo órfão). Se o
  motor já estava no ar antes de abrir a casca, ele não é tocado.
- Se a bandeja não puder ser criada, o X fecha tudo (mas não mata um motor
  que já estava rodando).

## Instalar (Windows)

Copie **`GolemTTS.exe`** e **`resources.neu`** (de `dist-windows/`) para a
pasta do Golem TTS — a mesma do `server.js`, normalmente
`%USERPROFILE%\GolemTTS`. Os dois arquivos precisam ficar juntos.
Requer: Node.js instalado (o instalador já cuida) e WebView2 (já vem no
Windows 10/11 atualizado; se faltar, o instalador gratuito da Microsoft
resolve: "Microsoft Edge WebView2 Runtime").

> O ícone da janela/barra de tarefas/bandeja é a logo do Golem (config +
> PNG). O ícone do arquivo `.exe` no Explorer continua sendo o padrão do
> Neutralinojs — trocar esse exige um passo extra no Windows (ex.: rcedit
> com `resources/icons/golem.ico`), que não foi feito aqui.

## Reconstruir

Precisa de Node.js e internet na primeira vez (baixa o `neu` e os binários
do Neutralinojs, tudo grátis).

- **Windows:** clique duas vezes em `build.bat`.
- **Linux/Mac:** `./build.sh`.

Os dois fazem: `npm install` → `neu update` → `neu build --release` e
deixam a entrega em `dist-windows/` (`GolemTTS.exe` + `resources.neu`).
O build completo (Linux/Mac/Windows) fica em `dist/GolemTTS/`.

Versões fixadas: neu CLI 11.8.0, binários/cliente Neutralinojs 6.11.0
(ver `package.json` e `neutralino.config.json`).

## Estrutura

- `neutralino.config.json` — janela borderless 1180×860, título, ícone,
  permissões mínimas (`app.exit`, `os.execCommand`, `os.setTray`,
  `window.*`, `events.on`).
- `resources/index.html` + `resources/styles.css` — barra de título,
  tela de espera/erro e o iframe do app.
- `resources/js/main.js` — lógica da casca (motor, bandeja, janela).
- `resources/js/neutralino.js` — cliente oficial (baixado pelo `neu update`;
  não editar na mão).
- `resources/icons/` — logo (janela, bandeja e o `.ico`).
- `dist-windows/` — entrega pronta para o Windows.

## Só dá para confirmar no Windows

Este build foi gerado numa VM Linux, sem testar no Windows. Conferir lá:

1. WebView2 presente e a janela abre sem erro.
2. **Vozes naturais pt-BR aparecem na lista** do app (o motivo de tudo) e
   a leitura sai com a voz natural.
3. Motor sobe escondido, sem janela preta piscando, com o motor parado
   antes de abrir a casca.
4. Bandeja: ícone aparece, X esconde, **Abrir** volta, **Sair** encerra
   (e o motor que a casca ligou sai junto; conferir no Gerenciador de
   Tarefas). E se a leitura continua com a janela escondida na bandeja.
5. Arrastar pela barra, duplo clique, minimizar/maximizar/restaurar e
   redimensionar pelas bordas (janela borderless).
6. Abrir a casca com o motor já no ar (não pode subir um segundo motor).
