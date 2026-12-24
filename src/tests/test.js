'use strict';
// Testes offline do Golem TTS (sem live, sem rede): filtros, parser da
// Twitch, engajamento/regras, versao/atualizacao, OBS (auth), vozes e as
// rotas de leitura do motor. Rodar: npm test
const assert = require('assert');
const http = require('http');
const f = require('../lib/filters');
const tw = require('../lib/twitch');
const eng = require('../lib/engagement');
const up = require('../lib/update');
const obs = require('../lib/obs');
const edge = require('../lib/edge-tts');

// Filtros / anti-spam
assert.equal(f.cleanText('oi https://x.com 😀 ooooooi'), 'oi link oooi');
assert.equal(f.evaluate({ platform: 'twitch', user: 'a', text: '!tts ola mundo' }, { mode: 'command' }).text, 'ola mundo');
assert.equal(f.evaluate({ platform: 'twitch', user: 'Nightbot', text: 'ola mundo' }, {}).ok, false);
assert.equal(f.evaluate({ platform: 'tiktok', user: 'a', text: 'tem SPAM aqui' }, { blockedWords: ['spam'] }).ok, false);
const gate = new f.SpamGate({ perUserCooldownMs: 8000, duplicateWindowMs: 60000 });
assert(gate.check({ platform: 'twitch', user: 'a' }, 'ola', 0, 1000).ok);
assert.equal(gate.check({ platform: 'twitch', user: 'a' }, 'outra', 0, 2000).reason, 'cooldown');
assert.equal(gate.check({ platform: 'twitch', user: 'a' }, 'ola', 0, 20000).reason, 'duplicate');

// Parser Twitch
let ev = tw.parseTwitchLine('@badges=moderator/1,subscriber/12;display-name=Fulano;mod=1;subscriber=1 :fulano!fulano@fulano.tmi.twitch.tv PRIVMSG #canal :salve golem');
assert.deepEqual(ev.roles, ['mod', 'sub']);
assert.equal(ev.text, 'salve golem');
ev = tw.parseTwitchLine('@msg-id=raid;msg-param-displayName=RaidMan;msg-param-viewerCount=42 :tmi.twitch.tv USERNOTICE #canal');
assert.equal(ev.kind, 'raid');
assert.equal(ev.raidCount, 42);
assert.equal(tw.parseTwitchLine(':justinfan123!x@y JOIN #canal'), null);

// Engajamento / regras / enquete
const rules = eng.parseRules('presente Rosa = som:gift\ncomando !hype = tecla:F9\npresente 100 = cena:Comemoracao\nlixo');
assert.equal(rules.length, 3);
assert.equal(eng.matchRules(rules, { kind: 'gift', text: 'mandou presente Rosa', giftValue: 5 }).length, 1);
assert.equal(eng.matchRules(rules, { kind: 'chat', text: '!hype bora' }).length, 1);
const poll = eng.cleanPoll({ question: 'Q?', options: ['A', 'B'] });
poll.votes['twitch:a'] = 1;
assert.deepEqual(eng.pollResults(poll).counts, [0, 1]);

// Atualizacao / OBS / vozes
assert.equal(up.compareVersion('0.5.0', '0.4.3'), 1);
assert.equal(up.compareVersion('v1.0', '1.0.0'), 0);
assert.equal(typeof obs.obsAuth('pw', 'salt', 'chal'), 'string');
assert.deepEqual(edge.prosody(0.5, 1.5), { pitch: '-50%', rate: '+50%' });
assert.equal(edge.VOICES.length, 10);

// Rotas de leitura do motor (sem conectar nas plataformas)
const { server } = require('../server');
function get(port, path, headers) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path, headers: headers || {} }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', reject);
  });
}
server.listen(0, '127.0.0.1', async () => {
  try {
    const port = server.address().port;
    let r = await get(port, '/api/status');
    assert.equal(r.status, 200);
    const status = JSON.parse(r.body);
    assert.equal(status.ok, true);
    assert.equal('obsPassword' in status.extras, false); // senha nunca sai
    r = await get(port, '/api/status', { Origin: 'https://site-qualquer.example' });
    assert.equal(r.headers['access-control-allow-origin'], undefined);
    r = await get(port, '/api/status', { Origin: 'http://127.0.0.1:4320' });
    assert.equal(r.headers['access-control-allow-origin'], 'http://127.0.0.1:4320');
    r = await get(port, '/api/voices');
    assert.equal(JSON.parse(r.body).voices.length, 10);
    r = await get(port, '/overlay');
    assert.equal(r.status, 200);
    r = await get(port, '/golem-icone.png');
    assert.equal(r.status, 200);
    r = await get(port, '/rota-inexistente');
    assert.equal(r.status, 404);
    console.log('Golem TTS: todos os testes passaram.');
  } finally {
    server.close();
  }
});
