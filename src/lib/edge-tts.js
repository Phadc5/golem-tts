'use strict';
// Vozes naturais (neurais) pt-BR geradas no MOTOR, pelo servico gratuito de
// leitura do Edge. Motivo: dentro da janela nativa (WebView2) a biblioteca de
// vozes naturais do Edge nao aparece (so Daniel/Maria do Windows); gerando o
// audio aqui, a lista completa volta em qualquer janela. Sem chave, sem custo.
// Cliente WebSocket minimo proprio (sem dependencia nova: a atualizacao pelo
// botao nao roda npm install). Se falhar (sem internet/servico fora), quem
// chama cai para a voz local do sistema.
const crypto = require('crypto');
const net = require('net');
const tls = require('tls');

const TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const HOST = 'speech.platform.bing.com';

// Biblioteca de vozes naturais em portugues. As pt-BR sao as vozes neurais do
// Edge/Azure; pt-PT entra como extra. Genero para os presets e o padrao
// "uma de cada lado" (Twitch masculina grave, TikTok feminina aguda).
const VOICES = [
  { id: 'pt-BR-AntonioNeural', name: 'Antonio', gender: 'masc', lang: 'pt-BR' },
  { id: 'pt-PT-DuarteNeural', name: 'Duarte (Portugal)', gender: 'masc', lang: 'pt-PT' },
  { id: 'en-US-AndrewMultilingualNeural', name: 'Andrew (multilingue)', gender: 'masc', lang: 'pt-BR' },
  { id: 'en-US-BrianMultilingualNeural', name: 'Brian (multilingue)', gender: 'masc', lang: 'pt-BR' },
  { id: 'en-AU-WilliamMultilingualNeural', name: 'William (multilingue)', gender: 'masc', lang: 'pt-BR' },
  { id: 'ko-KR-HyunsuMultilingualNeural', name: 'Hyunsu (multilingue)', gender: 'masc', lang: 'pt-BR' },
  { id: 'pt-BR-FranciscaNeural', name: 'Francisca', gender: 'fem', lang: 'pt-BR' },
  { id: 'pt-BR-ThalitaNeural', name: 'Thalita', gender: 'fem', lang: 'pt-BR' },
  { id: 'en-US-AvaMultilingualNeural', name: 'Ava (multilingue)', gender: 'fem', lang: 'pt-BR' },
  { id: 'en-US-EmmaMultilingualNeural', name: 'Emma (multilingue)', gender: 'fem', lang: 'pt-BR' },
];
const VOICE_IDS = new Set(VOICES.map((v) => v.id));

// --- Sec-MS-GEC v2 (mesmo calculo das bibliotecas livres edge-tts/msedge-tts)
const EDGE_COPYRIGHT = 'Copyright (C) Microsoft Corporation. All rights reserved.';
const SWAP_FIRST = { w: 0xEF0569FB, s: 0x76F50F34, p: 0xC3EFEA97 };
const SWAP_SECOND = { w: 0xC31713DB, s: 0x1881CE3C, p: 0x35BD1EC9 };
const MIX_FIRST = [0xCF98B111, 0x87085B9F, 0x12CEB96D, 0x257E1D83];
const MIX_SECOND = [0xA27416F5, 0xD38396FF, 0x7C932B89, 0xBFA49F69];
const swapHalves = (v) => ((v << 16) | (v >>> 16)) >>> 0;
function swapTerm(word, key, m) {
  const sum = Math.imul(word, key) + Math.imul(swapHalves(word), m.w);
  const product = Math.imul(swapHalves(sum), m.s) >>> 0;
  return (Math.imul(swapHalves(product), m.p) + product) >>> 0;
}
function swapAndMultiply(value, multipliers) {
  for (const m of multipliers) value = Math.imul(swapHalves(value), m) >>> 0;
  return value;
}
function secMsGec() {
  let ticks = Math.floor(Date.now() / 1000) + 11644473600;
  ticks -= ticks % 300;
  const ticksAndToken = (BigInt(ticks) * 10000000n).toString() + TOKEN;
  const message = Buffer.from(EDGE_COPYRIGHT + ticksAndToken, 'utf8');
  const digest = crypto.createHash('sha256').update(message).digest();
  const firstKey = (digest.readUInt32LE(0) | 1) >>> 0;
  const secondKey = (digest.readUInt32LE(4) | 1) >>> 0;
  const padded = Buffer.alloc(Math.ceil(message.length / 8) * 8);
  message.copy(padded);
  let swapSum = 0, lastSwap = 0, mix = 0, mixSum = 0;
  for (let off = 0; off < padded.length; off += 8) {
    const firstWord = padded.readUInt32LE(off);
    const secondWord = padded.readUInt32LE(off + 4);
    const firstSwap = swapTerm(firstWord, firstKey, SWAP_FIRST);
    lastSwap = swapTerm(secondWord, secondKey, SWAP_SECOND);
    swapSum = (swapSum + firstSwap + lastSwap) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + firstWord, firstKey), MIX_FIRST);
    mixSum = (mixSum + mix) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + secondWord, secondKey), MIX_SECOND);
    mixSum = (mixSum + mix) >>> 0;
  }
  const checksum = Buffer.alloc(8);
  checksum.writeUInt32LE((lastSwap ^ mix) >>> 0, 0);
  checksum.writeUInt32LE((swapSum ^ mixSum) >>> 0, 4);
  return checksum.toString('hex').toUpperCase() + '-' + digest.toString('hex').toUpperCase();
}

// --- Conexao TLS direta ou via proxy HTTP (CONNECT), se houver no ambiente.
function connectTls(timeoutMs) {
  return new Promise((resolve, reject) => {
    const proxy = process.env.https_proxy || process.env.HTTPS_PROXY || process.env.all_proxy || '';
    const fail = (e) => reject(e);
    if (!proxy) {
      const sock = tls.connect({ host: HOST, port: 443, servername: HOST, timeout: timeoutMs }, () => resolve(sock));
      sock.once('error', fail);
      sock.once('timeout', () => { sock.destroy(); reject(new Error('tempo esgotado conectando')); });
      return;
    }
    let u;
    try { u = new URL(proxy); } catch { reject(new Error('proxy invalido')); return; }
    const raw = net.connect({ host: u.hostname, port: Number(u.port) || 3128, timeout: timeoutMs });
    raw.once('error', fail);
    raw.once('timeout', () => { raw.destroy(); reject(new Error('tempo esgotado no proxy')); });
    raw.once('connect', () => {
      const auth = u.username ? 'Proxy-Authorization: Basic ' + Buffer.from(decodeURIComponent(u.username) + ':' + decodeURIComponent(u.password)).toString('base64') + '\r\n' : '';
      raw.write(`CONNECT ${HOST}:443 HTTP/1.1\r\nHost: ${HOST}:443\r\n${auth}Proxy-Connection: Keep-Alive\r\n\r\n`);
      let buf = Buffer.alloc(0);
      const onData = (d) => {
        buf = Buffer.concat([buf, d]);
        const end = buf.indexOf('\r\n\r\n');
        if (end < 0) return;
        raw.removeListener('data', onData);
        if (!/^HTTP\/1\.[01] 200/.test(buf.toString('latin1'))) { raw.destroy(); reject(new Error('proxy recusou a conexao')); return; }
        const rest = buf.subarray(end + 4);
        const sock = tls.connect({ socket: raw, servername: HOST }, () => resolve(sock));
        sock.once('error', fail);
        if (rest.length) sock.unshift(rest);
      };
      raw.on('data', onData);
    });
  });
}

// --- WebSocket minimo: handshake, frames de texto mascarados, leitura de
// frames (texto/binario/ping/close), com fragmentacao.
function wsConnect(sock, path) {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    sock.write(
      `GET ${path} HTTP/1.1\r\nHost: ${HOST}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n`
      + `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n`
      + 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0\r\n'
      + 'Origin: chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold\r\n\r\n');
    let buf = Buffer.alloc(0);
    const onData = (d) => {
      buf = Buffer.concat([buf, d]);
      const end = buf.indexOf('\r\n\r\n');
      if (end < 0) return;
      sock.removeListener('data', onData);
      const head = buf.toString('latin1', 0, end);
      if (!/^HTTP\/1\.[01] 101/.test(head)) { reject(new Error('servico de voz recusou (' + head.split('\r\n')[0] + ')')); return; }
      resolve(buf.subarray(end + 4));
    };
    sock.on('data', onData);
    sock.once('error', reject);
    setTimeout(() => reject(new Error('tempo esgotado no servico de voz')), 10000).unref?.();
  });
}
function sendFrame(sock, opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, 'utf8');
  const mask = crypto.randomBytes(4);
  let head;
  if (data.length < 126) { head = Buffer.alloc(2); head[1] = 0x80 | data.length; }
  else if (data.length < 65536) { head = Buffer.alloc(4); head[1] = 0x80 | 126; head.writeUInt16BE(data.length, 2); }
  else { head = Buffer.alloc(10); head[1] = 0x80 | 127; head.writeBigUInt64BE(BigInt(data.length), 2); }
  head[0] = 0x80 | opcode;
  const masked = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) masked[i] = data[i] ^ mask[i % 4];
  sock.write(Buffer.concat([head, mask, masked]));
}
function frameReader(sock, initial, onMessage, onClose) {
  let buf = initial && initial.length ? Buffer.from(initial) : Buffer.alloc(0);
  let fragOpcode = 0;
  let fragParts = [];
  const pump = () => {
    for (;;) {
      if (buf.length < 2) return;
      const fin = (buf[0] & 0x80) !== 0;
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let off = 2;
      if (len === 126) { if (buf.length < off + 2) return; len = buf.readUInt16BE(off); off += 2; }
      else if (len === 127) { if (buf.length < off + 8) return; len = Number(buf.readBigUInt64BE(off)); off += 8; }
      let mask = null;
      if (masked) { if (buf.length < off + 4) return; mask = buf.subarray(off, off + 4); off += 4; }
      if (len > 5 * 1024 * 1024) { onClose(); return; }
      if (buf.length < off + len) return;
      let payload = Buffer.from(buf.subarray(off, off + len));
      buf = buf.subarray(off + len);
      if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
      if (opcode === 9) { try { sendFrame(sock, 10, payload); } catch {} continue; }
      if (opcode === 8) { onClose(); return; }
      if (opcode === 0) { fragParts.push(payload); if (fin) { onMessage(fragOpcode, Buffer.concat(fragParts)); fragParts = []; } continue; }
      if (!fin) { fragOpcode = opcode; fragParts = [payload]; continue; }
      onMessage(opcode, payload);
    }
  };
  sock.on('data', (d) => { buf = Buffer.concat([buf, d]); pump(); });
  if (buf.length) pump();
}

const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

// Tom/velocidade da tela (multiplicadores) viram prosodia SSML:
// pitch 0.5..2 -> -50%..+100% (limitado a -50..+50, faixa aceita), rate 0.7..1.5 -> -30%..+50%.
function prosody(pitch, rate) {
  const p = Math.max(-50, Math.min(50, Math.round(((Number(pitch) || 1) - 1) * 100)));
  const r = Math.max(-50, Math.min(100, Math.round(((Number(rate) || 1) - 1) * 100)));
  const fmt = (n) => (n >= 0 ? '+' : '') + n + '%';
  return { pitch: fmt(p), rate: fmt(r) };
}

const cache = new Map(); // chave -> {at, buf}; cache curto p/ previa e repeticoes
const CACHE_MAX = 40;
const CACHE_MS = 5 * 60 * 1000;

async function synthesizeOnce({ text, voice, pitch = 1, rate = 1, timeoutMs = 15000, allowCustom = false }) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 600);
  if (!clean) throw new Error('texto vazio');
  if (!allowCustom && process.env.GOLEM_TTS_ANY_VOICE!=='1' && !VOICE_IDS.has(voice)) throw new Error('voz desconhecida');
  if (allowCustom && !/^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/.test(String(voice||''))) throw new Error('codigo de voz invalido');
  const pro = prosody(pitch, rate);
  const key = [voice, pro.pitch, pro.rate, clean].join('|');
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.buf;

  const path = '/consumer/speech/synthesize/readaloud/edge/v1'
    + '?TrustedClientToken=' + TOKEN
    + '&Sec-MS-GEC=' + secMsGec()
    + '&Sec-MS-GEC-Version=2-143.0.3650.96'
    + '&ConnectionId=' + crypto.randomUUID().replace(/-/g, '');
  const sock = await connectTls(timeoutMs);
  try {
    const rest = await wsConnect(sock, path);
    const audio = await new Promise((resolve, reject) => {
      const chunks = [];
      let done = false;
      const finish = (fn, val) => { if (!done) { done = true; clearTimeout(to); fn(val); } };
      const to = setTimeout(() => finish(reject, new Error('tempo esgotado gerando a voz')), timeoutMs);
      sock.once('error', (e) => finish(reject, e));
      frameReader(sock, rest, (opcode, payload) => {
        if (opcode === 1) {
          const msg = payload.toString('utf8');
          if (msg.includes('Path:turn.end')) {
            const buf = Buffer.concat(chunks);
            if (buf.length) finish(resolve, buf);
            else finish(reject, new Error('servico de voz nao devolveu audio'));
          }
        } else if (opcode === 2) {
          if (payload.length < 2) return;
          const headerLen = payload.readUInt16BE(0);
          const header = payload.toString('utf8', 2, 2 + headerLen);
          if (header.includes('Path:audio')) chunks.push(payload.subarray(2 + headerLen));
        }
      }, () => {
        const buf = Buffer.concat(chunks);
        if (buf.length) finish(resolve, buf);
        else finish(reject, new Error('conexao de voz fechou sem audio'));
      });
      sendFrame(sock, 1, 'Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n'
        + JSON.stringify({ context: { synthesis: { audio: { metadataoptions: { sentenceBoundaryEnabled: false, wordBoundaryEnabled: false }, outputFormat: 'audio-24khz-48kbitrate-mono-mp3' } } } }));
      const lang = /^[a-z]{2,3}-[A-Z]{2}/.test(voice) ? voice.slice(0,5) : 'pt-BR';
      const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${lang}'><voice name='${voice}'><prosody pitch='${pro.pitch}' rate='${pro.rate}' volume='+0%'>${escapeXml(clean)}</prosody></voice></speak>`;
      sendFrame(sock, 1, 'X-RequestId:' + crypto.randomUUID().replace(/-/g, '')
        + '\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n' + ssml);
    });
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, { at: Date.now(), buf: audio });
    return audio;
  } finally {
    try { sock.destroy(); } catch {}
  }
}

async function synthesize(opts) {
  try { return await synthesizeOnce(opts); }
  catch (e) {
    // Erro de validacao nao adianta repetir (so demora o dobro).
    if (/voz desconhecida|texto vazio|codigo de voz invalido|fechou sem audio|nao devolveu audio/.test(e.message)) throw e;
    return synthesizeOnce(opts); // uma nova tentativa: o servico as vezes demora na primeira
  }
}
module.exports = { VOICES, synthesize, prosody };
