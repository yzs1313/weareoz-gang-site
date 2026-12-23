const { all } = require('./db');

const CACHE_TTL_MS = 20 * 1000;
const REQUEST_TIMEOUT_MS = 5000;

let cache = { at: 0, data: [], handlesKey: '' };
let inFlight = null;

function normalizeHandle(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@/, '')
    .replace(/^https?:\/\/(www\.)?kick\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .toLowerCase();
}

function validHandle(handle) {
  return /^[a-z0-9_.-]{2,40}$/.test(handle);
}

async function getRegisteredChannels() {
  const [streamRows, memberRows] = await Promise.all([
    all('SELECT name, kick_username FROM streams'),
    all('SELECT name, character_name, kick FROM members')
  ]);
  const byHandle = new Map();
  for (const s of streamRows) {
    const handle = normalizeHandle(s.kick_username);
    if (!validHandle(handle)) continue;
    if (!byHandle.has(handle)) byHandle.set(handle, s.name || handle);
  }
  for (const m of memberRows) {
    const handle = normalizeHandle(m.kick);
    if (!validHandle(handle)) continue;
    if (!byHandle.has(handle)) byHandle.set(handle, m.character_name || m.name || handle);
  }
  return Array.from(byHandle.entries()).map(([handle, name]) => ({ handle, name }));
}

async function checkChannel(channel) {
  try {
    const res = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(channel.handle)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; WeAreOzLiveCheck/1.0)',
        'Accept': 'application/json'
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (!res.ok) return null;
    const json = await res.json();
    const ls = json && json.livestream;
    if (!ls || ls.is_live === false) return null;
    const slug = validHandle(normalizeHandle(json.slug)) ? normalizeHandle(json.slug) : channel.handle;
    return {
      handle: slug,
      name: channel.name || json.user?.username || slug,
      title: ls.session_title || '',
      viewers: Number(ls.viewer_count) || 0,
      thumbnail: ls.thumbnail || json.banner_image?.url || json.user?.profile_pic || '',
      category: ls.categories && ls.categories[0] ? (ls.categories[0].name || '') : '',
      started_at: ls.start_time || ls.created_at || '',
      url: `https://kick.com/${slug}`
    };
  } catch (e) {
    return null;
  }
}

async function fetchLiveStreams() {
  const channels = await getRegisteredChannels();
  const handlesKey = channels.map(c => c.handle).sort().join(',');
  if (inFlight && cache.handlesKey === handlesKey) return inFlight;

  if (!channels.length) {
    cache = { at: Date.now(), data: [], handlesKey };
    return [];
  }

  inFlight = Promise.all(channels.map(checkChannel))
    .then(results => {
      const live = results.filter(Boolean).sort((a, b) => b.viewers - a.viewers);
      cache = { at: Date.now(), data: live, handlesKey };
      return live;
    })
    .finally(() => { inFlight = null; });

  return inFlight;
}

async function getLiveStreams(force = false) {
  if (!force && Date.now() - cache.at < CACHE_TTL_MS) return cache.data;
  const channels = await getRegisteredChannels().catch(() => []);
  const handlesKey = channels.map(c => c.handle).sort().join(',');
  if (!force && handlesKey !== cache.handlesKey && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.data;
  }
  return fetchLiveStreams();
}

module.exports = { getLiveStreams, normalizeHandle };
