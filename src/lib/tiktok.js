'use strict';
// TikTok LIVE chat via the optional, unofficial `tiktok-live-connector`.
// No password is ever asked: it only needs the public @username and a public live.
// If the library is not installed, the app still runs (Twitch + demo work).
//
// STATUS HONESTO: connect() resolver NAO prova live. A biblioteca consegue
// resolver roomId e abrir socket mesmo com o dono fora de live (foi o que
// aconteceu na 0.4.2: card dizia "ao vivo agora" sem live nenhuma).
// Por isso so dizemos "connected/ao vivo" com prova: fetchIsLive()===true
// ANTES de conectar, conferido de novo enquanto conectado. Sem prova:
// "waiting-live" (aguardando live) ou "connecting" (conferindo).

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout: ' + label)), ms)),
  ]);
}

// true = ao vivo (provado), false = fora do ar, null = nao deu para provar.
async function proveLive(conn) {
  if (typeof conn.fetchIsLive !== 'function') return null;
  try {
    const r = await withTimeout(conn.fetchIsLive(), 20000, 'fetchIsLive');
    return r === true ? true : r === false ? false : null;
  } catch (e) {
    const msg = String(e?.message || e);
    // Versoes antigas lancam erro em vez de retornar false fora de live.
    if (/not live|offline|isn'?t live|no live|user.*not.*stream/i.test(msg)) return false;
    return null;
  }
}

async function connectTikTok(username, { onEvent, onStatus, retryMs = 60000 } = {}) {
  let closed = false;
  let timer = null;
  let liveTimer = null;
  let conn = null;

  function schedule(ms) {
    clearTimeout(timer);
    if (!closed) timer = setTimeout(attempt, ms);
  }

  async function attempt() {
    if (closed) return;
    clearInterval(liveTimer);
    onStatus?.('tiktok', 'connecting', 'conferindo se está ao vivo no TikTok');
    try {
      const lib = await import('tiktok-live-connector');
      const Conn = lib.TikTokLiveConnection || lib.WebcastPushConnection;
      if (!Conn) throw new Error('biblioteca sem classe de conexão conhecida');
      conn = new Conn(String(username).replace(/^@/, ''));

      // 1) Prova de live ANTES de conectar. Sem prova, nao conecta nem
      //    afirma live: fica aguardando e tenta de novo sozinho.
      const live = await proveLive(conn);
      if (closed) return;
      if (live === false) {
        onStatus?.('tiktok', 'waiting-live', 'aguardando live (fora do ar agora; tenta de novo sozinho)');
        schedule(retryMs);
        return;
      }
      if (live === null) {
        onStatus?.('tiktok', 'connecting', 'conferindo se está ao vivo no TikTok');
        schedule(30000);
        return;
      }

      conn.on('chat', (d) => onEvent?.({
        platform: 'tiktok',
        user: d.uniqueId || d.nickname || 'alguém',
        text: d.comment || '',
      }));
      conn.on('gift', (d) => {
        if (d.repeatEnd) {
          const count = Number(d.repeatCount) || 1;
          const diamonds = Number(d.diamondCount) || 0;
          onEvent?.({
            platform: 'tiktok',
            user: d.uniqueId || 'alguém',
            text: `mandou presente ${d.giftName || ''}`.trim(),
            kind: 'gift',
            giftCount: count,
            // Valor so quando a biblioteca entrega (diamantes); sem valor, 0.
            giftValue: diamonds > 0 ? diamonds * count : 0,
          });
        }
      });
      // Entrada na live: so quando a biblioteca entrega o evento 'member'.
      conn.on('member', (d) => onEvent?.({
        platform: 'tiktok',
        user: d.uniqueId || d.nickname || 'alguém',
        text: 'entrou na live',
        kind: 'join',
      }));
      conn.on('follow', (d) => onEvent?.({
        platform: 'tiktok',
        user: d.uniqueId || d.nickname || 'alguém',
        text: 'começou a seguir',
        kind: 'follow',
      }));
      conn.on('disconnected', () => {
        clearInterval(liveTimer);
        if (closed) return;
        onStatus?.('tiktok', 'waiting-live', 'live encerrada ou conexão caiu; aguardando a próxima live');
        schedule(retryMs);
      });
      await withTimeout(conn.connect(), 25000, 'connect');
      if (closed) { try { conn.disconnect?.(); } catch {} return; }
      // 2) Confere de novo depois de conectar: socket aberto sozinho
      //    nao e prova. Se nao provar, desconecta e volta a aguardar.
      const stillLive = await proveLive(conn);
      if (closed) return;
      if (stillLive !== true) {
        try { conn.disconnect?.(); } catch {}
        onStatus?.('tiktok', stillLive === false ? 'waiting-live' : 'connecting',
          stillLive === false
            ? 'aguardando live (fora do ar agora; tenta de novo sozinho)'
            : 'conferindo se está ao vivo no TikTok');
        schedule(stillLive === false ? retryMs : 30000);
        return;
      }
      onStatus?.('tiktok', 'connected', 'ao vivo agora — conectado ao chat do TikTok');
      // 3) Enquanto conectado, reconfere a cada minuto: live acabou,
      //    status volta para aguardando (nunca fica "ao vivo" fantasma).
      liveTimer = setInterval(async () => {
        if (closed || !conn) return;
        const now = await proveLive(conn);
        if (closed) return;
        if (now === false) {
          clearInterval(liveTimer);
          try { conn.disconnect?.(); } catch {}
          onStatus?.('tiktok', 'waiting-live', 'live encerrada; aguardando a próxima live');
          schedule(retryMs);
        }
      }, 60000);
    } catch (e) {
      const missing = /Cannot find|ERR_MODULE_NOT_FOUND|Failed to resolve/.test(String(e?.message || e));
      // Erro de conexao NAO vira prova de live nem de fora do ar:
      // sem prova, o status e "conferindo/aguardando", nunca "ao vivo".
      onStatus?.('tiktok', missing ? 'not-installed' : 'waiting-live',
        missing ? 'biblioteca do TikTok não instalada neste pacote (atualize/reinstale o Golem TTS); a Twitch funciona normal' : 'aguardando live (não consegui confirmar live agora; tenta de novo sozinho)');
      if (!missing) schedule(retryMs);
    }
  }
  attempt();
  return { close() { closed = true; clearTimeout(timer); clearInterval(liveTimer); try { conn?.disconnect?.(); } catch {} } };
}

module.exports = { connectTikTok, proveLive };
