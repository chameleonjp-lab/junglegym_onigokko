(() => {
  'use strict';

  const endpoint = 'https://mlpnjgezrnhdxsxolyzj.supabase.co/rest/v1/rpc/';
  const publicKey = 'sb_publishable_drzcy0v97knU6FgjqSgBHw_0A9XPdFM';
  const playerKeyName = 'jungle_gym_tag_ranking_player_v1';
  const outboxPrefix = 'jungle_gym_tag_ranking_pending_v1:';
  const pending = new Map();
  const sending = new Map();
  let playerKey;

  try {
    playerKey = localStorage.getItem(playerKeyName);
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(outboxPrefix)) continue;
      try { pending.set(key, JSON.parse(localStorage.getItem(key))); } catch (error) {}
    }
  } catch (error) {}

  async function request(name, args = {}) {
    const response = await fetch(endpoint + name, {
      method: 'POST',
      headers: { apikey: publicKey, 'Content-Type': 'application/json' },
      credentials: 'omit',
      redirect: 'error',
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error('Ranking request failed');
    return response.json();
  }

  function runKey(run, ending) {
    return outboxPrefix + run.p_run_id + (ending ? ':finish' : ':start');
  }

  function send(key) {
    if (sending.has(key)) return sending.get(key);
    const entry = pending.get(key);
    if (!entry) return Promise.resolve(true);
    const task = (async () => {
      try {
        const { run, score } = entry;
        if (await request('junglegym_start_v1', run) !== true) throw new Error('Start rejected');
        if (score !== undefined) {
          const { p_run_id, p_player_key } = run;
          if (await request('junglegym_finish_v1', { p_run_id, p_player_key, p_score: score }) !== true) {
            throw new Error('Result rejected');
          }
        }
        pending.delete(key);
        try { localStorage.removeItem(key); } catch (error) {}
        return true;
      } catch (error) {
        return false;
      } finally {
        sending.delete(key);
      }
    })();
    sending.set(key, task);
    return task;
  }

  function enqueue(run, score) {
    const key = runKey(run, score !== undefined);
    const entry = { run, score };
    pending.set(key, entry);
    try { localStorage.setItem(key, JSON.stringify(entry)); } catch (error) {}
    return send(key);
  }

  async function retryPending() {
    for (const key of pending.keys()) await send(key);
  }
  window.addEventListener('online', retryPending);
  window.addEventListener('pageshow', retryPending);

  window.JungleRanking = {
    start(mode, name) {
      if (!globalThis.crypto?.randomUUID) return null;
      if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(playerKey || '')) {
        playerKey = crypto.randomUUID();
        try { localStorage.setItem(playerKeyName, playerKey); } catch (error) {}
      }
      const run = { p_run_id: crypto.randomUUID(), p_player_key: playerKey,
        p_mode: mode, p_display_name: name || null };
      enqueue(run);
      return run;
    },
    finish(run, score) {
      return enqueue(run, score);
    },
    stats: () => request('junglegym_stats_v1'),
    board: mode => request('junglegym_board_v1', { p_mode: mode, p_offset: 0, p_limit: 30 })
  };
})();
