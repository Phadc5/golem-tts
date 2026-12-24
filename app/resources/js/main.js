// Golem TTS Live — casca nativa (Neutralinojs, WebView2 no Windows)
// criado por Pedrão_PH
//
// O que esta casca faz:
//   1. Barra de titulo propria (janela borderless): arrastar, min/max/fechar.
//   2. Ao abrir, confere se o motor Node responde em http://localhost:4322.
//      Se nao responder, liga o motor escondido (sem janela preta) e espera.
//   3. Mostra o app de verdade num iframe apontando para localhost:4322.
//      As vozes naturais sao geradas pelo motor (a janela nao enxerga a
//      biblioteca do Edge; so Daniel/Maria do Windows).
//   4. Bandeja do sistema: X esconde para a bandeja; "Sair" no menu encerra.
//
// Decisoes sobre o motor Node:
//   - Fechar/esconder a janela NAO mata o motor: a leitura da live continua
//     e reabrir e instantaneo.
//   - "Sair" na bandeja encerra a casca e, SOMENTE se foi esta casca que
//     ligou o motor, encerra o motor tambem (sem deixar processo orfao).
//     Se o motor ja estava no ar antes (ex.: aberto pelo atalho antigo),
//     ele nao e tocado.

'use strict';

const MOTOR_URL = 'http://localhost:4322';
const STATUS_URL = MOTOR_URL + '/api/status';

let trayOk = false;        // bandeja criada com sucesso?
let motorPid = null;       // PID do motor, se foi esta casca que ligou
let ligando = false;       // evita duas tentativas ao mesmo tempo

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- util
function mostrarSplash(msg, comErro) {
  $('splash').hidden = false;
  $('app-frame').hidden = true;
  $('splash-msg').textContent = msg;
  $('spinner').hidden = !!comErro;
  $('btn-retry').hidden = !comErro;
  $('splash-hint').hidden = !comErro;
}

function mostrarApp() {
  const frame = $('app-frame');
  if (!frame.src) frame.src = MOTOR_URL + '/';
  $('splash').hidden = true;
  frame.hidden = false;
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// O motor responde E e o Golem TTS? (Qualquer outro programa na porta 4322
// nao conta: antes a casca abria o app apontando para o programa errado.)
async function motorNoAr() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1500);
    const res = await fetch(STATUS_URL, { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok) return false;
    const d = await res.json().catch(() => null);
    return !!(d && d.ok && d.version);
  } catch (e) {
    return false;
  }
}

async function esperarMotor(segundos) {
  const fim = Date.now() + segundos * 1000;
  while (Date.now() < fim) {
    if (await motorNoAr()) return true;
    await dormir(500);
  }
  return motorNoAr();
}

// ------------------------------------------------- ligar o motor escondido
// Escolha: PowerShell Start-Process -WindowStyle Hidden.
// Motivo: e o jeito mais robusto de subir o Node SEM janela de console
// piscando/aberta (start /b mantem o console preso e pode piscar).
// O PowerShell em si roda escondido e sai na hora; o Node fica rodando
// solto, escondido. Caminhos com espacos vao entre aspas simples do
// PowerShell (aspa simples interna e duplicada, regra do PowerShell).
function psQuote(s) {
  return "'" + String(s).replace(/'/g, "''") + "'";
}

function comandoLigarMotor(comLog) {
  // Pasta do app: onde estao GolemTTS.exe + resources.neu + server.js
  // (instalado: %USERPROFILE%\GolemTTS). Se server.js nao estiver ali,
  // cai para %USERPROFILE%\GolemTTS.
  const pastaApp = (typeof NL_PATH !== 'undefined' && NL_PATH) ? NL_PATH : '.';
  const linhas = [
    "$dir = " + psQuote(pastaApp),
    "if (-not (Test-Path (Join-Path $dir 'server.js'))) { $dir = Join-Path $env:USERPROFILE 'GolemTTS' }",
    // Node: primeiro o caminho padrao do instalador, senao o do PATH.
    "$node = 'C:\\Program Files\\nodejs\\node.exe'",
    "if (-not (Test-Path $node)) { $node = 'node' }",
    // Caminho completo do server.js: o instalador reconhece o motor pela
    // linha de comando ao reiniciar na Etapa 4.
    "$argsStart = @{ FilePath = $node; ArgumentList = ('\"' + (Join-Path $dir 'server.js') + '\"'); WorkingDirectory = $dir; WindowStyle = 'Hidden'; PassThru = $true }",
  ];
  if (comLog) {
    linhas.push(
      "$argsStart.RedirectStandardOutput = Join-Path $dir 'motor.log'",
      "$argsStart.RedirectStandardError = Join-Path $dir 'motor-erro.log'"
    );
  }
  linhas.push(
    "$p = Start-Process @argsStart",
    // PID em arquivo: com background:true o stdout nao volta para a casca,
    // e sem o PID o Sair da bandeja nao conseguia encerrar o motor que ela
    // mesma ligou (ficava orfao segurando a porta).
    "Set-Content -Path (Join-Path $dir 'motor.pid') -Value $p.Id",
    "Write-Output $p.Id"
  );
  const script = linhas.join('; ');
  // -EncodedCommand (base64 UTF-16LE): o script inteiro viaja sem aspas,
  // entao espacos/acentos/aspa no caminho da pasta nao quebram o comando.
  let bin = '';
  for (let i = 0; i < script.length; i++) {
    const c = script.charCodeAt(i);
    bin += String.fromCharCode(c & 0xff, (c >> 8) & 0xff);
  }
  return 'powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden ' +
    '-EncodedCommand ' + btoa(bin);
}

async function tentarLigarMotor(comLog) {
  try {
    // background:true e essencial: o Node filho herda o pipe de saida e,
    // sem isso, a promessa nunca resolve (a tela fica em "Ligando o motor"
    // mesmo com o motor ja no ar). Quem confirma e o esperarMotor().
    await Neutralino.os.execCommand(comandoLigarMotor(comLog), { background: true });
    return true;
  } catch (e) {
    console.warn('Nao consegui executar o comando de ligar o motor:', e);
    return false;
  }
}

async function lerMotorPid() {
  try {
    const pastaApp = (typeof NL_PATH !== 'undefined' && NL_PATH) ? NL_PATH : '.';
    const txt = await Neutralino.filesystem.readFile(pastaApp + '/motor.pid');
    const pid = parseInt(String(txt || '').trim(), 10);
    if (Number.isInteger(pid) && pid > 0) motorPid = pid;
  } catch (e) { /* sem pid: Sair fecha a casca e o motor fica p/ reabrir rapido */ }
}

async function garantirMotor() {
  if (ligando) return;
  ligando = true;
  try {
    mostrarSplash('Conectando ao motor do Golem TTS…', false);
    if (await motorNoAr()) { mostrarApp(); return; }

    mostrarSplash('Ligando o motor… só um instante.', false);
    // 1a tentativa: com registro em motor.log / motor-erro.log.
    await tentarLigarMotor(true);
    if (await esperarMotor(6)) { await lerMotorPid(); mostrarApp(); return; }

    // 2a tentativa: sem registro (ex.: arquivo de log preso por outro processo).
    motorPid = null;
    await tentarLigarMotor(false);
    if (await esperarMotor(9)) { await lerMotorPid(); mostrarApp(); return; }

    mostrarSplash(
      'Não consegui ligar o motor do Golem TTS neste PC. ' +
      'Toque em "Tentar de novo" ou confira as dicas abaixo.', true);
  } finally {
    ligando = false;
  }
}

// ---------------------------------------------------------------- janela
async function alternarMaximizar() {
  try {
    if (await Neutralino.window.isMaximized()) await Neutralino.window.unmaximize();
    else await Neutralino.window.maximize();
  } catch (e) { /* janela ainda subindo; ignora */ }
}

async function fecharParaBandejaOuSair() {
  if (trayOk) {
    // X = esconde para a bandeja. Motor e leitura continuam.
    try { await Neutralino.window.hide(); return; } catch (e) { /* cai p/ sair */ }
  }
  await sairDeVerdade();
}

async function sairDeVerdade() {
  // So encerra o motor se foi esta casca que ligou ele.
  if (motorPid) {
    try {
      // Sem background: espera o taskkill terminar antes de sair, senao o
      // exit pode matar o comando no meio e o motor fica orfao.
      await Neutralino.os.execCommand('taskkill /PID ' + motorPid + ' /T /F');
    } catch (e) { /* motor ja tinha saido */ }
  }
  Neutralino.app.exit();
}

function montarBandeja() {
  if (typeof NL_MODE !== 'undefined' && NL_MODE !== 'window') return;
  if (!Neutralino.os || typeof Neutralino.os.setTray !== 'function') return;
  Neutralino.os.setTray({
    icon: '/resources/icons/trayIcon.png',
    menuItems: [
      { id: 'ABRIR', text: 'Abrir o Golem TTS' },
      { id: 'SEP', text: '-' },
      { id: 'SAIR', text: 'Sair' }
    ]
  }).then(() => { trayOk = true; })
    .catch((e) => { trayOk = false; console.warn('Bandeja indisponivel:', e); });
}

function aoClicarNaBandeja(event) {
  const id = event && event.detail && event.detail.id;
  if (id === 'ABRIR') {
    Neutralino.window.show().then(() => Neutralino.window.focus()).catch(() => {});
  } else if (id === 'SAIR') {
    sairDeVerdade();
  }
}

// ---------------------------------------------------------------- inicio
Neutralino.init();

Neutralino.events.on('trayMenuItemClicked', aoClicarNaBandeja);
// Fechar pelo sistema (Alt+F4 etc.): mesmo comportamento do X.
// exitProcessOnClose=false no config e o que permite interceptar aqui.
Neutralino.events.on('windowClose', fecharParaBandejaOuSair);

$('btn-min').addEventListener('click', () => Neutralino.window.minimize());
$('btn-max').addEventListener('click', alternarMaximizar);
$('btn-close').addEventListener('click', fecharParaBandejaOuSair);
$('btn-retry').addEventListener('click', garantirMotor);
$('titlebar-drag').addEventListener('dblclick', alternarMaximizar);

// Arrastar a janela pela barra de titulo (botoes ficam de fora).
if (Neutralino.window && typeof Neutralino.window.setDraggableRegion === 'function') {
  Neutralino.window.setDraggableRegion('titlebar-drag').catch((e) =>
    console.warn('setDraggableRegion falhou:', e));
}

montarBandeja();
garantirMotor();
