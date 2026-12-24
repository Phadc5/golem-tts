'use strict';
// Engajamento local do Golem TTS: pontos, regulares, meta, enquete e regras.
// Tudo neste PC, sem login, sem chave, sem nuvem.
const { normalizeKey } = require('./filters');

function cleanEngagement(src) {
  const s = (src && typeof src === 'object') ? src : {};
  const people = {};
  if (s.people && typeof s.people === 'object') {
    for (const [k, v] of Object.entries(s.people)) {
      if (!v || typeof v !== 'object') continue;
      const key = String(k).slice(0, 120);
      people[key] = {
        platform: v.platform === 'tiktok' ? 'tiktok' : 'twitch',
        user: String(v.user || key.split(':').slice(1).join(':') || '').slice(0, 60),
        points: Math.max(0, Math.floor(Number(v.points) || 0)),
        messages: Math.max(0, Math.floor(Number(v.messages) || 0)),
        gifts: Math.max(0, Math.floor(Number(v.gifts) || 0)),
        giftValue: Math.max(0, Math.floor(Number(v.giftValue) || 0)),
        firstAt: Number(v.firstAt) || 0,
        lastAt: Number(v.lastAt) || 0,
      };
      if (Object.keys(people).length >= 2000) break;
    }
  }
  return {
    people,
    goalProgress: Math.max(0, Number(s.goalProgress) || 0),
    lastEvent: (s.lastEvent && typeof s.lastEvent === 'object') ? {
      kind: String(s.lastEvent.kind || '').slice(0, 20),
      platform: s.lastEvent.platform === 'tiktok' ? 'tiktok' : 'twitch',
      user: String(s.lastEvent.user || '').slice(0, 60),
      text: String(s.lastEvent.text || '').slice(0, 200),
      at: Number(s.lastEvent.at) || 0,
    } : null,
    winners: Array.isArray(s.winners) ? s.winners.slice(-50).map((w) => ({
      user: String((w && w.user) || '').slice(0, 60),
      platform: w && w.platform === 'tiktok' ? 'tiktok' : 'twitch',
      at: Number(w && w.at) || 0,
    })) : [],
  };
}

function personKey(platform, user) { return platform + ':' + normalizeKey(user); }

function touchPerson(eng, platform, user, now = Date.now()) {
  const key = personKey(platform, user);
  if (!eng.people[key]) {
    // Teto simples: some quem esta ha mais tempo sem aparecer.
    const keys = Object.keys(eng.people);
    if (keys.length >= 2000) {
      keys.sort((a, b) => (eng.people[a].lastAt || 0) - (eng.people[b].lastAt || 0));
      for (const k of keys.slice(0, 200)) delete eng.people[k];
    }
    eng.people[key] = { platform, user: String(user).slice(0, 60), points: 0, messages: 0, gifts: 0, giftValue: 0, firstAt: now, lastAt: now };
  }
  const p = eng.people[key];
  p.user = String(user).slice(0, 60);
  p.lastAt = now;
  return p;
}

function topPeople(eng, by, limit = 10) {
  const field = by === 'messages' ? 'messages' : by === 'gifts' ? 'gifts' : 'points';
  return Object.values(eng.people)
    .filter((p) => p[field] > 0)
    .sort((a, b) => b[field] - a[field] || (b.lastAt || 0) - (a.lastAt || 0))
    .slice(0, Math.max(1, Math.min(50, limit)))
    .map((p) => ({ platform: p.platform, user: p.user, points: p.points, messages: p.messages, gifts: p.gifts, giftValue: p.giftValue, lastAt: p.lastAt }));
}

// Regras em texto simples, uma por linha:
//   presente Rosa = som:gift
//   presente 100 = cena:Comemoração      (valor em diamantes >= 100)
//   comando !hype = som:raid
//   comando !cena = tecla:F9
//   seguidor = som:follow   |   raid = som:raid
const RULE_SOUNDS = ['gift', 'follow', 'raid', 'join', 'welcome', 'highlight'];
const RULE_KEYS = ['F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12'];
function parseRules(text) {
  const out = [];
  for (const rawLine of String(text || '').split(/\n+/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(.+?)\s*=\s*(som|cena|tecla|mostrar|esconder)\s*:\s*(.+)$/i);
    if (!m) continue;
    const triggerRaw = m[1].trim();
    const actionType = normalizeKey(m[2]);
    const actionValue = m[3].trim().slice(0, 80);
    let trigger = null;
    let mm;
    if ((mm = triggerRaw.match(/^presente\s+(.+)$/i))) {
      const v = mm[1].trim();
      trigger = /^\d+$/.test(v) ? { type: 'giftValue', value: Number(v) } : { type: 'giftName', value: v };
    } else if ((mm = triggerRaw.match(/^comando\s+(!\S+)$/i))) {
      trigger = { type: 'command', value: mm[1].toLowerCase() };
    } else if (/^seguidor$/i.test(triggerRaw)) trigger = { type: 'follow', value: '' };
    else if (/^raid$/i.test(triggerRaw)) trigger = { type: 'raid', value: '' };
    else if (/^entrada$/i.test(triggerRaw)) trigger = { type: 'join', value: '' };
    if (!trigger) continue;
    if (actionType === 'som' && !RULE_SOUNDS.includes(normalizeKey(actionValue))) continue;
    if (actionType === 'tecla' && !RULE_KEYS.includes(actionValue.toUpperCase())) continue;
    out.push({ trigger, actionType, actionValue: actionType === 'tecla' ? actionValue.toUpperCase() : actionValue });
    if (out.length >= 50) break;
  }
  return out;
}

function matchRules(rules, ev) {
  const text = String(ev.text || '');
  const first = text.trim().split(/\s+/)[0].toLowerCase();
  return (rules || []).filter((r) => {
    const t = r.trigger;
    if (t.type === 'command') return (!ev.kind || ev.kind === 'chat') && first === t.value;
    if (t.type === 'giftName') return ev.kind === 'gift' && normalizeKey(text).includes(normalizeKey(t.value));
    if (t.type === 'giftValue') return ev.kind === 'gift' && Number(ev.giftValue) >= t.value;
    if (t.type === 'follow') return ev.kind === 'follow';
    if (t.type === 'raid') return ev.kind === 'raid';
    if (t.type === 'join') return ev.kind === 'join';
    return false;
  });
}

// Enquete simples pelo chat: !voto 2 (um voto por pessoa, pode trocar).
function cleanPoll(src) {
  if (!src || typeof src !== 'object' || !Array.isArray(src.options)) return null;
  const options = src.options.map((o) => String(o || '').trim().slice(0, 80)).filter(Boolean).slice(0, 6);
  if (options.length < 2) return null;
  return {
    question: String(src.question || 'Enquete').trim().slice(0, 120) || 'Enquete',
    options,
    votes: {},
    startedAt: Date.now(),
    endsAt: Number(src.endsAt) || 0,
  };
}
function pollResults(poll) {
  if (!poll) return null;
  const counts = poll.options.map(() => 0);
  for (const v of Object.values(poll.votes)) if (counts[v] !== undefined) counts[v] += 1;
  const total = counts.reduce((a, b) => a + b, 0);
  return { question: poll.question, options: poll.options, counts, total, startedAt: poll.startedAt, endsAt: poll.endsAt };
}

module.exports = { cleanEngagement, personKey, touchPerson, topPeople, parseRules, matchRules, RULE_SOUNDS, RULE_KEYS, cleanPoll, pollResults };
