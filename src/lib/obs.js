'use strict';
// OBS local (obs-websocket v5) sem dependencias: usa o WebSocket que ja vem
// no Node 22+. So conecta no endereco que a pessoa configurar (padrao
// 127.0.0.1:4455). Se o OBS pedir senha, ela fica so no config.json deste PC
// e nunca e devolvida para a tela nem exportada.
const crypto = require('crypto');

function obsAuth(password, salt, challenge) {
  const secret = crypto.createHash('sha256').update(String(password) + String(salt)).digest('base64');
  return crypto.createHash('sha256').update(secret + String(challenge)).digest('base64');
}

// Troca a cena do OBS. Resolve {ok:true} ou lanca erro com motivo curto.
function setObsScene({ host = '127.0.0.1', port = 4455, password = '', scene = '', timeoutMs = 4000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!scene) return reject(new Error('Escreva o nome da cena do OBS.'));
    if (typeof WebSocket === 'undefined') return reject(new Error('Node antigo sem WebSocket (precisa Node 22+)'));
    const url = 'ws://' + host + ':' + port;
    let ws;
    try { ws = new WebSocket(url); } catch (e) { return reject(new Error('Endereço do OBS inválido: ' + e.message)); }
    let done = false;
    const finish = (fn, val) => { if (done) return; done = true; clearTimeout(timer); try { ws.close(); } catch {} fn(val); };
    const timer = setTimeout(() => finish(reject, new Error('O OBS não respondeu. Ele está aberto, com o servidor WebSocket ligado?')), timeoutMs);
    ws.onerror = () => finish(reject, new Error('Não consegui conectar no OBS (' + url + '). Abra o OBS e ligue Ferramentas → Configurações do servidor WebSocket.'));
    ws.onmessage = (msg) => {
      let data;
      try { data = JSON.parse(String(msg.data)); } catch { return; }
      if (data.op === 0) { // Hello
        const d = data.d || {};
        const identify = { op: 1, d: { rpcVersion: 1 } };
        if (d.authentication) {
          if (!password) return finish(reject, new Error('O OBS pede senha: preencha a senha do websocket nos ajustes.'));
          identify.d.authentication = obsAuth(password, d.authentication.salt, d.authentication.challenge);
        }
        ws.send(JSON.stringify(identify));
      } else if (data.op === 2) { // Identified
        ws.send(JSON.stringify({ op: 6, d: { requestType: 'SetCurrentProgramScene', requestId: 'golem-tts-cena', requestData: { sceneName: scene } } }));
      } else if (data.op === 7 && data.d && data.d.requestId === 'golem-tts-cena') {
        const st = data.d.requestStatus || {};
        if (st.result) finish(resolve, { ok: true, scene });
        else finish(reject, new Error('OBS recusou a cena "' + scene + '"' + (st.comment ? ': ' + st.comment : '')));
      }
    };
    ws.onclose = (ev) => {
      if (!done) finish(reject, new Error('O OBS fechou a conexão' + (ev && ev.code === 4009 ? ' (senha errada?)' : '')));
    };
  });
}

module.exports = { setObsScene, obsAuth };

// Mostra/esconde uma fonte na cena atual do OBS (GetCurrentProgramScene ->
// GetSceneItemId -> SetSceneItemEnabled), mesma conexao autenticada.
function obsRequestChain({ host = '127.0.0.1', port = 4455, password = '', steps = [], timeoutMs = 5000 } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof WebSocket === 'undefined') return reject(new Error('Node antigo sem WebSocket (precisa Node 22+)'));
    let ws;
    try { ws = new WebSocket('ws://' + host + ':' + port); } catch (e) { return reject(new Error('Endereço do OBS inválido: ' + e.message)); }
    let done = false; let idx = 0; const results = {};
    const finish = (fn, val) => { if (done) return; done = true; clearTimeout(timer); try { ws.close(); } catch {} fn(val); };
    const timer = setTimeout(() => finish(reject, new Error('O OBS não respondeu. Ele está aberto, com o servidor WebSocket ligado?')), timeoutMs);
    const sendNext = () => {
      if (idx >= steps.length) return finish(resolve, results);
      const st = steps[idx];
      ws.send(JSON.stringify({ op: 6, d: { requestType: st.type, requestId: 'golem-' + idx, requestData: st.data(results) } }));
    };
    ws.onerror = () => finish(reject, new Error('Não consegui conectar no OBS (ws://' + host + ':' + port + '). Abra o OBS e ligue Ferramentas → Configurações do servidor WebSocket.'));
    ws.onmessage = (msg) => {
      let data; try { data = JSON.parse(String(msg.data)); } catch { return; }
      if (data.op === 0) {
        const d = data.d || {}; const identify = { op: 1, d: { rpcVersion: 1 } };
        if (d.authentication) {
          if (!password) return finish(reject, new Error('O OBS pede senha: preencha a senha do websocket nos ajustes.'));
          identify.d.authentication = obsAuth(password, d.authentication.salt, d.authentication.challenge);
        }
        ws.send(JSON.stringify(identify));
      } else if (data.op === 2) sendNext();
      else if (data.op === 7 && data.d && data.d.requestId === 'golem-' + idx) {
        const st = data.d.requestStatus || {};
        if (!st.result) return finish(reject, new Error('OBS recusou ' + steps[idx].type + (st.comment ? ': ' + st.comment : '')));
        results[steps[idx].key || idx] = data.d.responseData || {};
        idx += 1; sendNext();
      }
    };
    ws.onclose = (ev) => { if (!done) finish(reject, new Error('O OBS fechou a conexão' + (ev && ev.code === 4009 ? ' (senha errada?)' : ''))); };
  });
}

function setObsSource(opts = {}) {
  const { source = '', enabled = true } = opts;
  if (!source) return Promise.reject(new Error('Escreva o nome da fonte do OBS.'));
  return obsRequestChain(Object.assign({}, opts, { steps: [
    { key: 'scene', type: 'GetCurrentProgramScene', data: () => ({}) },
    { key: 'item', type: 'GetSceneItemId', data: (r) => ({ sceneName: r.scene.currentProgramSceneName, sourceName: source }) },
    { key: 'set', type: 'SetSceneItemEnabled', data: (r) => ({ sceneName: r.scene.currentProgramSceneName, sceneItemId: r.item.sceneItemId, sceneItemEnabled: !!enabled }) },
  ] })).then(() => ({ ok: true, source, enabled: !!enabled }));
}

module.exports.setObsSource = setObsSource;
module.exports.obsRequestChain = obsRequestChain;

function pingObs(opts = {}) {
  return obsRequestChain(Object.assign({}, opts, { steps: [
    { key: 'version', type: 'GetVersion', data: () => ({}) },
  ] })).then((r) => ({ ok: true, version: r.version.obsVersion || '' }));
}
module.exports.pingObs = pingObs;
