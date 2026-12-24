'use strict';
// Golem TTS Live — grátis, sem chaves.
// Twitch: IRC anônimo (só leitura). TikTok: biblioteca opcional, só @ público.
// Uso: node server.js [--twitch golem_sinistro] [--tiktok golem_sinistrotwitch] [--port 4322]
// Os canais também podem ser trocados na tela (Salvar e reconectar): ficam salvos
// em config.json e as DUAS plataformas reconectam juntas, cada uma por si.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { evaluate, SpamGate, normalizeKey } = require('./lib/filters');
const crypto = require('crypto');
const { connectTwitch } = require('./lib/twitch');
const { connectTikTok } = require('./lib/tiktok');
const { checkUpdate, applyUpdate } = require('./lib/update');
const edgeTts = require('./lib/edge-tts');
const eng = require('./lib/engagement');
const { setObsScene, setObsSource, pingObs } = require('./lib/obs');
const { spawn } = require('child_process');

const APP_VERSION = '0.5.3';
// Atualização pelo botão do app: releases públicas do GitHub (autorizado pelo senhor).
const DEFAULT_UPDATE_URL = 'https://github.com/Phadc5/golem-tts/releases/latest/download/atualizacao.json';

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const CONFIG_PATH = path.join(__dirname, 'config.json');
function loadConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) || {}; } catch { return {}; }
}
const saved = loadConfig();
let TWITCH = arg('twitch', process.env.TWITCH_CHANNEL || saved.twitch || 'golem_sinistro');
let TIKTOK = arg('tiktok', process.env.TIKTOK_USERNAME || saved.tiktok || 'golem_sinistrotwitch');
const PORT_RAW = Number(arg('port', process.env.PORT || 4322));
const PORT = Number.isInteger(PORT_RAW) && PORT_RAW > 0 && PORT_RAW <= 65535 ? PORT_RAW : 4322;
const HOST = arg('host', process.env.HOST || '0.0.0.0'); // LAN: abrir no celular na mesma Wi-Fi

const clients = new Set();
const status = { twitch: 'starting', tiktok: 'starting', detail: {} };
// Live de verdade (separado de "conectado ao chat"): true=ao vivo,
// false=fora do ar, null=ainda conferindo/sem certeza. Nunca afirmar
// "lendo a live" com o canal fora do ar.
const liveState = { twitch: { live: null, checkedAt: 0 }, tiktok: { live: null, checkedAt: 0 } };
function livePayload() {
  // TikTok: 'connected' so sai com prova de live (fetchIsLive===true
  // em lib/tiktok.js); connect() resolver sozinho NAO prova live.
  liveState.tiktok.live = status.tiktok === 'connected' ? true
    : (status.tiktok === 'waiting-live' || status.tiktok === 'offline-or-error') ? false : null;
  return liveState;
}
const PLAT_FILTER_DEFAULTS = { mode:'all', ignoreCommands:true, ignoreBots:true, blockedWords:[],
  maxChars:220, minChars:2, duplicateWindowMs:60000, perUserCooldownMs:8000, announceGifts:true, announceFollows:true, modSubOnly:false };
function platFilters(src, legacy) {
  const out = {};
  for (const plat of ['twitch','tiktok']) {
    const base = Object.assign({}, PLAT_FILTER_DEFAULTS, legacy || {}, (src && src[plat]) || {});
    delete base.maxQueue; delete base.platforms;
    out[plat] = base;
  }
  return out;
}
let filterOpts = Object.assign({ mode:'all', ignoreCommands:true, ignoreBots:true, blockedWords:[],
  maxChars:220, perUserCooldownMs:8000, maxQueue:20, announceGifts:true, announceFollows:true }, saved.filters || {});
filterOpts.platforms = platFilters(saved.filters && saved.filters.platforms, saved.filters);
function filtersFor(platform) { return filterOpts.platforms[platform] || filterOpts; }
// Quais plataformas entram na leitura: so Twitch, so TikTok ou as duas.
let readPlatforms = {
  twitch: !saved.readPlatforms || saved.readPlatforms.twitch !== false,
  tiktok: !saved.readPlatforms || saved.readPlatforms.tiktok !== false,
};
if (!readPlatforms.twitch && !readPlatforms.tiktok) readPlatforms = { twitch: true, tiktok: true };
// Ajustes de voz (voz escolhida, tom, velocidade, volume) salvos neste PC.
let voiceSettings = (saved.voice && typeof saved.voice === 'object') ? saved.voice : {};
let updateUrl = typeof saved.updateUrl === 'string' && saved.updateUrl ? saved.updateUrl : DEFAULT_UPDATE_URL;
let extras = Object.assign({ giftSound: true, followSound: true, hotkeys: true, smartQueue: true, autoStart: false, edgeVoices: true, prefetch: true, feedLimit: 20,
  accent: 'vermelho', feedFont: 15, soundVolume: 1, announceStart: true, showStates: true, keepAwake: true, voicePerUser: false, highlightWords: '', resumeSummary: true,
  styleCmd: true, styleCmdCooldownSec: 30, styleStyles: ['vilao','heroi','narrador','vozinha','crianca','locutor','monstro','alien','robo2','sussurro'],
  announceRaid: true, raidSound: true, announceJoin: false, joinSound: true, joinMinIntervalSec: 15,
  welcomeSound: true, onlyAllowed: false, allowedUsers: '',
  bigGiftThanks: true, bigGiftThreshold: 100, bigGiftPhrase: 'Muito obrigado pelo presente! Você é incrível!',
  autoBackup: true, backupKeep: 10, backupOnSave: true, backupOnOpen: true,
  savedAuto: true, savedShow: true, savedMax: 30, density: 'normal',
  customVoicesOn: true, presetsOn: true, charShow: true, fxIntensity: 1, profilesMax: 20,
  voicePerUserPitch: 0.05, highlightOn: true, highlightSound: true, highlightPriority: true,
  resumePauseSec: 60, resumeMinMsgs: 5, resumeKeep: 3, exportIncludeSaved: true,
  rehearsalOn: true, rehearsalCount: false, raidMinPeople: 0, welcomeRepeatMin: 0,
  countersShow: true, countersGiftQty: false, muteAutoMin: 0,
  // Pesquisa dos concorrentes (0.5.0): overlay OBS, engajamento, regras etc.
  overlayOn: true, overlayAlert: true, overlayChat: true, overlayGoal: true, overlayLast: true,
  overlayCounters: true, overlayPoll: true, overlayWheel: true, overlayAlertSec: 6,
  overlayChatMax: 8, overlayFont: 28, overlayColor: '#dc2626', overlayPos: 'baixo',
  overlayBg: 'transparente', goalOn: false, goalLabel: 'Meta de presentes', goalTarget: 100, goalMode: 'count',
  queueListShow: true, queueListMax: 8, pronDictOn: true, pronDict: '',
  waitSpeakOn: false, micSensitivity: 0.08, duckMode: 'pausar', duckVolume: 0.2, resumeDelayMs: 700,
  globalHotkeys: false,
  pointsOn: true, pointsPerMsg: 1, pointsPerGift: 10, pointsPerTime: 5, pointsIntervalMin: 10,
  pointsCmd: true, pointsAnnounce: true, giveawayOn: true, giveawayWindowMin: 15, giveawayExcludeMods: false,
  pollOn: true, pollAnnounce: true, wheelOn: true, wheelDurationSec: 6, wheelSource: 'recentes', wheelNames: '',
  rulesOn: true, rulesText: '', rulesSilentCmd: true,
  obsOn: false, obsHost: '127.0.0.1', obsPort: 4455, obsPassword: '',
  // OBS externo / So TTS (0.5.2): obsMode '' = ainda nao respondeu o
  // assistente; 'studio' | 'externo' | 'so-tts'. audioOutput* = saida de
  // som escolhida para a voz (faixa separada no OBS externo).
  obsMode: '', wizardDone: false, audioOutputId: '', audioOutputLabel: '',
  feedShowPlatform: true, feedFilter: 'todas', regularsShow: true, regularsMax: 10, reportMax: 500,
  phoneControl: false, phoneCanClear: false, phoneCanReadMode: false }, saved.extras || {});
function cleanSavedList(list, max) {
  const cap = Math.min(100, Math.max(1, Number(max) || 30));
  const seen = new Set(); const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    const h = String(v || '').trim().replace(/^[@#]/, '').replace(/\s+/g, '');
    if (!/^[A-Za-z0-9_.-]{1,64}$/.test(h)) continue;
    const k = h.toLowerCase(); if (seen.has(k)) continue;
    seen.add(k); out.push(h); if (out.length >= cap) break;
  }
  return out;
}
let savedChannels = {
  twitch: cleanSavedList(saved.savedChannels && saved.savedChannels.twitch),
  tiktok: cleanSavedList(saved.savedChannels && saved.savedChannels.tiktok),
};
function rememberChannel(platform, handle) {
  const list = savedChannels[platform];
  const i = list.findIndex((h) => h.toLowerCase() === handle.toLowerCase());
  if (i >= 0) list.splice(i, 1);
  list.unshift(handle);
  savedChannels[platform] = list.slice(0, Math.min(100, Math.max(1, Number(extras.savedMax) || 30)));
}
const VOICE_CODE_RE = /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/;
function cleanCustomVoices(list) {
  const seen = new Set(); const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    const id = String((v && v.id) || '').trim();
    if (!VOICE_CODE_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name: String((v && v.name) || id).slice(0, 60), gender: v.gender === 'fem' ? 'fem' : 'masc', lang: id.slice(0, 5), custom: true });
    if (out.length >= 30) break;
  }
  return out;
}
let customVoices = cleanCustomVoices(saved.customVoices);
const FX_IDS = ['none', 'eco', 'caverna', 'radio', 'robo', 'monstro', 'alien'];
function cleanPresets(list) {
  const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    if (!v || typeof v !== 'object') continue;
    const name = String(v.name || '').trim().slice(0, 40);
    if (!name) continue;
    const num = (x, min, max, fb) => { const n = Number(x); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb; };
    out.push({ name, platform: v.platform === 'tiktok' ? 'tiktok' : 'twitch',
      voice: String(v.voice || '').slice(0, 200), pitch: num(v.pitch, 0.5, 2, 1),
      rate: num(v.rate, 0.7, 1.5, 1), volume: num(v.volume, 0, 1, 1),
      fx: FX_IDS.includes(v.fx) ? v.fx : 'none' });
    if (out.length >= 30) break;
  }
  return out;
}
let voicePresets = cleanPresets(saved.voicePresets);
const STYLE_IDS = ['vilao','heroi','narrador','vozinha','crianca','locutor','monstro','alien','robo2','sussurro'];
const STYLE_ALIASES = { vilao:'vilao', heroi:'heroi', narrador:'narrador', vozinha:'vozinha', crianca:'crianca',
  locutor:'locutor', monstro:'monstro', alien:'alien', robo:'robo2', robo2:'robo2', sussurro:'sussurro' };
// Perfis salvos: canal/@ + vozes + ajustes. So chaves conhecidas entram.
function cleanProfiles(list) {
  const out = [];
  const str = (v, n) => String(v || '').slice(0, n);
  const pick = (obj, keys) => { const o = {}; if (obj && typeof obj === 'object') for (const k of keys) {
    const v = obj[k]; if (typeof v === 'string') o[k] = v.slice(0, 200);
    else if (typeof v === 'number' && Number.isFinite(v)) o[k] = v;
    else if (typeof v === 'boolean') o[k] = v; } return o; };
  for (const v of Array.isArray(list) ? list : []) {
    if (!v || typeof v !== 'object') continue;
    const name = str(v.name, 40).trim(); if (!name) continue;
    out.push({ name,
      twitch: /^[A-Za-z0-9_.-]{1,64}$/.test(str(v.twitch, 64)) ? str(v.twitch, 64) : '',
      tiktok: /^[A-Za-z0-9_.-]{1,64}$/.test(str(v.tiktok, 64)) ? str(v.tiktok, 64) : '',
      voice: pick(v.voice, ['pitchTw','rateTw','pitchTt','rateTt','vol','volTw','volTt','voiceTw','voiceTt','fxTw','fxTt','charTw','charTt','prefixTw','userTw','beepTw','prefixTt','userTt','beepTt']),
      extras: Object.assign(pick(v.extras, ['voicePerUser','highlightWords','resumeSummary','accent','feedFont','soundVolume',
        'styleCmd','styleCmdCooldownSec','announceRaid','raidSound','announceJoin','joinSound','joinMinIntervalSec',
        'welcomeSound','onlyAllowed','allowedUsers','bigGiftThanks','bigGiftThreshold','bigGiftPhrase','autoBackup','backupKeep',
        'backupOnSave','backupOnOpen','savedAuto','savedShow','savedMax','density','customVoicesOn','presetsOn','charShow','fxIntensity','profilesMax',
        'voicePerUserPitch','highlightOn','highlightSound','highlightPriority','resumePauseSec','resumeMinMsgs','resumeKeep','exportIncludeSaved',
        'rehearsalOn','rehearsalCount','raidMinPeople','welcomeRepeatMin','countersShow','countersGiftQty','muteAutoMin',
        'overlayOn','overlayAlert','overlayChat','overlayGoal','overlayLast','overlayCounters','overlayPoll','overlayWheel','overlayAlertSec','overlayChatMax','overlayFont','overlayColor','overlayPos','overlayBg','goalOn','goalLabel','goalTarget','goalMode','queueListShow','queueListMax','pronDictOn','pronDict','waitSpeakOn','micSensitivity','duckMode','duckVolume','resumeDelayMs','globalHotkeys','pointsOn','pointsPerMsg','pointsPerGift','pointsPerTime','pointsIntervalMin','pointsCmd','pointsAnnounce','giveawayOn','giveawayWindowMin','giveawayExcludeMods','pollOn','pollAnnounce','wheelOn','wheelDurationSec','wheelSource','wheelNames','rulesOn','rulesText','rulesSilentCmd','obsOn','obsHost','obsPort','obsMode','wizardDone','audioOutputId','audioOutputLabel','feedShowPlatform','feedFilter','regularsShow','regularsMax','reportMax','phoneControl','phoneCanClear','phoneCanReadMode']),
        Array.isArray(v.extras && v.extras.styleStyles) ? { styleStyles: v.extras.styleStyles.filter((x) => STYLE_IDS.includes(x)).slice(0, 10) } : {}),
      readPlatforms: { twitch: !v.readPlatforms || v.readPlatforms.twitch !== false,
                       tiktok: !v.readPlatforms || v.readPlatforms.tiktok !== false } });
    if (out.length >= Math.min(100, Math.max(1, Number(extras.profilesMax) || 20))) break;
  }
  return out;
}
let profiles = cleanProfiles(saved.profiles);
let engagement = eng.cleanEngagement(saved.engagement);
let poll = null; let pollTimer = null;
const recentChatters = new Map(); // key -> {platform,user,roles,at} p/ sorteio/roda
let engagementSaveTimer = null;
function saveEngagementSoon() {
  clearTimeout(engagementSaveTimer);
  engagementSaveTimer = setTimeout(() => saveConfig(), 1500);
}
function engagementPayload() {
  return { goalProgress: engagement.goalProgress, lastEvent: engagement.lastEvent,
    winners: engagement.winners, topPoints: eng.topPeople(engagement, 'points', 10),
    regulars: eng.topPeople(engagement, 'messages', Math.min(50, Math.max(1, Number(extras.regularsMax) || 10))),
    poll: eng.pollResults(poll) };
}
function broadcastEngagement(extra) {
  broadcast(Object.assign({ type: 'engagement', engagement: engagementPayload() }, extra || {}));
}
let gate = new SpamGate(filterOpts);
let seq = 0;
let queueHint = 0; // browsers report real queue; this is only a soft server-side cap hint
let twitchConn = null;
let tiktokConn = null;
let generation = 0;
const avatarCache = new Map(); // evita conexão antiga (de um reconectar anterior) mexer no status

function channels() { return { twitch: TWITCH, tiktok: TIKTOK }; }
function statusPayload() { return { type: 'status', status, live: livePayload(), channels: channels(), readPlatforms }; }
function broadcast(obj) {
  const s = `data: ${JSON.stringify(obj)}\n\n`;
  for (const r of clients) { try { r.write(s); } catch { clients.delete(r); } }
}
function setStatus(platform, state, detail) {
  status[platform] = state;
  if (detail) status.detail[platform] = detail; else delete status.detail[platform];
  broadcast(statusPayload());
  console.log(`[${platform}] ${state}${detail ? ' — ' + detail : ''}`);
}
const styleCmdAt = new Map(); // cooldown do comando de estilo, por pessoa
const lastJoinAt = {}; // anti-enxurrada de entradas, por plataforma
function allowedUser(ev) {
  const list = String(extras.allowedUsers || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  const user = normalizeKey(ev.user);
  return list.some((item) => {
    const m = item.match(/^(twitch|tiktok)\s*:\s*(.+)$/i);
    if (m) return m[1].toLowerCase() === ev.platform && normalizeKey(m[2].replace(/^@/, '')) === user;
    return normalizeKey(item.replace(/^@/, '')) === user;
  });
}

// ---- Engajamento/regras/OBS (pesquisa dos concorrentes) ----
function publicExtras() {
  const out = Object.assign({}, extras);
  out.obsPasswordSet = !!extras.obsPassword;
  delete out.obsPassword; // senha do OBS nunca sai do motor
  return out;
}
function announceSystem(platform, text, kind) {
  broadcast({ type: 'chat', id: ++seq, platform: platform || 'twitch', user: 'Golem TTS', text,
    kind: kind || 'system', roles: [], style: '', giftValue: 0, giftCount: 0, raidCount: 0, rehearsal: false, at: Date.now() });
}
function pressKeyWindows(key) {
  if (process.platform !== 'win32') return Promise.reject(new Error('tecla automatica so no Windows'));
  if (!eng.RULE_KEYS.includes(key)) return Promise.reject(new Error('tecla nao permitida'));
  return new Promise((resolve, reject) => {
    const ps = spawn('powershell', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command',
      "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{" + key + "}')"],
      { windowsHide: true });
    ps.on('error', reject);
    ps.on('close', (code) => code === 0 ? resolve({ ok: true }) : reject(new Error('PowerShell saiu com codigo ' + code)));
  });
}
function runRuleActions(ev) {
  if (extras.rulesOn === false) return [];
  const matched = eng.matchRules(eng.parseRules(extras.rulesText), ev);
  for (const r of matched) {
    if (r.actionType === 'som') {
      broadcast({ type: 'rule-sound', sound: eng.normalizeKey ? r.actionValue.toLowerCase() : r.actionValue, at: Date.now() });
    } else if (r.actionType === 'cena' || r.actionType === 'mostrar' || r.actionType === 'esconder') {
      if (!extras.obsOn) { console.log('[regra-obs] controle do OBS desligado; regra ignorada'); continue; }
      const opts = { host: extras.obsHost, port: extras.obsPort, password: extras.obsPassword };
      const job = r.actionType === 'cena'
        ? setObsScene(Object.assign(opts, { scene: r.actionValue }))
        : setObsSource(Object.assign(opts, { source: r.actionValue, enabled: r.actionType === 'mostrar' }));
      job.then(() => console.log('[regra-obs] ok:', r.actionType, r.actionValue))
         .catch((e) => { console.log('[regra-obs] falhou:', e.message); broadcast({ type: 'obs-error', error: e.message }); });
    } else if (r.actionType === 'tecla') {
      pressKeyWindows(r.actionValue).catch((e) => console.log('[regra-tecla] falhou:', e.message));
    }
  }
  return matched;
}
let pointsTimer = null;
function startPointsTimer() {
  clearInterval(pointsTimer);
  const mins = Math.max(1, Number(extras.pointsIntervalMin) || 10);
  pointsTimer = setInterval(() => {
    if (!extras.pointsOn || !(Number(extras.pointsPerTime) > 0)) return;
    const cutoff = Date.now() - mins * 60000;
    let changed = false;
    for (const [key, c] of recentChatters) {
      if (c.at >= cutoff) { eng.touchPerson(engagement, c.platform, c.user).points += Number(extras.pointsPerTime) || 0; changed = true; }
      else recentChatters.delete(key);
    }
    if (changed) { saveEngagementSoon(); broadcastEngagement(); }
  }, mins * 60000);
  if (pointsTimer.unref) pointsTimer.unref();
}
let hotkeyProc = null;
function syncGlobalHotkeys() {
  const want = extras.globalHotkeys === true && process.platform === 'win32';
  if (want && !hotkeyProc) {
    try {
      hotkeyProc = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden',
        '-File', path.join(__dirname, 'lib', 'hotkeys.ps1'), '-Port', String(PORT)], { windowsHide: true, stdio: 'ignore' });
      hotkeyProc.on('exit', () => { hotkeyProc = null; });
      hotkeyProc.on('error', () => { hotkeyProc = null; });
    } catch { hotkeyProc = null; }
  } else if (!want && hotkeyProc) {
    try { hotkeyProc.kill(); } catch {}
    hotkeyProc = null;
  }
}
function endPoll(announce) {
  if (!poll) return null;
  const results = eng.pollResults(poll);
  poll = null; clearTimeout(pollTimer);
  broadcastEngagement({ pollEnded: results });
  if (announce && extras.pollAnnounce !== false && results.total > 0) {
    const best = Math.max(...results.counts);
    const winners = results.options.filter((_, i) => results.counts[i] === best);
    announceSystem('twitch', 'Enquete encerrada: ' + winners.join(' e ') + ' venceu com ' + best + ' votos.', 'system');
  }
  return results;
}

function handleChat(ev) {
  const pf = filtersFor(ev.platform);
  if (ev.kind === 'gift' && !pf.announceGifts) return;
  if (ev.kind === 'follow' && pf.announceFollows === false) return;
  if (ev.kind === 'raid' && extras.announceRaid === false) return;
  if (ev.kind === 'raid' && Number(extras.raidMinPeople) > 0 && Number(ev.raidCount) > 0
      && Number(ev.raidCount) < Number(extras.raidMinPeople)) return;
  if (ev.kind === 'join') {
    if (!extras.announceJoin) return;
    const minMs = Math.max(0, Number(extras.joinMinIntervalSec) || 0) * 1000;
    const now = Date.now();
    if (minMs && lastJoinAt[ev.platform] && now - lastJoinAt[ev.platform] < minMs) return;
    lastJoinAt[ev.platform] = now;
  }
  // Comando de estilo do espectador: !tts vilao salve (vale nos dois modos).
  if ((!ev.kind || ev.kind === 'chat') && extras.styleCmd !== false) {
    const m = String(ev.text || '').trim().match(/^!tts\s+(\S+)\s+([\s\S]+)$/i);
    if (m) {
      const style = STYLE_ALIASES[normalizeKey(m[1])];
      const allowed = Array.isArray(extras.styleStyles) ? extras.styleStyles : STYLE_IDS;
      if (style && allowed.includes(style)) {
        const key = ev.platform + ':' + normalizeKey(ev.user);
        const cdMs = Math.max(0, Number(extras.styleCmdCooldownSec) || 0) * 1000;
        const now = Date.now();
        if (!cdMs || !styleCmdAt.has(key) || now - styleCmdAt.get(key) >= cdMs) {
          styleCmdAt.set(key, now);
          ev = Object.assign({}, ev, { text: m[2].trim(), style });
        } else {
          // No cooldown: le normal, sem estilo (nao vira bagunca nem some).
          ev = Object.assign({}, ev, { text: m[2].trim() });
        }
      }
    }
  }
  // Enquete pelo chat: !voto 2 (nao le em voz alta).
  if ((!ev.kind || ev.kind === 'chat') && poll && extras.pollOn !== false) {
    const vm = String(ev.text || '').trim().match(/^!voto\s+(\d{1,2})$/i);
    if (vm) {
      const idx = Number(vm[1]) - 1;
      if (idx >= 0 && idx < poll.options.length) {
        poll.votes[eng.personKey(ev.platform, ev.user)] = idx;
        broadcastEngagement();
      }
      return;
    }
  }
  // Pontos: !pontos e !top (resposta falada se configurado).
  if ((!ev.kind || ev.kind === 'chat') && extras.pointsOn && extras.pointsCmd !== false) {
    const cmd = String(ev.text || '').trim().toLowerCase();
    if (cmd === '!pontos' || cmd === '!top') {
      if (extras.pointsAnnounce !== false) {
        if (cmd === '!pontos') {
          const person = engagement.people[eng.personKey(ev.platform, ev.user)];
          announceSystem(ev.platform, ev.user + ' tem ' + (person ? person.points : 0) + ' pontos.', 'system');
        } else {
          const top = eng.topPeople(engagement, 'points', 3);
          announceSystem(ev.platform, top.length ? 'Top pontos: ' + top.map((t) => t.user + ' com ' + t.points).join(', ') + '.' : 'Ainda ninguem tem pontos.', 'system');
        }
      }
      return;
    }
  }
  // Regras: presente/comando -> som/cena/fonte/tecla.
  const matchedRules = runRuleActions(ev);
  if (matchedRules.some((r) => r.trigger.type === 'command') && extras.rulesSilentCmd !== false) return;
  // So quem esta na lista manual (a fonte nao entrega quem o dono segue).
  if (extras.onlyAllowed && (!ev.kind || ev.kind === 'chat') && !allowedUser(ev)) {
    console.log(`[ignorado:fora-da-lista] ${ev.platform} ${ev.user}: ${ev.text}`); return;
  }
  // So moderador e assinante: vale onde a plataforma manda papel (Twitch).
  // Presente/seguidor continuam anunciando; TikTok nao manda papel no chat.
  if (pf.modSubOnly && (!ev.kind || ev.kind === 'chat')) {
    const r = ev.roles || [];
    if (!r.includes('mod') && !r.includes('broadcaster') && !r.includes('sub') && !r.includes('vip')) {
      console.log(`[ignorado:mod-sub] ${ev.platform} ${ev.user}: ${ev.text}`); return;
    }
  }
  const verdict = evaluate(ev, pf);
  if (!verdict.ok) { console.log(`[ignorado:${verdict.reason}] ${ev.platform} ${ev.user}: ${ev.text}`); return; }
  // Sem trava de fila no servidor: quem manda na fila e a tela (fila esperta).
  // A trava antiga bloqueava mensagem legitima mesmo com a leitura desligada.
  // Cooldown/duplicado sao anti-spam de CHAT: presente, seguidor, raid e
  // entrada anunciam mesmo se a pessoa acabou de comentar.
  const gateVerdict = (!ev.kind || ev.kind === 'chat') ? gate.check(ev, verdict.text, 0) : { ok: true };
  if (!gateVerdict.ok) { console.log(`[spam:${gateVerdict.reason}] ${ev.platform} ${ev.user}: ${verdict.text}`); return; }
  const out = { type: 'chat', id: ++seq, platform: ev.platform, user: ev.user, text: verdict.text, kind: ev.kind || 'chat',
    roles: ev.roles || [], style: ev.style || '', giftValue: Number(ev.giftValue) || 0,
    giftCount: Number(ev.giftCount) || 0, raidCount: Number(ev.raidCount) || 0, rehearsal: !!ev.rehearsal, at: Date.now() };
  broadcast(out);
  // Pontos, regulares, meta e ultimo evento (overlay/relatorio).
  // Ensaio nao conta: e teste, nao infla pontos/meta nem entra no sorteio.
  if (!ev.rehearsal) try {
    const person = eng.touchPerson(engagement, ev.platform, ev.user);
    if (!ev.kind || ev.kind === 'chat') {
      person.messages += 1;
      if (extras.pointsOn) person.points += Number(extras.pointsPerMsg) || 0;
      recentChatters.set(eng.personKey(ev.platform, ev.user),
        { platform: ev.platform, user: ev.user, roles: ev.roles || [], at: Date.now() });
    }
    if (ev.kind === 'gift') {
      person.gifts += Math.max(1, Number(ev.giftCount) || 1);
      person.giftValue += Number(ev.giftValue) || 0;
      if (extras.pointsOn) person.points += Number(extras.pointsPerGift) || 0;
      engagement.goalProgress += extras.goalMode === 'diamonds'
        ? (Number(ev.giftValue) || 0) : Math.max(1, Number(ev.giftCount) || 1);
    }
    if (['gift','follow','raid','join'].includes(ev.kind)) {
      engagement.lastEvent = { kind: ev.kind, platform: ev.platform, user: ev.user, text: verdict.text, at: Date.now() };
    }
    saveEngagementSoon();
    broadcastEngagement();
  } catch {}
  console.log(`[${ev.platform}] ${ev.user}: ${verdict.text}`);
}

// Confere se a Twitch esta AO VIVO de verdade, sem chave: decapi.me
// (uptime). Fora do ar responde "... is offline"; ao vivo responde a
// duracao. Erro/timeout = null (conferindo), nunca chuta.
let liveTimer = null;
async function checkTwitchLive() {
  const canal = TWITCH;
  try {
    const r = await fetch('https://decapi.me/twitch/uptime/' + encodeURIComponent(canal),
      { signal: AbortSignal.timeout(6000) });
    const txt = (await r.text()).trim();
    if (canal !== TWITCH) return; // canal trocou no meio da consulta
    if (/not found/i.test(txt)) { liveState.twitch.live = false; liveState.twitch.exists = false; }
    else if (/offline|not live|error/i.test(txt)) { liveState.twitch.live = false; liveState.twitch.exists = true; }
    else if (/\d+\s*(second|minute|hour|day)/i.test(txt)) { liveState.twitch.live = true; liveState.twitch.exists = true; }
    else liveState.twitch.live = null;
  } catch { if (canal === TWITCH) liveState.twitch.live = null; }
  liveState.twitch.checkedAt = Date.now();
  broadcast(statusPayload());
}
function startLiveWatch() {
  liveState.twitch = { live: null, checkedAt: 0, exists: null };
  checkTwitchLive();
  clearInterval(liveTimer);
  liveTimer = setInterval(checkTwitchLive, 60000);
}

// Conecta Twitch e TikTok AO MESMO TEMPO, cada um independente:
// uma cair/aguardar live nunca derruba a outra.
function connectBoth() {
  const gen = ++generation;
  const guard = (fn) => (...a) => { if (gen === generation) fn(...a); };
  try { twitchConn?.close(); } catch {}
  try { tiktokConn?.close(); } catch {}
  twitchConn = null; tiktokConn = null;
  setStatus('twitch', 'connecting', 'conectando no chat da Twitch');
  setStatus('tiktok', 'connecting', 'procurando a live do TikTok');
  startLiveWatch();
  twitchConn = connectTwitch(TWITCH, { onEvent: guard(handleChat), onStatus: guard(setStatus) });
  Promise.resolve(connectTikTok(TIKTOK, { onEvent: guard(handleChat), onStatus: guard(setStatus) }))
    .then((conn) => { if (gen === generation) tiktokConn = conn; else try { conn?.close(); } catch {} })
    .catch(() => {});
}

// Backup automatico das configuracoes: copias com data em .config-backups/
// (fora do caminho da atualizacao: update.js preserva essa pasta e o
// instalador so copia por cima, sem apagar). Mantem os ultimos N.
const BACKUP_DIR = path.join(__dirname, '.config-backups');
let lastBackupAt = 0;
function listBackups() {
  try {
    return fs.readdirSync(BACKUP_DIR)
      .filter((n) => /^config-\d{4}-\d{2}-\d{2}T[\d-]+Z\.json$/.test(n))
      .sort().reverse()
      .map((name) => { const st = fs.statSync(path.join(BACKUP_DIR, name));
        return { name, at: st.mtimeMs, size: st.size }; });
  } catch { return []; }
}
function backupConfig(force, when) {
  try {
    if (!force && extras.autoBackup === false) return null;
    if (!force && when === 'save' && extras.backupOnSave === false) return null;
    if (!force && when === 'open' && extras.backupOnOpen === false) return null;
    if (!fs.existsSync(CONFIG_PATH)) return null;
    const now = Date.now();
    if (!force && now - lastBackupAt < 60000) return null; // slider nao vira enxurrada
    const data = fs.readFileSync(CONFIG_PATH);
    const hash = crypto.createHash('sha256').update(data).digest('hex');
    const existing = listBackups();
    if (existing.length) {
      const latest = fs.readFileSync(path.join(BACKUP_DIR, existing[0].name));
      if (crypto.createHash('sha256').update(latest).digest('hex') === hash) { lastBackupAt = now; return null; }
    }
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const stamp = new Date(now).toISOString().replace(/[:.]/g, '-');
    const name = 'config-' + stamp + '.json';
    fs.writeFileSync(path.join(BACKUP_DIR, name), data);
    lastBackupAt = now;
    const keep = Math.min(50, Math.max(1, Number(extras.backupKeep) || 10));
    for (const old of listBackups().slice(keep)) {
      try { fs.unlinkSync(path.join(BACKUP_DIR, old.name)); } catch {}
    }
    return name;
  } catch { return null; }
}
function configObject() {
  // So para gravar no config.json DESTE PC: extras completos (com a senha do
  // OBS, que precisa sobreviver ao reiniciar) e engagement bruto. As
  // respostas da API continuam usando publicExtras()/engagementPayload(),
  // que nunca devolvem a senha para a tela/rede.
  const extrasLocal = Object.assign({}, extras); delete extrasLocal.obsPasswordSet;
  return { twitch: TWITCH, tiktok: TIKTOK, filters: filterOpts, readPlatforms, voice: voiceSettings,
    updateUrl, extras: extrasLocal, savedChannels, customVoices, voicePresets, profiles, engagement };
}
function saveConfig() {
  // Escrita atomica: se cair no meio, o config.json antigo continua inteiro.
  try {
    const tmp = CONFIG_PATH + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(configObject(), null, 2));
    fs.renameSync(tmp, CONFIG_PATH);
    backupConfig(false, 'save');
  } catch {}
}
function applyConfigObject(cfg) {
  if (!cfg || typeof cfg !== 'object') throw new Error('backup invalido');
  const tw = cleanHandle(cfg.twitch); const tt = cleanHandle(cfg.tiktok);
  if (validHandle(tw)) TWITCH = tw;
  if (validHandle(tt)) TIKTOK = tt;
  if (cfg.filters && typeof cfg.filters === 'object') applyFilters(cfg.filters);
  if (cfg.readPlatforms) applyReadPlatforms(cfg.readPlatforms);
  if (cfg.voice) { voiceSettings = {}; applyVoiceSettings(cfg.voice); }
  if (typeof cfg.updateUrl === 'string' && cfg.updateUrl) updateUrl = cfg.updateUrl.slice(0, 500);
  if (cfg.extras && typeof cfg.extras === 'object') applyExtras(cfg.extras);
  if (cfg.savedChannels) savedChannels = { twitch: cleanSavedList(cfg.savedChannels.twitch, extras.savedMax), tiktok: cleanSavedList(cfg.savedChannels.tiktok, extras.savedMax) };
  if (Array.isArray(cfg.customVoices)) customVoices = cleanCustomVoices(cfg.customVoices);
  if (Array.isArray(cfg.voicePresets)) voicePresets = cleanPresets(cfg.voicePresets);
  if (Array.isArray(cfg.profiles)) profiles = cleanProfiles(cfg.profiles);
  if (cfg.engagement) engagement = eng.cleanEngagement(cfg.engagement);
}
function applyExtras(src) {
  if (!src || typeof src !== 'object') return;
  for (const k of ['giftSound','followSound','hotkeys','smartQueue','autoStart','edgeVoices','prefetch',
      'announceStart','showStates','keepAwake','voicePerUser','resumeSummary','styleCmd','announceRaid',
      'raidSound','announceJoin','joinSound','welcomeSound','onlyAllowed','bigGiftThanks','autoBackup',
      'backupOnSave','backupOnOpen','savedAuto','savedShow','customVoicesOn','presetsOn','charShow',
      'highlightOn','highlightSound','highlightPriority','exportIncludeSaved','rehearsalOn','rehearsalCount',
      'countersShow','countersGiftQty','overlayOn','overlayAlert','overlayChat','overlayGoal','overlayLast',
      'overlayCounters','overlayPoll','overlayWheel','goalOn','queueListShow','pronDictOn','waitSpeakOn',
      'globalHotkeys','pointsOn','pointsCmd','pointsAnnounce','giveawayOn','giveawayExcludeMods','pollOn',
      'pollAnnounce','wheelOn','rulesOn','rulesSilentCmd','obsOn','feedShowPlatform','regularsShow',
      'phoneControl','phoneCanClear','phoneCanReadMode']) {
    if (typeof src[k] === 'boolean') extras[k] = src[k];
  }
  if ([10, 20, 50].includes(Number(src.feedLimit))) extras.feedLimit = Number(src.feedLimit);
  if (['vermelho','roxo','azul','verde','rosa'].includes(src.accent)) extras.accent = src.accent;
  if (['compacto','normal','amplo'].includes(src.density)) extras.density = src.density;
  if ([13, 15, 17, 19].includes(Number(src.feedFont))) extras.feedFont = Number(src.feedFont);
  const num = (v, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined; };
  let n;
  if ((n = num(src.soundVolume, 0, 1)) !== undefined) extras.soundVolume = n;
  if ((n = num(src.styleCmdCooldownSec, 0, 600)) !== undefined) extras.styleCmdCooldownSec = n;
  if ((n = num(src.joinMinIntervalSec, 0, 600)) !== undefined) extras.joinMinIntervalSec = n;
  if ((n = num(src.bigGiftThreshold, 1, 1000000)) !== undefined) extras.bigGiftThreshold = n;
  if ((n = num(src.backupKeep, 1, 50)) !== undefined) extras.backupKeep = Math.round(n);
  if ((n = num(src.savedMax, 1, 100)) !== undefined) extras.savedMax = Math.round(n);
  if ((n = num(src.profilesMax, 1, 100)) !== undefined) extras.profilesMax = Math.round(n);
  if ((n = num(src.fxIntensity, 0, 1.5)) !== undefined) extras.fxIntensity = n;
  if ((n = num(src.voicePerUserPitch, 0, 0.2)) !== undefined) extras.voicePerUserPitch = n;
  if ((n = num(src.resumePauseSec, 0, 3600)) !== undefined) extras.resumePauseSec = Math.round(n);
  if ((n = num(src.resumeMinMsgs, 1, 100)) !== undefined) extras.resumeMinMsgs = Math.round(n);
  if ((n = num(src.resumeKeep, 0, 50)) !== undefined) extras.resumeKeep = Math.round(n);
  if ((n = num(src.raidMinPeople, 0, 100000)) !== undefined) extras.raidMinPeople = Math.round(n);
  if ((n = num(src.welcomeRepeatMin, 0, 1440)) !== undefined) extras.welcomeRepeatMin = Math.round(n);
  if ((n = num(src.muteAutoMin, 0, 240)) !== undefined) extras.muteAutoMin = Math.round(n);
  for (const [k, min, max] of [['overlayAlertSec',1,60],['overlayChatMax',1,30],['overlayFont',14,72],
      ['goalTarget',1,1000000],['queueListMax',1,30],['micSensitivity',0.01,0.5],['duckVolume',0,1],
      ['resumeDelayMs',0,5000],['pointsPerMsg',0,1000],['pointsPerGift',0,100000],['pointsPerTime',0,1000],
      ['pointsIntervalMin',1,240],['giveawayWindowMin',1,240],['wheelDurationSec',2,30],
      ['obsPort',1,65535],['regularsMax',1,50],['reportMax',50,2000]]) {
    const v = num(src[k], min, max); if (v !== undefined) extras[k] = k === 'micSensitivity' || k === 'duckVolume' ? v : Math.round(v);
  }
  if (['baixo','topo','centro'].includes(src.overlayPos)) extras.overlayPos = src.overlayPos;
  if (['transparente','escuro'].includes(src.overlayBg)) extras.overlayBg = src.overlayBg;
  if (['count','diamonds'].includes(src.goalMode)) extras.goalMode = src.goalMode;
  if (['pausar','volume'].includes(src.duckMode)) extras.duckMode = src.duckMode;
  if (['recentes','manual'].includes(src.wheelSource)) extras.wheelSource = src.wheelSource;
  if (['todas','twitch','tiktok'].includes(src.feedFilter)) extras.feedFilter = src.feedFilter;
  if (typeof src.overlayColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.overlayColor)) extras.overlayColor = src.overlayColor;
  if (typeof src.goalLabel === 'string') extras.goalLabel = src.goalLabel.slice(0, 80);
  if (typeof src.pronDict === 'string') extras.pronDict = src.pronDict.slice(0, 8000);
  if (typeof src.wheelNames === 'string') extras.wheelNames = src.wheelNames.slice(0, 4000);
  if (typeof src.rulesText === 'string') extras.rulesText = src.rulesText.slice(0, 8000);
  if (typeof src.obsHost === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(src.obsHost.trim())) extras.obsHost = src.obsHost.trim();
  if (['', 'studio', 'externo', 'so-tts'].includes(src.obsMode)) extras.obsMode = src.obsMode;
  if (typeof src.wizardDone === 'boolean') extras.wizardDone = src.wizardDone;
  if (typeof src.audioOutputId === 'string') extras.audioOutputId = src.audioOutputId.slice(0, 300);
  if (typeof src.audioOutputLabel === 'string') extras.audioOutputLabel = src.audioOutputLabel.slice(0, 200);
  // Senha do OBS: so troca se vier preenchida; limpar e explicito. Nunca volta p/ tela.
  if (typeof src.obsPassword === 'string' && src.obsPassword) extras.obsPassword = src.obsPassword.slice(0, 200);
  if (src.obsPasswordClear === true) extras.obsPassword = '';
  syncGlobalHotkeys();
  // Limites novos valem na hora: corta listas que passaram do maximo.
  savedChannels = { twitch: cleanSavedList(savedChannels.twitch, extras.savedMax),
                    tiktok: cleanSavedList(savedChannels.tiktok, extras.savedMax) };
  profiles = cleanProfiles(profiles);
  if (typeof src.highlightWords === 'string') extras.highlightWords = src.highlightWords.slice(0, 300);
  if (typeof src.allowedUsers === 'string') extras.allowedUsers = src.allowedUsers.slice(0, 4000);
  if (typeof src.bigGiftPhrase === 'string') extras.bigGiftPhrase = src.bigGiftPhrase.slice(0, 200);
  if (Array.isArray(src.styleStyles)) extras.styleStyles = src.styleStyles.filter((x) => STYLE_IDS.includes(x)).slice(0, 10);
}
function applyVoiceSettings(v) {
  if (!v || typeof v !== 'object') return;
  const num = (x, min, max) => { const n = Number(x); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined; };
  const out = Object.assign({}, voiceSettings);
  for (const [k, min, max] of [['pitchTw',0.5,1.6],['pitchTt',0.5,2],['rateTw',0.7,1.5],['rateTt',0.7,1.5],['vol',0,1],['volTw',0,1],['volTt',0,1]]) {
    const n = num(v[k], min, max); if (n !== undefined) out[k] = n;
  }
  for (const k of ['voiceTw','voiceTt']) if (typeof v[k] === 'string') out[k] = v[k].slice(0, 200);
  for (const k of ['fxTw','fxTt']) if (FX_IDS.includes(v[k])) out[k] = v[k];
  for (const k of ['charTw','charTt']) if (typeof v[k] === 'string') out[k] = v[k].slice(0, 40);
  for (const k of ['prefix','user','beep','prefixTw','userTw','beepTw','prefixTt','userTt','beepTt','voicePairV2','voicePairV3']) if (typeof v[k] === 'boolean') out[k] = v[k];
  voiceSettings = out;
}
function applyReadPlatforms(r) {
  if (!r || typeof r !== 'object') return;
  const tw = r.twitch !== false;
  const tt = r.tiktok !== false;
  // Nunca as duas desligadas: nesse caso volta para as duas.
  readPlatforms = (!tw && !tt) ? { twitch: true, tiktok: true } : { twitch: tw, tiktok: tt };
  broadcast(statusPayload());
}
function applyFilters(f) {
  const num = (v, min, max, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fb; };
  const one = (src, cur) => ({
    mode: src.mode === 'command' ? 'command' : 'all',
    ignoreCommands: src.ignoreCommands !== false,
    ignoreBots: src.ignoreBots !== false,
    announceGifts: src.announceGifts !== false,
    announceFollows: src.announceFollows !== false,
    modSubOnly: src.modSubOnly === true,
    blockedWords: Array.isArray(src.blockedWords) ? src.blockedWords.map((w) => String(w).trim()).filter(Boolean).slice(0, 200) : cur.blockedWords,
    maxChars: num(src.maxChars, 40, 500, cur.maxChars),
    minChars: num(src.minChars, 1, 50, cur.minChars == null ? 2 : cur.minChars),
    duplicateWindowMs: num(src.duplicateWindowMs, 0, 600000, cur.duplicateWindowMs == null ? 60000 : cur.duplicateWindowMs),
    perUserCooldownMs: num(src.perUserCooldownMs, 0, 60000, cur.perUserCooldownMs),
  });
  const legacy = one(f, filterOpts);
  const platforms = {};
  for (const plat of ['twitch','tiktok']) {
    const src = (f.platforms && f.platforms[plat]) || null;
    platforms[plat] = src ? one(src, filterOpts.platforms[plat]) : Object.assign({}, filterOpts.platforms[plat]);
  }
  filterOpts = Object.assign({}, legacy, { maxQueue: num(f.maxQueue, 1, 100, filterOpts.maxQueue), platforms });
  gate = new SpamGate(filterOpts);
}
function cleanHandle(v) {
  let s = String(v || '').trim();
  const link = s.match(/(?:twitch\.tv|tiktok\.com)\/@?([A-Za-z0-9_.-]+)/i);
  if (link) s = link[1];
  return s.replace(/^[@#]/, '').replace(/\s+/g, '');
}
function validHandle(v) { return /^[A-Za-z0-9_.-]{1,64}$/.test(v); }

const indexHtml = () => fs.readFileSync(path.join(__dirname, 'index.html'));
const STATIC = {
  '/golem-foto.jpg': ['golem-foto.jpg', 'image/jpeg'],
  '/golem.ico': ['golem.ico', 'image/x-icon'],
  '/favicon.ico': ['golem.ico', 'image/x-icon'],
  '/golem-192.png': ['golem-192.png', 'image/png'],
  '/golem-512.png': ['golem-512.png', 'image/png'],
  '/golem-icone.png': ['golem-icone.png', 'image/png'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json; charset=utf-8'],
};

let ttsInFlight = 0;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  // O app abre na rede local para o celular OUVIR; mudar canal/ajustes e
  // atualizar so deste PC (loopback), nao de qualquer aparelho do Wi-Fi.
  const remote = String(req.socket.remoteAddress || '');
  const isLoopback = remote === '::1' || remote.startsWith('127.') || remote.startsWith('::ffff:127.');
  const sensitive = ['/api/config', '/api/settings', '/api/update/apply', '/api/demo', '/api/voices/add', '/api/rehearsal', '/api/backups', '/api/backups/now', '/api/backups/restore', '/api/hotkey', '/api/obs/test'].includes(url.pathname)
    || url.pathname.startsWith('/api/engagement/');
  if (!isLoopback && sensitive) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Só dá para mudar ajustes no PC onde o Golem TTS está instalado.' }));
    return;
  }
  // Site qualquer aberto no navegador nao pode mandar POST para o motor
  // local (ex.: text/plain sem preflight). Vale a propria tela (mesma
  // origem, inclusive pelo IP da rede no celular), a casca do Unificado
  // (origem loopback em outra porta) e cliente sem Origin (atalhos locais).
  const origin = String(req.headers.origin || '');
  let originLocal = !origin;
  if (origin) {
    try {
      const o = new URL(origin);
      originLocal = o.host === req.headers.host
        || ['localhost', '127.0.0.1', '::1', '[::1]'].includes(o.hostname);
    } catch { originLocal = false; }
  }
  if (req.method === 'POST' && url.pathname.startsWith('/api/') && !originLocal) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Origem não permitida.' }));
    return;
  }

  if (url.pathname === '/overlay' || url.pathname.startsWith('/overlay/')) {
    try {
      const html = fs.readFileSync(path.join(__dirname, 'overlay.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
    } catch { res.writeHead(404); res.end('overlay nao encontrado'); }
    return;
  }
  if (url.pathname === '/api/overlay-state') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, version: APP_VERSION, channels: channels(), status, live: livePayload(),
      extras: publicExtras(), engagement: engagementPayload() }));
    return;
  }
  if (url.pathname === '/api/hotkey' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1024) req.destroy(); });
    req.on('end', () => {
      let data = {}; try { data = JSON.parse(body || '{}'); } catch {}
      const action = ['toggle','skip','mute','repeat'].includes(data.action) ? data.action : '';
      if (action) broadcast({ type: 'hotkey', action, at: Date.now() });
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: !!action }));
    });
    return;
  }
  if (url.pathname === '/api/control' && req.method === 'POST') {
    // Celular na rede local: so se o dono ligar, e so acoes simples.
    // Ajustes, canais, atualizacao e backup continuam so no PC.
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1024) req.destroy(); });
    req.on('end', () => {
      let data = {}; try { data = JSON.parse(body || '{}'); } catch {}
      const action = String(data.action || '');
      const allowed = isLoopback || (extras.phoneControl === true && (
        ['toggle','skip','mute','repeat'].includes(action)
        || (action === 'clear' && extras.phoneCanClear === true)
        || (action.startsWith('read:') && extras.phoneCanReadMode === true)));
      if (!allowed) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Controle pelo celular desligado nos ajustes do PC.' }));
        return;
      }
      broadcast({ type: 'control', action, at: Date.now() });
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
    });
    return;
  }
  // Links prontos para colar como fonte de navegador em qualquer OBS
  // (externo ou Studio). Sempre 127.0.0.1: e o OBS deste mesmo PC.
  if (url.pathname === '/api/overlay-links') {
    const porta = server.address() ? server.address().port : PORT;
    const base = 'http://127.0.0.1:' + porta;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, base, links: {
      tudo: base + '/overlay', alerta: base + '/overlay/alerta',
      chat: base + '/overlay/chat', meta: base + '/overlay/meta',
      enquete: base + '/overlay/enquete' } }));
    return;
  }
  if (url.pathname === '/api/obs/test' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', async () => {
      let data = {}; try { data = JSON.parse(body || '{}'); } catch {}
      const opts = { host: extras.obsHost, port: extras.obsPort, password: extras.obsPassword };
      try {
        if (data.scene) await setObsScene(Object.assign(opts, { scene: String(data.scene).slice(0, 80) }));
        else if (data.source) await setObsSource(Object.assign(opts, { source: String(data.source).slice(0, 80), enabled: data.enabled !== false }));
        else await pingObs(opts);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, message: 'OBS respondeu.' }));
      } catch (e) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }
  if (url.pathname.startsWith('/api/engagement/') && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 16384) req.destroy(); });
    req.on('end', () => {
      let data = {}; try { data = JSON.parse(body || '{}'); } catch {}
      const json = (obj) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
      const action = url.pathname.slice('/api/engagement/'.length);
      if (action === 'goal-reset') {
        engagement.goalProgress = 0; saveEngagementSoon(); broadcastEngagement();
        return json({ ok: true, engagement: engagementPayload() });
      }
      if (action === 'points-reset') {
        for (const p of Object.values(engagement.people)) p.points = 0;
        saveEngagementSoon(); broadcastEngagement();
        return json({ ok: true, engagement: engagementPayload() });
      }
      if (action === 'giveaway') {
        if (extras.giveawayOn === false) return json({ ok: false, error: 'Sorteio desligado nos ajustes.' });
        const cutoff = Date.now() - Math.max(1, Number(extras.giveawayWindowMin) || 15) * 60000;
        let pool = [...recentChatters.values()].filter((c) => c.at >= cutoff);
        if (extras.giveawayExcludeMods) pool = pool.filter((c) => !(c.roles || []).includes('mod') && !(c.roles || []).includes('broadcaster'));
        if (!pool.length) return json({ ok: false, error: 'Ninguém comentou no tempo do sorteio ainda.' });
        const winner = pool[Math.floor(Math.random() * pool.length)];
        engagement.winners.push({ user: winner.user, platform: winner.platform, at: Date.now() });
        engagement.winners = engagement.winners.slice(-50);
        saveEngagementSoon();
        broadcastEngagement({ giveawayWinner: winner });
        announceSystem(winner.platform, 'Sorteio! Quem ganhou foi ' + winner.user + '. Parabens!', 'system');
        return json({ ok: true, winner, pool: pool.length, engagement: engagementPayload() });
      }
      if (action === 'poll-start') {
        if (extras.pollOn === false) return json({ ok: false, error: 'Enquete desligada nos ajustes.' });
        const mins = Math.min(240, Math.max(0, Number(data.durationMin) || 0));
        poll = eng.cleanPoll({ question: data.question, options: data.options, endsAt: mins ? Date.now() + mins * 60000 : 0 });
        if (!poll) return json({ ok: false, error: 'Enquete precisa de pergunta e pelo menos 2 opções.' });
        clearTimeout(pollTimer);
        if (mins) pollTimer = setTimeout(() => endPoll(true), mins * 60000);
        broadcastEngagement();
        if (extras.pollAnnounce !== false) {
          announceSystem('twitch', 'Enquete aberta: ' + poll.question + ' Vote com !voto e o numero da opcao.', 'system');
        }
        return json({ ok: true, engagement: engagementPayload() });
      }
      if (action === 'poll-end') {
        const results = endPoll(true);
        return json({ ok: !!results, results, engagement: engagementPayload() });
      }
      if (action === 'wheel-result') {
        const winner = String(data.winner || '').trim().slice(0, 60);
        if (!winner) return json({ ok: false, error: 'sem vencedor' });
        broadcastEngagement({ wheelWinner: winner });
        announceSystem('twitch', 'A roda parou em ' + winner + '!', 'system');
        return json({ ok: true });
      }
      if (action === 'report') {
        return json({ ok: true, engagement: engagementPayload(),
          people: eng.topPeople(engagement, 'messages', 50) });
      }
      return json({ ok: false, error: 'Ação desconhecida.' });
    });
    return;
  }
  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(statusPayload())}\n\n`);
    res.write(`data: ${JSON.stringify({ type: 'engagement', engagement: engagementPayload() })}\n\n`);
    clients.add(res);
    const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 25000);
    req.on('close', () => { clearInterval(ping); clients.delete(res); });
    return;
  }
  if (url.pathname === '/api/status') {
    // CORS só para origem local: a casca do Unificado (outra porta neste PC)
    // confere se o motor está no ar; site da internet nao le as configuracoes.
    const statusHeaders = { 'Content-Type': 'application/json; charset=utf-8' };
    if (origin && originLocal) statusHeaders['Access-Control-Allow-Origin'] = origin;
    res.writeHead(200, statusHeaders);
    res.end(JSON.stringify({ ok: true, version: APP_VERSION, twitchChannel: TWITCH, tiktokUsername: TIKTOK, status, live: livePayload(), settings: filterOpts, readPlatforms, voice: voiceSettings, updateUrl, extras: publicExtras(), engagement: engagementPayload(), lan: lanAddresses(), savedChannels, customVoices, voicePresets, profiles, backups: listBackups(), clients: clients.size }));
    return;
  }
  if (url.pathname === '/api/config' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      let data = {};
      try { data = JSON.parse(body || '{}'); } catch {}
      const tw = cleanHandle(data.twitch);
      const tt = cleanHandle(data.tiktok);
      if (!validHandle(tw) || !validHandle(tt)) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Confira os nomes: canal da Twitch e @ do TikTok, sem espaços (só letras, números, ponto, hífen e underline). Pode colar o link do canal que eu pego o nome.' }));
        return;
      }
      TWITCH = tw; TIKTOK = tt;
      if (extras.savedAuto !== false) { rememberChannel('twitch', tw); rememberChannel('tiktok', tt); }
      if (data.filters && typeof data.filters === 'object') applyFilters(data.filters);
      if (data.readPlatforms) applyReadPlatforms(data.readPlatforms);
      saveConfig();
      connectBoth(); // reconecta as duas juntas com os valores dos campos
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, twitchChannel: TWITCH, tiktokUsername: TIKTOK, status, live: livePayload(), readPlatforms, savedChannels }));
    });
    return;
  }
  const avatarMatch = url.pathname.match(/^\/api\/avatar\/twitch\/([A-Za-z0-9_.-]{1,64})$/);
  if (avatarMatch) {
    const canal = avatarMatch[1].toLowerCase();
    const cache = avatarCache.get(canal);
    if (cache && Date.now() - cache.at < 6 * 60 * 60 * 1000) {
      res.writeHead(302, { Location: cache.url, 'Cache-Control': 'public, max-age=21600' }); res.end(); return;
    }
    fetch('https://decapi.me/twitch/avatar/' + encodeURIComponent(canal), { signal: AbortSignal.timeout(6000) })
      .then((r) => r.text())
      .then((txt) => {
        const img = String(txt || '').trim();
        if (/^https:\/\/static-cdn\.jtvnw\.net\//.test(img)) {
          avatarCache.set(canal, { url: img, at: Date.now() });
          res.writeHead(302, { Location: img, 'Cache-Control': 'public, max-age=21600' }); res.end();
        } else { res.writeHead(404); res.end(); }
      })
      .catch(() => { res.writeHead(404); res.end(); });
    return;
  }
  if (url.pathname === '/api/settings' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 262144) req.destroy(); });
    req.on('end', () => {
      let data = {};
      try { data = JSON.parse(body || '{}'); } catch {}
      if (data.filters && typeof data.filters === 'object') applyFilters(data.filters);
      // Formato antigo (filtros na raiz) so quando o corpo realmente traz
      // campos de filtro; salvar so presets/perfis/canais/updateUrl nao
      // pode resetar modo/toggles dos filtros.
      else if (['mode','maxQueue','maxChars','minChars','blockedWords','ignoreCommands','ignoreBots','perUserCooldownMs'].some((k) => k in data)) applyFilters(data);
      if (data.readPlatforms) applyReadPlatforms(data.readPlatforms);
      if (data.voice) applyVoiceSettings(data.voice);
      if (typeof data.updateUrl === 'string') updateUrl = data.updateUrl.trim().slice(0, 500) || DEFAULT_UPDATE_URL;
      if (data.extras && typeof data.extras === 'object') applyExtras(data.extras);
      if (data.savedChannels && typeof data.savedChannels === 'object') {
        savedChannels = { twitch: cleanSavedList(data.savedChannels.twitch, extras.savedMax), tiktok: cleanSavedList(data.savedChannels.tiktok, extras.savedMax) };
      }
      if (Array.isArray(data.customVoices)) customVoices = cleanCustomVoices(data.customVoices);
      if (Array.isArray(data.voicePresets)) voicePresets = cleanPresets(data.voicePresets);
      if (Array.isArray(data.profiles)) profiles = cleanProfiles(data.profiles);
      saveConfig();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, settings: filterOpts, readPlatforms, voice: voiceSettings, updateUrl, extras: publicExtras(), engagement: engagementPayload(), lan: lanAddresses(), savedChannels, customVoices, voicePresets, profiles }));
    });
    return;
  }
  if (url.pathname === '/api/update/check' && req.method === 'GET') {
    checkUpdate(APP_VERSION, updateUrl)
      .then((r) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(r)); })
      .catch((e) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ ok: false, configured: !!updateUrl, current: APP_VERSION, error: 'Não consegui verificar agora: ' + e.message })); });
    return;
  }
  if (url.pathname === '/api/update/apply' && req.method === 'POST') {
    (async () => {
      try {
        const info = await checkUpdate(APP_VERSION, updateUrl);
        if (!info.ok) throw new Error(info.error || 'verificação falhou');
        if (!info.available) {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, updated: false, current: APP_VERSION, message: 'Você já está na versão mais nova (' + APP_VERSION + ').' }));
          return;
        }
        const result = await applyUpdate({ baseDir: __dirname, manifest: info });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, updated: true, from: APP_VERSION, to: result.version, message: 'Atualizado para ' + result.version + '. Reiniciando o motor…' }));
        // Reinicia o motor já com os arquivos novos; config.json foi preservado.
        setTimeout(() => {
          try {
            const child = spawn(process.execPath, [path.join(__dirname, 'server.js'), ...process.argv.slice(2)], {
              cwd: __dirname, detached: true, stdio: 'ignore',
              env: Object.assign({}, process.env, { GOLEM_TTS_RESTARTED: '1' }),
            });
            child.unref();
          } catch {}
          try { server.close(); } catch {}
          process.exit(0);
        }, 600);
      } catch (e) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, updated: false, error: e.message }));
      }
    })();
    return;
  }
  if (url.pathname === '/api/voices' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, voices: edgeTts.VOICES, customVoices }));
    return;
  }
  if (url.pathname === '/api/voices/add' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', async () => {
      let data = {};
      try { data = JSON.parse(body || '{}'); } catch {}
      const id = String(data.id || '').trim();
      const name = String(data.name || '').trim().slice(0, 60) || id;
      const fail = (msg) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ ok: false, error: msg })); };
      if (!VOICE_CODE_RE.test(id)) return fail('Código inválido. Exemplo: pt-BR-FranciscaNeural');
      if (edgeTts.VOICES.some((v) => v.id === id)) return fail('Essa voz ja esta na lista.');
      if (customVoices.some((v) => v.id === id)) return fail('Essa voz ja foi adicionada.');
      try {
        const audio = await edgeTts.synthesize({ text: 'Teste de voz do Golem TTS.', voice: id, pitch: 1, rate: 1, allowCustom: true });
        if (!audio || audio.length < 1000) return fail('O servico nao devolveu audio para esse codigo.');
      } catch (e) { return fail('Nao funcionou: ' + e.message); }
      customVoices = cleanCustomVoices(customVoices.concat([{ id, name, gender: data.gender === 'fem' ? 'fem' : 'masc' }]));
      saveConfig();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, customVoices }));
    });
    return;
  }
  if (url.pathname === '/api/tts' && req.method === 'POST') {
    // Gera o audio da voz natural no motor (a janela nativa nao enxerga a
    // biblioteca do Edge). Falhou: 502 e a tela cai para a voz local.
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 8192) req.destroy(); });
    req.on('end', async () => {
      let data = {};
      try { data = JSON.parse(body || '{}'); } catch {}
      if (ttsInFlight >= 8) {
        res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Muitas vozes gerando ao mesmo tempo; tente de novo.' }));
        return;
      }
      ttsInFlight += 1;
      try {
        const audio = await edgeTts.synthesize({ text: data.text, voice: data.voice, pitch: data.pitch, rate: data.rate, allowCustom: customVoices.some((v) => v.id === data.voice) });
        res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': audio.length, 'Cache-Control': 'no-store' });
        res.end(audio);
      } catch (e) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Voz natural indisponivel agora: ' + e.message }));
      } finally { ttsInFlight -= 1; }
    });
    return;
  }
  if (url.pathname === '/api/rehearsal' && req.method === 'POST') {
    // Modo ensaio: mensagem falsa pelo MESMO caminho (filtros, fila, destaque).
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 8192) req.destroy(); });
    req.on('end', () => {
      let data = {};
      try { data = JSON.parse(body || '{}'); } catch {}
      if (extras.rehearsalOn === false) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Modo ensaio desligado nos ajustes.' })); return;
      }
      const platform = data.platform === 'tiktok' ? 'tiktok' : 'twitch';
      const kind = ['chat','gift','follow','raid','join'].includes(data.kind) ? data.kind : 'chat';
      const user = String(data.user || 'Ensaio').trim().slice(0, 60) || 'Ensaio';
      const defaults = { chat: 'mensagem de ensaio', gift: 'mandou presente Rosa', follow: 'começou a seguir',
        raid: 'chegou de raid com ' + (Math.max(0, Number(data.raidCount) || 42)) + ' pessoas', join: 'entrou na live' };
      const text = String(data.text || '').trim().slice(0, 500) || defaults[kind];
      handleChat({ platform, user, text, kind: kind === 'chat' ? undefined : kind,
        roles: Array.isArray(data.roles) ? data.roles.filter((r) => ['mod','sub','vip','broadcaster'].includes(r)) : [],
        giftValue: Math.max(0, Number(data.giftValue) || 0),
        raidCount: Math.max(0, Number(data.raidCount) || (kind === 'raid' ? 42 : 0)), rehearsal: true });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }
  if (url.pathname === '/api/backups' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, backups: listBackups() }));
    return;
  }
  if (url.pathname === '/api/backups/now' && req.method === 'POST') {
    saveConfig();
    const name = backupConfig(true);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, created: name, backups: listBackups() }));
    return;
  }
  if (url.pathname === '/api/backups/restore' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      let data = {};
      try { data = JSON.parse(body || '{}'); } catch {}
      const name = String(data.name || '');
      const fail = (msg) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: msg })); };
      if (!/^config-\d{4}-\d{2}-\d{2}T[\d-]+Z\.json$/.test(name)) return fail('Backup inválido.');
      let cfg;
      try { cfg = JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, name), 'utf8')); }
      catch { return fail('Nao consegui ler esse backup.'); }
      backupConfig(true); // guarda o atual antes de restaurar
      try { applyConfigObject(cfg); } catch (e) { return fail(e.message); }
      saveConfig(); connectBoth();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, version: APP_VERSION, twitchChannel: TWITCH, tiktokUsername: TIKTOK,
        status, live: livePayload(), settings: filterOpts, readPlatforms, voice: voiceSettings,
        updateUrl, extras: publicExtras(), engagement: engagementPayload(), lan: lanAddresses(), savedChannels, customVoices, voicePresets, profiles, backups: listBackups() }));
    });
    return;
  }
  if (url.pathname === '/api/demo' && req.method === 'POST') {
    // Local test only: fires one fake message per platform through the real filter/gate.
    handleChat({ platform: 'twitch', user: 'TesteTwitch' + Math.floor(Math.random() * 999), text: 'oi Golem, mensagem de teste da Twitch', rehearsal: true });
    setTimeout(() => handleChat({ platform: 'tiktok', user: 'TesteTikTok' + Math.floor(Math.random() * 999), text: 'oi Golem, mensagem de teste do TikTok', rehearsal: true }), 900);
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
    return;
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(indexHtml());
    return;
  }
  if (STATIC[url.pathname]) {
    const [file, type] = STATIC[url.pathname];
    try {
      const data = fs.readFileSync(path.join(__dirname, file));
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' });
      res.end(data);
    } catch { res.writeHead(404); res.end(); }
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('não encontrado');
});

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list || []) if (n.family === 'IPv4' && !n.internal) out.push(n.address);
  }
  return out;
}

if (require.main === module) {
  let listenTries = 0;
  server.on('error', (e) => {
    // Na reinicialização pós-atualização a porta pode demorar a liberar.
    if (e.code === 'EADDRINUSE' && listenTries < 30) {
      listenTries += 1;
      setTimeout(() => server.listen(PORT, HOST), 500);
    } else { console.error(e); process.exit(1); }
  });
  server.listen(PORT, HOST, () => {
    console.log('🔊 Golem TTS Live');
    console.log(`   Neste aparelho:  http://localhost:${PORT}`);
    if (HOST === '0.0.0.0' || HOST === '::') for (const ip of lanAddresses()) console.log(`   No celular (mesma Wi-Fi): http://${ip}:${PORT}`);
    console.log(`   Twitch: ${TWITCH} | TikTok: @${TIKTOK}`);
    console.log('   Fone no ouvido pra não ecoar no microfone. Ctrl+C encerra.');
    backupConfig(false, 'open'); // backup ao abrir (se mudou desde o ultimo)
    startPointsTimer(); syncGlobalHotkeys();
    connectBoth();
  });
}

module.exports = { server, handleChat, status, connectBoth, APP_VERSION, listBackups, backupConfig, engagementPayload, publicExtras, getEngagement: () => engagement, getPoll: () => poll };
