// Local-first radio discovery for Resona.
// Uses Audius discovery/search endpoints and local listening signals.
// Stores metadata only; playback remains on the provider's normal player path.
(() => {
  const CACHE_KEY = 'resona-radio-candidates-v1';
  const CACHE_TTL = 6 * 60 * 60 * 1000;
  const MAX_CACHE = 160;
  function readCache() {
    try {
      const value = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      if (value.expiresAt > Date.now() && Array.isArray(value.items)) return value.items;
    } catch (_) {}
    return [];
  }
  function writeCache(items) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ expiresAt: Date.now() + CACHE_TTL, items: items.slice(0, MAX_CACHE) })); } catch (_) {}
  }
  function tokens(value) { return new Set(String(value || '').toLowerCase().match(/[a-z0-9]{2,}/g) || []); }
  function rank(seed, history, saved, candidates) {
    const recent = new Set((history || []).slice(0, 35).map(track => track.id));
    const savedIds = new Set((saved || []).map(track => track.id));
    const artistWeights = new Map(), wordWeights = new Map();
    for (const [items, weight] of [[(history || []).slice(0, 80), 1], [saved || [], 2.5]]) {
      for (const track of items) {
        const artist = String(track.artist || '').trim().toLowerCase();
        if (artist) artistWeights.set(artist, (artistWeights.get(artist) || 0) + weight);
        for (const word of tokens(track.title)) wordWeights.set(word, (wordWeights.get(word) || 0) + weight);
      }
    }
    if (seed?.artist) {
      const artist = seed.artist.trim().toLowerCase();
      artistWeights.set(artist, (artistWeights.get(artist) || 0) + 4);
      for (const word of tokens(seed.title)) wordWeights.set(word, (wordWeights.get(word) || 0) + 2);
    }
    const maxArtist = Math.max(1, ...artistWeights.values()), maxWord = Math.max(1, ...wordWeights.values());
    const unique = new Map();
    for (const track of candidates || []) {
      if (!track?.id || recent.has(track.id) || savedIds.has(track.id) || track.id === seed?.id) continue;
      unique.set(track.id, track);
    }
    const ranked = [...unique.values()].map(track => {
      const artist = String(track.artist || '').trim().toLowerCase();
      const artistScore = Math.min(1, (artistWeights.get(artist) || 0) / maxArtist);
      const words = [...tokens(track.title)];
      const wordScore = words.length ? words.reduce((sum, word) => sum + (wordWeights.get(word) || 0), 0) / (words.length * maxWord) : 0;
      return { ...track, _score: artistScore * 0.68 + wordScore * 0.32 };
    }).filter(track => track._score > 0.02).sort((a, b) => b._score - a._score);
    const result = [], artists = new Map();
    for (const track of ranked) {
      const artist = String(track.artist || '').toLowerCase(), count = artists.get(artist) || 0;
      if (count >= 3) continue;
      artists.set(artist, count + 1); delete track._score; result.push(track);
      if (result.length >= 24) break;
    }
    return result;
  }
  async function discover(seed, history, saved, searchMemory) {
    const pool = readCache(), artists = [];
    const addArtist = value => {
      const clean = String(value || '').trim();
      if (clean && !artists.some(x => x.toLowerCase() === clean.toLowerCase())) artists.push(clean);
    };
    addArtist(seed?.artist);
    const seedId = seed?.audiusId || String(seed?.id || '').replace(/^audius-/, '');
    if (seedId) {
      try { pool.push(...await AudiusAPI.getRelated(seedId, 40)); } catch (_) {}
    }
    for (const track of (saved || []).slice(0, 12)) addArtist(track.artist);
    for (const track of (history || []).slice(0, 16)) addArtist(track.artist);
    for (const entry of (searchMemory || []).slice(0, 5)) for (const track of (entry.tracks || []).slice(0, 3)) addArtist(track.artist);
    for (const artist of artists.slice(0, 3)) {
      try { pool.push(...await AudiusAPI.search(artist)); } catch (_) {}
    }
    if (pool.length < 20) { try { pool.push(...await AudiusAPI.getTrending(50)); } catch (_) {} }
    const deduped = [...new Map(pool.filter(x => x?.id).map(x => [x.id, x])).values()];
    if (deduped.length) writeCache(deduped);
    return rank(seed, history, saved, deduped);
  }
  window.ResonaRadio = { discover, clearCache: () => localStorage.removeItem(CACHE_KEY) };
})();
