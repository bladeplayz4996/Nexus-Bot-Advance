/**
 * Nexus — use_guild_snapshot.js
 *
 * Fetches the guild channel/role snapshot once per session and caches it
 * module-wide. `refresh()` forces a re-fetch.
 */

import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api_client.js';

const cache = new Map(); // guildId -> snapshot data
const inflight = new Map();

function fetchSnapshot(guildId) {
  if (inflight.has(guildId)) return inflight.get(guildId);
  const p = api.get(`/guilds/${guildId}/snapshot`)
    .then((data) => {
      cache.set(guildId, data);
      return data;
    })
    .finally(() => inflight.delete(guildId));
  inflight.set(guildId, p);
  return p;
}

export function useGuildSnapshot(guildId) {
  const [data, setData] = useState(() => cache.get(guildId) ?? null);
  const [loading, setLoading] = useState(!data);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!guildId) return;
    let cancelled = false;
    setLoading(!cache.has(guildId));
    fetchSnapshot(guildId)
      .then((result) => { if (!cancelled) { setData(result); setError(null); } })
      .catch((err) => { if (!cancelled) setError(err); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [guildId]);

  const refresh = useCallback(async () => {
    if (!guildId) return;
    cache.delete(guildId);
    try {
      const result = await fetchSnapshot(guildId);
      setData(result);
      return result;
    } catch (err) {
      setError(err);
      throw err;
    }
  }, [guildId]);

  return { data, loading, error, refresh };
}
