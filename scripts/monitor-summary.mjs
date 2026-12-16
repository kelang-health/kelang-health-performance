// Only publish timestamps and counts. Compute age at check time, even if builds stop.
export function monitorGroup(datasets) {
  if (!datasets || typeof datasets !== 'object' || Array.isArray(datasets)) {
    throw new TypeError('Expected HDC datasets');
  }
  const entries = Object.values(datasets);
  const fetchedMs = entries.map(entry => {
    const value = entry?.fetched_at;
    const ms = typeof value === 'string' ? Date.parse(value) : NaN;
    return Number.isFinite(ms) ? ms : null;
  });
  const flagged = entries.filter(entry => entry?.stale || entry?.error).length;
  return {fetchedMs, flagged};
}
