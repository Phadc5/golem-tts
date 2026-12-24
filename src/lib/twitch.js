'use strict';
// Twitch chat, read-only, anonymous IRC over WebSocket. No login, no OAuth, no key.

function parseTags(raw) {
  const tags = {};
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) tags[part.slice(0, i)] = part.slice(i + 1).replace(/\\s/g, ' ').replace(/\\:/g, ';');
  }
  return tags;
}

/** Parse one IRC line. Returns {platform,user,text} or null. Pure/testable. */
function parseTwitchLine(line) {
  if (!line || line.startsWith('PING')) return null;
  // Raid: USERNOTICE com msg-id=raid (precisa CAP twitch.tv/commands).
  const raid = line.match(/^(?:@([^ ]+) )?:[^ ]+ USERNOTICE #[^ ]+(?: :(.*))?$/);
  if (raid) {
    const tags = raid[1] ? parseTags(raid[1]) : {};
    if (tags['msg-id'] !== 'raid') return null;
    const user = tags['msg-param-displayName'] || tags.login || 'alguém';
    const viewers = parseInt(tags['msg-param-viewerCount'] || '', 10);
    return { platform: 'twitch', user, kind: 'raid',
      text: Number.isFinite(viewers) && viewers > 0 ? `chegou de raid com ${viewers} pessoas` : 'chegou de raid', roles: [],
      raidCount: Number.isFinite(viewers) && viewers > 0 ? viewers : 0 };
  }
  // Entrada: JOIN de outra pessoa, so quando a Twitch entrega (membership).
  const join = line.match(/^:([^! ]+)![^ ]+ JOIN #[^ ]+$/);
  if (join) {
    if (/^justinfan/i.test(join[1])) return null;
    return { platform: 'twitch', user: join[1], kind: 'join', text: 'entrou na live', roles: [] };
  }
  const m = line.match(/^(?:@([^ ]+) )?:([^! ]+)![^ ]+ PRIVMSG #[^ ]+ :(.*)$/);
  if (!m) return null;
  const tags = m[1] ? parseTags(m[1]) : {};
  let user = tags['display-name'] || m[2] || 'alguém';
  try { user = decodeURIComponent(user); } catch { /* keep raw */ }
  const roles = [];
  const badges = String(tags.badges || '');
  if (tags.mod === '1' || /(^|,)moderator\//.test(badges)) roles.push('mod');
  if (tags.subscriber === '1' || /(^|,)(subscriber|founder)\//.test(badges)) roles.push('sub');
  if (/(^|,)broadcaster\//.test(badges)) roles.push('broadcaster');
  if (/(^|,)vip\//.test(badges)) roles.push('vip');
  return { platform: 'twitch', user, text: m[3] || '', roles };
}

function connectTwitch(channel, { onEvent, onStatus, WebSocketImpl = globalThis.WebSocket } = {}) {
  let closed = false;
  let attempt = 0;
  let ws = null;
  let timer = null;

  function connect() {
    if (closed) return;
    let joined = false;
    onStatus?.('twitch', 'connecting', 'conectando no chat da Twitch');
    ws = new WebSocketImpl('wss://irc-ws.chat.twitch.tv:443');
    ws.onopen = () => {
      attempt = 0;
      ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands twitch.tv/membership');
      ws.send('PASS oauth:anonymous');
      ws.send('NICK justinfan' + Math.floor(10000 + Math.random() * 89999));
      ws.send('JOIN #' + String(channel).toLowerCase().replace(/^#/, ''));
      onStatus?.('twitch', 'connecting', 'entrando no canal #' + String(channel).toLowerCase().replace(/^#/, ''));
    };
    ws.onmessage = (e) => {
      for (const line of String(e.data).split('\r\n')) {
        if (line.startsWith('PING')) { try { ws.send('PONG :tmi.twitch.tv'); } catch {} continue; }
        if (!joined && (/ JOIN #/.test(line) || / 001 /.test(line) || line.includes('ROOMSTATE'))) {
          joined = true;
          onStatus?.('twitch', 'connected', 'conectado ao chat de #' + String(channel).toLowerCase().replace(/^#/, ''));
        }
        const ev = parseTwitchLine(line);
        if (ev) onEvent?.(ev);
      }
    };
    ws.onclose = () => {
      if (closed) return;
      onStatus?.('twitch', 'disconnected', 'conexão caiu, tentando de novo');
      attempt += 1;
      const delay = Math.min(30000, 2000 * 2 ** Math.min(attempt, 4));
      timer = setTimeout(connect, delay);
    };
    ws.onerror = () => { try { ws.close(); } catch {} };
  }
  connect();
  return { close() { closed = true; clearTimeout(timer); try { ws?.close(); } catch {} } };
}

module.exports = { parseTwitchLine, parseTags, connectTwitch };
