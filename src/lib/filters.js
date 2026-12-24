'use strict';
// Pure, testable message logic. No network, no keys.

const DEFAULTS = {
  maxChars: 220,
  minChars: 2,
  mode: 'all', // 'all' | 'command' (only !tts ...)
  command: '!tts',
  ignoreCommands: true,
  ignoreBots: true,
  botUsers: ['nightbot', 'streamelements', 'streamlabs', 'moobot', 'fossabot', 'wizebot'],
  blockedWords: [],
  perUserCooldownMs: 8000,
  duplicateWindowMs: 60000,
  maxQueue: 20,
};

function cleanText(input, maxChars = DEFAULTS.maxChars) {
  let t = String(input ?? '');
  t = t.replace(/https?:\/\/\S+|www\.\S+/gi, ' link ');
  // Remove most emoji / pictographs so TTS does not spell them out.
  t = t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ');
  // Collapse shouting repeats: "ooooooi" -> "oooi", "kkkkkkk" -> "kkk"
  t = t.replace(/(.)\1{3,}/g, '$1$1$1');
  t = t.replace(/\s+/g, ' ').trim();
  if (t.length > maxChars) t = t.slice(0, maxChars).trim() + '…';
  return t;
}

function normalizeKey(s) {
  return String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Decide whether a chat event should be spoken.
 * Returns {ok, reason, text} where text is cleaned (command prefix removed in command mode).
 */
function evaluate(event, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const platform = event?.platform;
  if (platform !== 'twitch' && platform !== 'tiktok') return { ok: false, reason: 'platform', text: '' };
  const user = String(event.user || '').trim();
  if (!user) return { ok: false, reason: 'no-user', text: '' };
  if (o.ignoreBots && o.botUsers.includes(normalizeKey(user))) return { ok: false, reason: 'bot', text: '' };

  let raw = String(event.text || '').trim();
  const isEvent = ['gift','follow','raid','join'].includes(event.kind);
  if (!isEvent && o.mode === 'command') {
    const cmd = o.command.toLowerCase();
    if (!raw.toLowerCase().startsWith(cmd + ' ') && raw.toLowerCase() !== cmd) {
      return { ok: false, reason: 'not-command', text: '' };
    }
    raw = raw.slice(cmd.length).trim();
  } else if (!isEvent && o.ignoreCommands && raw.startsWith('!')) {
    return { ok: false, reason: 'command', text: '' };
  }

  const text = cleanText(raw, o.maxChars);
  if (text.length < o.minChars) return { ok: false, reason: 'too-short', text };
  const hay = normalizeKey(text);
  for (const w of o.blockedWords || []) {
    if (w && hay.includes(normalizeKey(w))) return { ok: false, reason: 'blocked-word', text };
  }
  return { ok: true, reason: 'ok', text };
}

/** Stateful anti-spam gate: per-user cooldown + duplicate suppression + queue cap. */
class SpamGate {
  constructor(opts = {}) {
    this.o = { ...DEFAULTS, ...opts };
    this.lastByUser = new Map();
    this.seen = new Map(); // key -> timestamp
  }
  check(event, cleanedText, queueLength = 0, now = Date.now()) {
    if (queueLength >= this.o.maxQueue) return { ok: false, reason: 'queue-full' };
    const userKey = `${event.platform}:${normalizeKey(event.user)}`;
    const last = this.lastByUser.get(userKey);
    const cd = (this.o.platforms && this.o.platforms[event.platform] && Number.isFinite(this.o.platforms[event.platform].perUserCooldownMs)) ? this.o.platforms[event.platform].perUserCooldownMs : this.o.perUserCooldownMs;
    if (last !== undefined && now - last < cd) return { ok: false, reason: 'cooldown' };
    const dupMs = (this.o.platforms && this.o.platforms[event.platform] && Number.isFinite(this.o.platforms[event.platform].duplicateWindowMs)) ? this.o.platforms[event.platform].duplicateWindowMs : this.o.duplicateWindowMs;
    const dupKey = `${userKey}:${normalizeKey(cleanedText)}`;
    const seenAt = this.seen.get(dupKey);
    if (dupMs > 0 && seenAt !== undefined && now - seenAt < dupMs) return { ok: false, reason: 'duplicate' };
    this.lastByUser.set(userKey, now);
    this.seen.set(dupKey, now);
    // opportunistic cleanup
    if (this.seen.size > 500) {
      for (const [k, v] of this.seen) if (now - v > this.o.duplicateWindowMs) this.seen.delete(k);
    }
    return { ok: true, reason: 'ok' };
  }
}

function spokenText(event, cleanedText, { prefix = true, sayUser = true } = {}) {
  const parts = [];
  if (prefix) parts.push(event.platform === 'twitch' ? 'Twitch.' : 'TikTok.');
  if (sayUser) parts.push(`${event.user} disse:`);
  parts.push(cleanedText);
  return parts.join(' ');
}

module.exports = { DEFAULTS, cleanText, evaluate, SpamGate, spokenText, normalizeKey };
