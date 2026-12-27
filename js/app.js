// Main application logic: UI wiring, search, embedded player, queue, library, playlists, history.
(() => {
  const $ = (id) => document.getElementById(id);
  const state = {
    results: [],
    rawResults: [],
    isSearch: false,
    queue: Store.getQueue(),
    currentIndex: -1,
    currentTrack: null,
    audioMode: false,
    player: null,
    playerReady: false,
    pendingVideoId: null,
    pickerTrack: null,
    searchTimer: null,
    lastQuery: '',
    searchSource: 'youtube',
    searchRequestId: 0,
    radioActive: false,
    radioLoading: false
  };

  // ---------- Settings, theme, accent, glass, album background ----------
  const DEFAULT_THEME_STUDIO = {
    themeAccent: '#67cfe0', themeSecondary: '#c88f62',
    glassTint: '#17313b', glassEdge: '#a6dce5', glassGlow: '#54c9df',
    glassReflection: '#ffffff', glassOpacity: 34, glassBlur: 32,
    glassSaturation: 185, glassEdgeStrength: 34
  };
  const THEME_PRESETS = {
    aurora: { themeAccent:'#67cfe0', themeSecondary:'#c88f62', glassTint:'#17313b', glassEdge:'#a6dce5', glassGlow:'#54c9df', glassReflection:'#ffffff', glassOpacity:34, glassBlur:32, glassSaturation:185, glassEdgeStrength:34 },
    ember: { themeAccent:'#f0a36f', themeSecondary:'#e16e58', glassTint:'#39251f', glassEdge:'#f0bd91', glassGlow:'#ef8c58', glassReflection:'#fff0df', glassOpacity:38, glassBlur:30, glassSaturation:175, glassEdgeStrength:42 },
    lavender: { themeAccent:'#b7a4f5', themeSecondary:'#e5a6c8', glassTint:'#28243d', glassEdge:'#d1c6ff', glassGlow:'#a995f2', glassReflection:'#f5edff', glassOpacity:36, glassBlur:34, glassSaturation:195, glassEdgeStrength:38 },
    mint: { themeAccent:'#83d8b3', themeSecondary:'#a9d7cf', glassTint:'#18352f', glassEdge:'#b2e9d4', glassGlow:'#70d9b0', glassReflection:'#effff8', glassOpacity:32, glassBlur:30, glassSaturation:190, glassEdgeStrength:32 }
  };
  function hexRgb(hex) {
    const clean = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#67cfe0';
    return [1, 3, 5].map(i => parseInt(clean.slice(i, i + 2), 16)).join(', ');
  }
  function applyThemeStudio(settings) {
    const s = Object.assign({}, DEFAULT_THEME_STUDIO, settings || {});
    const root = document.documentElement;
    root.style.setProperty('--accent', s.themeAccent);
    root.style.setProperty('--accent-rgb', hexRgb(s.themeAccent));
    root.style.setProperty('--warm', s.themeSecondary);
    root.style.setProperty('--warm-rgb', hexRgb(s.themeSecondary));
    root.style.setProperty('--glass-tint', s.glassTint);
    root.style.setProperty('--glass-tint-rgb', hexRgb(s.glassTint));
    root.style.setProperty('--app-background', 'color-mix(in srgb, var(--bg) 78%, ' + s.glassTint + ')');
    root.style.setProperty('--app-surface', 'color-mix(in srgb, var(--bg) 48%, ' + s.glassTint + ')');
    root.style.setProperty('--app-surface-raised', 'color-mix(in srgb, var(--bg) 30%, ' + s.glassTint + ')');
    root.style.setProperty('--glass-edge', s.glassEdge);
    root.style.setProperty('--glass-edge-rgb', hexRgb(s.glassEdge));
    root.style.setProperty('--glass-glow', s.glassGlow);
    root.style.setProperty('--glass-glow-rgb', hexRgb(s.glassGlow));
    root.style.setProperty('--glass-reflection', s.glassReflection);
    root.style.setProperty('--glass-reflection-rgb', hexRgb(s.glassReflection));
    root.style.setProperty('--glass-opacity', Math.max(8, Math.min(72, Number(s.glassOpacity) || 34)) / 100);
    root.style.setProperty('--glass-blur', Math.max(8, Math.min(48, Number(s.glassBlur) || 32)) + 'px');
    root.style.setProperty('--glass-saturation', Math.max(100, Math.min(260, Number(s.glassSaturation) || 185)) + '%');
    root.style.setProperty('--glass-edge-strength', Math.max(5, Math.min(85, Number(s.glassEdgeStrength) || 34)) / 100);
  }
  function applySettings() {
    const s = Store.getSettings();
    document.documentElement.dataset.theme = s.theme;
    document.documentElement.dataset.accent = s.accent;
    applyThemeStudio(s);
    document.body.classList.toggle('glass', !!s.glass);
    const nowPlaying = $('npFull');
    if (nowPlaying) nowPlaying.classList.toggle('lyrics-glass', !!s.npGlass);
    updateAlbumBg();
    syncThemeToggle();
  }
  function saveThemeStudioFromControls() {
    const patch = {
      themeAccent: $('themeAccent').value,
      themeSecondary: $('themeSecondary').value,
      glassTint: $('glassTint').value,
      glassEdge: $('glassEdge').value,
      glassGlow: $('glassGlow').value,
      glassReflection: $('glassReflection').value,
      glassOpacity: Number($('glassOpacity').value),
      glassBlur: Number($('glassBlur').value),
      glassSaturation: Number($('glassSaturation').value),
      glassEdgeStrength: Number($('glassEdgeStrength').value)
    };
    Store.saveSettings(patch);
    applyThemeStudio(patch);
    ['themeAccent','themeSecondary','glassTint','glassEdge','glassGlow','glassReflection'].forEach(id => {
      const hex = $(id).value.toUpperCase();
      const field = $(id + 'Hex');
      if (field && field !== document.activeElement) field.value = hex;
    });
    $('glassOpacityValue').textContent = patch.glassOpacity + '%';
    $('glassBlurValue').textContent = patch.glassBlur + 'px';
    $('glassSaturationValue').textContent = patch.glassSaturation + '%';
    $('glassEdgeStrengthValue').textContent = patch.glassEdgeStrength + '%';
  }
  function loadThemeStudioControls(settings) {
    const s = Object.assign({}, DEFAULT_THEME_STUDIO, settings || {});
    Object.keys(DEFAULT_THEME_STUDIO).forEach(key => { $(key).value = s[key]; });
    $('glassOpacityValue').textContent = s.glassOpacity + '%';
    $('glassBlurValue').textContent = s.glassBlur + 'px';
    $('glassSaturationValue').textContent = s.glassSaturation + '%';
    $('glassEdgeStrengthValue').textContent = s.glassEdgeStrength + '%';
    ['themeAccent','themeSecondary','glassTint','glassEdge','glassGlow','glassReflection'].forEach(id => {
      $(id + 'Hex').value = s[id].toUpperCase();
    });
  }

  function updateAlbumBg() {
    const s = Store.getSettings();
    const url = state.currentTrack && state.currentTrack.thumbnail;
    Background.setArt(s.albumBg ? url : '');
  }

  function syncThemeToggle() {
    const light = document.documentElement.dataset.theme === 'light';
    const button = $('themeToggle');
    if (!button) return;
    button.textContent = light ? '☀ Light' : '☾ Dark';
    button.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    button.setAttribute('aria-pressed', String(light));
    button.title = light ? 'Light mode is active' : 'Dark mode is active';
  }
  $('themeToggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    Store.saveSettings({ theme: next, mobileTheme: next });
    applySettings();
    syncThemeToggle();
    document.querySelectorAll('[data-mobile-theme-choice]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.mobileThemeChoice === next));
    });
  });


  $('fullscreenBtn').addEventListener('click', () => {
    if (window.desktop) window.desktop.toggleFullscreen();
  });

  // ---------- Views ----------
  const sidebarNav = document.querySelector('.sidebar');
  sidebarNav?.addEventListener('click', event => {
    const btn = event.target.closest('.nav-btn[data-view]');
    if (!btn || !sidebarNav.contains(btn)) return;
    event.preventDefault();
    showView(btn.dataset.view);
  });
  $('brandHomeBtn')?.addEventListener('click', () => {
    showView('home');
    renderDiscovery();
    document.querySelector('.content')?.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  function setLibraryTab() {
    $('libraryPlaylistsPanel')?.classList.remove('hidden');
    $('libraryHistoryPanel')?.classList.remove('hidden');
    renderPlaylists();
    renderHistory();
  }

  function isMobileNavigation() {
    return document.documentElement.dataset.deviceLayout === 'mobile';
  }

  function showLibrarySection(section) {
    if (!isMobileNavigation()) return;
    document.querySelectorAll('.library-subtab').forEach(btn => btn.classList.toggle('active', btn.dataset.librarySection === section));
    const target = document.getElementById('view-' + section);
    if (target) document.querySelectorAll('.view').forEach(view => view.classList.toggle('active', view === target));
    document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
      const active = btn.dataset.view === 'playlists';
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
    document.documentElement.dataset.libraryOpen = 'true';
    document.querySelector('.content')?.scrollTo({top:0,behavior:'instant'});
    if (section === 'playlists') setLibraryTab();
    if (section === 'queue') renderQueue();
    if (section === 'insights') window.ResonaInsights?.render?.();
  }

  function showTogetherSection(section) {
    if (!isMobileNavigation()) return;
    document.querySelectorAll('.together-subtab').forEach(btn => btn.classList.toggle('active', btn.dataset.togetherSection === section));
    const target = document.getElementById(section === 'social' ? 'view-social' : 'view-rooms');
    if (target) document.querySelectorAll('.view').forEach(view => view.classList.toggle('active', view === target));
    document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
      const active = btn.classList.contains('mobile-nav-only') && btn.dataset.view === 'social';
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
    document.documentElement.dataset.libraryOpen = 'false';
    document.querySelector('.content')?.scrollTo({top:0,behavior:'instant'});
    if (section === 'rooms') window.ResonaRooms?.open?.();
    if (section === 'social') window.ResonaSocial?.open?.();
  }

  function showView(name) {
    if (name === 'history') name = 'playlists';
    if (isMobileNavigation()) {
      if (['playlists','queue','insights'].includes(name)) { showLibrarySection(name); return; }
      if (['rooms','social'].includes(name)) { showTogetherSection(name === 'social' ? 'social' : 'rooms'); return; }
    }
    const target = document.getElementById('view-' + name);
    if (!target) { console.warn('Resona navigation target missing:', name); return; }
    document.documentElement.dataset.libraryOpen = name === 'playlists' ? 'true' : 'false';
    document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
      const active = btn.dataset.view === name;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current','page');
      else btn.removeAttribute('aria-current');
    });
    document.querySelectorAll('.view').forEach(view => view.classList.toggle('active', view === target));
    document.querySelector('.content')?.scrollTo({top:0,behavior:'instant'});
    if (name === 'playlists') setLibraryTab();
    if (name === 'queue') renderQueue();
    if (name === 'rooms') window.ResonaRooms?.open?.();
    if (name === 'insights') window.ResonaInsights?.render?.();
    if (name === 'social') window.ResonaSocial?.open?.();
    if (name === 'search') renderResults();
    if (name === 'home') renderDiscovery();
  }

  document.addEventListener('click', event => {
    if (!isMobileNavigation()) return;
    const libraryTab = event.target.closest('[data-library-section]');
    if (libraryTab) { event.preventDefault(); showLibrarySection(libraryTab.dataset.librarySection); }
    const togetherTab = event.target.closest('[data-together-section]');
    if (togetherTab) { event.preventDefault(); showTogetherSection(togetherTab.dataset.togetherSection); }
  });

  // ---------- Shared API status ----------
  function updateQuotaBadge() {
    const badge = $('quotaBadge');
    if (badge) {
      badge.textContent = 'Shared search';
      badge.classList.remove('warn', 'out');
    }
    $('quotaWarning')?.classList.add('hidden');
  }

  function showBanner(text, kind) {
    const b = $('quotaWarning');
    b.textContent = text;
    b.className = 'banner' + (kind === 'error' ? ' error' : '');
  }

  // ---------- Search memory + discovery recommendation ----------
  const SEARCH_MEMORY_KEY = 'resona-search-memory-v1';
  function rememberSearchTracks(query, tracks) {
    if (!query || !tracks?.length) return;
    try {
      const old = JSON.parse(localStorage.getItem(SEARCH_MEMORY_KEY) || '[]');
      const entry = { query, at: Date.now(), tracks: tracks.slice(0, 12) };
      const next = [entry, ...old.filter(x => x.query.toLowerCase() !== query.toLowerCase())].slice(0, 12);
      localStorage.setItem(SEARCH_MEMORY_KEY, JSON.stringify(next));
    } catch (_) {}
  }
  function getDiscoveryPool() {
    try {
      return JSON.parse(localStorage.getItem(SEARCH_MEMORY_KEY) || '[]')
        .flatMap(x => x.tracks || [])
        .filter((track, i, all) => track?.id && all.findIndex(t => t.id === track.id) === i);
    } catch (_) { return []; }
  }
  function renderDiscovery() {
    const host = $('discoveryFeature');
    if (!host) return;
    const history = Store.getHistory();
    const current = state.currentTrack || history[0] || null;
    if (!current) {
      host.innerHTML = '<div class="discovery-placeholder"><span class="placeholder-orbit">♫</span><div><strong>Nothing playing just yet.</strong><p>Play a track and your listening session will appear here.</p></div></div>';
      return;
    }
    const queueTracks = state.queue.slice(Math.max(state.currentIndex + 1, 0), state.currentIndex + 4);
    const upNext = queueTracks.length ? queueTracks : history.filter(t => t.id !== current.id).slice(0, 3);
    host.replaceChildren();
    const art = document.createElement('img');
    art.className = 'discovery-art';
    art.src = current.thumbnail || '';
    art.alt = '';
    const copy = document.createElement('div');
    copy.className = 'discovery-copy';
    const tag = document.createElement('span');
    tag.className = 'discovery-tag';
    tag.textContent = 'PICK UP WHERE YOU LEFT OFF';
    const title = document.createElement('h2');
    title.textContent = current.title || 'Your recent track';
    const artist = document.createElement('p');
    artist.textContent = current.artist || 'Unknown artist';
    const actions = document.createElement('div');
    actions.className = 'discovery-actions';
    actions.append(
      button('▶ Continue playing', () => {
        const idx = state.queue.findIndex(t => t.id === current.id);
        if (idx >= 0) playQueueIndex(idx);
        else playFromList([current], current);
      }, 'btn primary'),
      button('↻ Remix', remixDiscoveries, 'btn ghost')
    );
    copy.append(tag, title, artist, actions);
    const next = document.createElement('aside');
    next.className = 'continue-next';
    const nextTitle = document.createElement('strong');
    nextTitle.textContent = 'Up next for you';
    next.append(nextTitle);
    if (!upNext.length) {
      const note = document.createElement('p');
      note.className = 'continue-empty';
      note.textContent = 'Your next tracks will show up here.';
      next.append(note);
    } else {
      upNext.forEach(track => {
        const row = document.createElement('button');
        row.className = 'continue-next-row';
        row.type = 'button';
        const thumb = document.createElement('img');
        thumb.src = track.thumbnail || '';
        thumb.alt = '';
        const details = document.createElement('span');
        const name = document.createElement('b');
        name.textContent = track.title || 'Untitled';
        const by = document.createElement('small');
        by.textContent = track.artist || 'Unknown artist';
        details.append(name, by);
        row.append(thumb, details);
        row.addEventListener('click', () => {
          const idx = state.queue.findIndex(t => t.id === track.id);
          if (idx >= 0) playQueueIndex(idx);
          else playFromList(upNext, track);
        });
        next.append(row);
      });
    }
    host.append(art, copy, next);
  }

  function remixDiscoveries() {
    const pool = getDiscoveryPool();
    if (pool.length < 2) {
      flashStatus('Search for a few tracks first, then Remix your discoveries.');
      return;
    }
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    state.queue = shuffled;
    saveQueue();
    renderQueue();
    playQueueIndex(0);
    flashStatus('Your discoveries have been remixed.');
  }
  $('remixBtn')?.addEventListener('click', remixDiscoveries);

  async function extendRadioQueue() {
    if (!state.radioActive || state.radioLoading) return;
    state.radioLoading = true;
    try {
      const seed = state.currentTrack || Store.getHistory()[0] || null;
      if (!seed) { state.radioActive = false; return; }
      const found = await ResonaRadio.discover(seed, Store.getHistory(), Store.getLibrary(), getDiscoveryPool());
      const existing = new Set(state.queue.map(track => track.id));
      const fresh = found.filter(track => !existing.has(track.id));
      if (fresh.length) {
        state.queue = state.queue.concat(fresh);
        saveQueue();
        renderQueue();
        flashStatus('Radio added ' + fresh.length + ' fresh tracks.');
        if (state.currentIndex + 1 >= state.queue.length - fresh.length) playQueueIndex(state.currentIndex + 1);
      } else if (state.queue.length <= state.currentIndex + 1) {
        state.radioActive = false;
        const label = $('radioBtn')?.querySelector('strong');
        if (label) label.textContent = 'Start radio';
        flashStatus('Radio has run out of new matches. Try another seed track.');
      }
    } catch (error) {
      flashStatus('Radio could not find more tracks: ' + error.message);
    } finally {
      state.radioLoading = false;
    }
  }

  async function startRadio() {
    if (state.radioActive) {
      state.radioActive = false;
      const label = $('radioBtn')?.querySelector('strong');
      if (label) label.textContent = 'Start radio';
      flashStatus('Personalised radio stopped. Your current queue is still available.');
      return;
    }
    const history = Store.getHistory();
    const seed = state.currentTrack || history[0] || null;
    if (!seed) { flashStatus('Play or search for a track first to start a personalised radio.'); return; }
    state.radioActive = true;
    const label = $('radioBtn')?.querySelector('strong');
    if (label) label.textContent = 'Stop radio';
    state.radioLoading = true;
    flashStatus('Building your radio from your listening history…');
    try {
      const found = await ResonaRadio.discover(seed, history, Store.getLibrary(), getDiscoveryPool());
      if (!found.length) {
        state.radioActive = false;
        const label = $('radioBtn')?.querySelector('strong');
        if (label) label.textContent = 'Start radio';
        flashStatus('Not enough matching tracks yet. Save or play a few more songs.');
        return;
      }
      state.queue = found;
      state.currentIndex = -1;
      if (!state.currentTrack) state.queue.unshift(seed);
      saveQueue();
      renderQueue();
      playNext();
      flashStatus('Your personalised radio is on. New tracks will be added as the queue runs low.');
    } catch (error) {
      state.radioActive = false;
      const label = $('radioBtn')?.querySelector('strong');
      if (label) label.textContent = 'Start radio';
      flashStatus('Could not start radio: ' + error.message);
    } finally {
      state.radioLoading = false;
    }
  }
  $('radioBtn')?.addEventListener('click', () => void startRadio());

  // ---------- Search (Enter only, cached, quota-aware) ----------
  const officialOnlyToggle = $('officialOnlyToggle');
  officialOnlyToggle.checked = localStorage.getItem('deepflow-official-only') !== 'false';
  officialOnlyToggle.addEventListener('change', () => {
    localStorage.setItem('deepflow-official-only', String(officialOnlyToggle.checked));
    renderResults();
    if (state.searchSource !== 'youtube') {
      $('searchStatus').textContent = 'Official-only filtering applies to YouTube. Other providers show their catalogue results as supplied.';
      return;
    }
    if (state.isSearch) {
      const count = state.results.length;
      $('searchStatus').textContent = officialOnlyToggle.checked
        ? (count ? `Showing ${count} likely official music result(s).` : 'No likely official upload found. Turn off Official only to see all results.')
        : `Showing all ${count} search result(s).`;
    }
  });

  $('searchSourceSelect').addEventListener('change', (event) => {
    const source = event.target.value;
    if (!['youtube', 'audius'].includes(source) || source === state.searchSource) return;
    state.searchSource = source;
    officialOnlyToggle.disabled = source !== 'youtube';
    officialOnlyToggle.closest('.official-filter')?.classList.toggle('source-filter-disabled', source !== 'youtube');
    const query = $('searchInput').value.trim();
    if (query.length >= 3) runSearch(query, true);
    else {
      state.rawResults = [];
      state.results = [];
      state.isSearch = false;
      $('results').replaceChildren();
      $('searchStatus').textContent = source === 'audius'
        ? 'Search Audius for independent artists and tracks.'
        : 'Search YouTube for music videos and official audio.';
    }
  });

  $('searchInput').addEventListener('input', (e) => {
    const q = e.target.value.trim();
    if (!q) {
      showHome();
      return;
    }
    $('searchStatus').textContent = 'Press Enter to search.';
  });

  $('searchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = e.target.value.trim();
      if (q.length < 3) {
        $('searchStatus').textContent = 'Type at least 3 characters, then press Enter.';
        return;
      }
      runSearch(q, true);
    }
  });

  // ---------- Home: popular music (1 quota unit, cached 24 hours) ----------
  async function showHome() {
    renderDiscovery();
    state.searchRequestId++;
    state.searchSource = 'youtube';
    $('searchSourceSelect').value = 'youtube';
    officialOnlyToggle.disabled = false;
    officialOnlyToggle.closest('.official-filter')?.classList.remove('source-filter-disabled');
    showView('home');
    const region = Store.getSettings().popularRegion || 'US';
    const cacheKey = 'popular:' + region;
    const cached = Store.getCachedSearch(cacheKey);
    if (Array.isArray(cached) && cached.length) {
      state.rawResults = cached;
      rememberSearchTracks('popular:' + region, cached);
      state.isSearch = false;
      renderResults();
      return;
    }

    let results = [];
    let youtubeError = null;
    try {
      results = await YouTubeAPI.fetchPopular(region);
    } catch (err) {
      youtubeError = err;
    }

    // YouTube's most-popular chart can return an empty list or be unavailable
    // for some regions/categories. Use Audius trending as a real catalogue
    // fallback so a first-time visitor still gets playable recommendations.
    if (!Array.isArray(results) || !results.length) {
      try {
        results = await AudiusAPI.getTrending(50);
      } catch (fallbackError) {
        results = [];
        $('searchStatus').textContent = 'Could not load music recommendations: ' +
          (youtubeError?.message || fallbackError?.message || 'Music services are temporarily unavailable.');
      }
    }

    if (results.length) {
      Store.setCachedSearch(cacheKey, results);
      rememberSearchTracks('popular:' + region, results);
    }
    state.rawResults = results;
    state.isSearch = false;
    renderResults();
    updateQuotaBadge();
  }

  async function runSearch(query, force = false) {
    if (query === state.lastQuery && !force) return;
    state.lastQuery = query;
    Store.addRecentSearch(query, state.searchSource);
    window.dispatchEvent(new Event('resona:search-history-changed'));
    const requestId = ++state.searchRequestId;
    showView('search');

    const source = state.searchSource;
    const cacheKey = source === 'youtube' ? query : source + ':' + query;
    const cached = Store.getCachedSearch(cacheKey);
    if (cached) {
      state.rawResults = cached;
      if (source === 'youtube') rememberSearchTracks(query, cached);
      state.isSearch = true;
      renderResults();
      $('searchStatus').textContent = source === 'audius'
        ? (state.results.length ? `Showing ${state.results.length} Audius result(s) for "${query}".` : `No Audius results for "${query}".`)
        : (officialOnlyToggle.checked
          ? (state.results.length ? `Showing ${state.results.length} likely official cached result(s) for "${query}".` : 'No likely official upload found. Turn off Official only to see all results.')
          : `Showing all ${state.results.length} cached results for "${query}".`);
      return;
    }

    $('searchStatus').textContent = source === 'audius'
      ? `Searching Audius for "${query}"…`
      : `Searching YouTube for "${query}"…`;
    try {
      const results = source === 'audius'
        ? await AudiusAPI.search(query)
        : await YouTubeAPI.search(query);
      if (requestId !== state.searchRequestId || source !== state.searchSource) return;
      Store.setCachedSearch(cacheKey, results);
      if (source === 'youtube') rememberSearchTracks(query, results);
      state.rawResults = results;
      state.isSearch = true;
      renderResults();
      $('searchStatus').textContent = source === 'audius'
        ? (results.length ? `Showing ${results.length} Audius result(s) for "${query}". EQ is available when the stream permits browser processing.` : `No Audius results for "${query}".`)
        : (officialOnlyToggle.checked
          ? (state.results.length ? `Showing ${state.results.length} likely official result(s) for "${query}".` : 'No likely official upload found. Turn off Official only to see all results.')
          : (results.length ? `Showing all ${results.length} results for "${query}".` : `No results for "${query}".`));
    } catch (err) {
      if (requestId !== state.searchRequestId || source !== state.searchSource) return;
      $('searchStatus').textContent = (source === 'audius' ? 'Audius search failed: ' : 'YouTube search failed: ') + err.message;
    }
    updateQuotaBadge();
  }

  // ---------- Track rendering ----------
  function trackRow(track, opts = {}) {
    const row = document.createElement('div');
    row.className = 'track';
    if (state.currentTrack && state.currentTrack.id === track.id) row.classList.add('playing');

    const img = document.createElement('img');
    img.src = track.thumbnail || '';
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';

    const info = document.createElement('div');
    info.className = 'track-info';
    const copy = document.createElement('div');
    copy.className = 'track-copy';
    const titleViewport = document.createElement('div');
    titleViewport.className = 'track-title-viewport';
    const t = document.createElement('span');
    t.className = 'track-title';
    t.textContent = track.title;
    t.title = track.title;
    titleViewport.append(t);
    const a = document.createElement('div');
    a.className = 'track-artist';
    a.textContent = track.artist + (track.source === 'audius' ? ' · Audius' : '');
    copy.append(titleViewport, a);

    // Use metadata only when the provider actually supplies it.
    const meta = document.createElement('div');
    meta.className = 'track-meta';
    const metaDetails = document.createElement('div');
    metaDetails.className = 'track-meta-details';
    const albumName = track.album || track.albumTitle || track.releaseTitle || '';
    const releaseYear = track.releaseYear || track.year || '';
    if (albumName || releaseYear) {
      const album = document.createElement('span');
      album.className = 'track-album';
      album.textContent = [albumName, releaseYear].filter(Boolean).join(' · ');
      album.title = album.textContent;
      metaDetails.append(album);
    }
    const rawDuration = track.duration ?? track.durationSeconds ?? track.duration_seconds;
    let durationText = '';
    if (typeof rawDuration === 'string' && /^\d{1,2}:\d{2}(?::\d{2})?$/.test(rawDuration.trim())) {
      durationText = rawDuration.trim();
    } else if (Number.isFinite(Number(rawDuration)) && rawDuration !== null && rawDuration !== '') {
      const seconds = Math.max(0, Math.floor(Number(rawDuration)));
      durationText = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    }
    if (durationText) {
      const duration = document.createElement('span');
      duration.className = 'track-duration';
      duration.textContent = durationText;
      metaDetails.append(duration);
    }
    const sonic = document.createElement('div');
    sonic.className = 'track-sonic';
    sonic.setAttribute('aria-hidden', 'true');
    sonic.innerHTML = '<span></span><span></span><span></span><i></i>';

    const waveform = document.createElement('div');
    waveform.className = 'track-waveform';
    waveform.setAttribute('aria-hidden', 'true');
    // A stable per-track seed gives every song its own waveform without audio analysis or API calls.
    const waveformSeed = String(track.id || track.title || track.artist || 'resona')
      .split('').reduce((hash, char) => ((hash * 31) + char.charCodeAt(0)) >>> 0, 2166136261);
    let waveState = waveformSeed || 1;
    for (let barIndex = 0; barIndex < 24; barIndex++) {
      waveState = (waveState * 1664525 + 1013904223) >>> 0;
      const height = 5 + (waveState % 15);
      const bar = document.createElement('i');
      bar.style.setProperty('--wave-height', height + 'px');
      bar.style.setProperty('--wave-speed', (760 + (waveState % 720)) + 'ms');
      bar.style.animationDelay = '-' + (waveState % 1100) + 'ms';
      waveform.append(bar);
    }
    meta.append(metaDetails, sonic, waveform);

    const actions = document.createElement('div');
    actions.className = 'track-actions';

    if (opts.moveable) {
      const move = document.createElement('div');
      move.className = 'move-btns';
      move.append(
        button('▲', () => opts.moveable(-1), 'btn'),
        button('▼', () => opts.moveable(1), 'btn')
      );
      actions.append(move);
    }

    const startTrack = () => {
      if (track.source === 'local-audio') {
        $('audioToolsDialog').classList.remove('hidden');
        $('audioToolsDialog').setAttribute('aria-hidden', 'false');
        $('audioToolsStatus').textContent = 'Choose the original file again to play this local track.';
        $('audioFileInput').click();
      } else {
        playFromList(opts.list || [track], track);
      }
    };
    actions.append(
      button('▶', startTrack, 'btn small primary track-play-btn')
    );

    const moreWrap = document.createElement('div');
    moreWrap.className = 'track-more-wrap';
    const moreButton = button('⋯', () => {}, 'btn small track-more-btn');
    moreButton.setAttribute('aria-label', 'More song actions');
    moreButton.setAttribute('aria-expanded', 'false');
    const moreMenu = document.createElement('div');
    moreMenu.className = 'track-more-menu';
    moreMenu.setAttribute('role', 'menu');

    const closeMenu = () => {
      moreMenu.remove();
      moreButton.setAttribute('aria-expanded', 'false');
      if (window.__resonaActiveTrackMenu === moreMenu) {
        window.__resonaActiveTrackMenu = null;
        window.__resonaActiveTrackMenuButton = null;
      }
    };
    const addQueueButton = button('Add to queue', () => {
      addToQueue(track);
      closeMenu();
    }, 'track-more-item');
    addQueueButton.setAttribute('role', 'menuitem');
    const playlistButton = button('Add to playlist', () => {
      closeMenu();
      openPicker(track);
    }, 'track-more-item');
    playlistButton.setAttribute('role', 'menuitem');
    moreMenu.append(addQueueButton, playlistButton);
    if (track.source === 'audius' && track.isDownloadable && track.downloadUrl) {
      const downloadButton = button('Download (creator enabled)', () => {
        window.open(track.downloadUrl, '_blank', 'noopener,noreferrer');
        closeMenu();
      }, 'track-more-item');
      downloadButton.setAttribute('role', 'menuitem');
      moreMenu.append(downloadButton);
    }
    if (window.ResonaRooms?.isActive()) {
      const suggestButton = button('Suggest to room', () => {
        closeMenu();
        window.ResonaRooms.suggestTrack(track);
      }, 'track-more-item');
      suggestButton.setAttribute('role', 'menuitem');
      moreMenu.append(suggestButton);
    }

    moreButton.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (window.__resonaActiveTrackMenu === moreMenu) {
        closeMenu();
        return;
      }
      document.querySelectorAll('.track-more-menu').forEach(menu => menu.remove());
      document.querySelectorAll('.track-more-btn[aria-expanded="true"]').forEach(btn => btn.setAttribute('aria-expanded', 'false'));

      // Render the menu at document level so song rows and scroll containers cannot clip it.
      document.body.appendChild(moreMenu);
      window.__resonaActiveTrackMenu = moreMenu;
      window.__resonaActiveTrackMenuButton = moreButton;
      moreButton.setAttribute('aria-expanded', 'true');
      const rect = moreButton.getBoundingClientRect();
      const gap = 7;
      const menuHeight = moreMenu.offsetHeight || 96;
      const availableLeft = Math.max(1, rect.left - gap - 8);
      const menuWidth = Math.min(180, availableLeft);
      const left = rect.left - gap - menuWidth;
      const top = Math.max(8, Math.min(window.innerHeight - menuHeight - 8, rect.top - 2));
      moreMenu.style.width = menuWidth + 'px';
      moreMenu.style.minWidth = menuWidth + 'px';
      moreMenu.style.left = left + 'px';
      moreMenu.style.top = top + 'px';
      moreMenu.style.visibility = 'visible';
    });
    moreMenu.addEventListener('click', event => event.stopPropagation());
    if (!window.__resonaTrackMenuDismissBound) {
      window.__resonaTrackMenuDismissBound = true;
      document.addEventListener('pointerdown', event => {
        const menu = window.__resonaActiveTrackMenu;
        const trigger = window.__resonaActiveTrackMenuButton;
        if (menu && !menu.contains(event.target) && !trigger?.contains(event.target)) {
          menu.remove();
          trigger?.setAttribute('aria-expanded', 'false');
          window.__resonaActiveTrackMenu = null;
          window.__resonaActiveTrackMenuButton = null;
        }
      });
      const dismissTrackMenu = () => {
        const menu = window.__resonaActiveTrackMenu;
        const trigger = window.__resonaActiveTrackMenuButton;
        if (!menu) return;
        menu.remove();
        trigger?.setAttribute('aria-expanded', 'false');
        window.__resonaActiveTrackMenu = null;
        window.__resonaActiveTrackMenuButton = null;
      };
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') dismissTrackMenu();
      });
      window.addEventListener('resize', dismissTrackMenu);
      window.addEventListener('scroll', dismissTrackMenu, true);
    }
    moreWrap.append(moreButton);
    actions.append(moreWrap);
    if (opts.removable) {
      actions.append(button('Remove', () => opts.removable(track), 'btn small danger'));
    }

    const orbit = document.createElement('div');
    orbit.className = 'track-solar-system';
    orbit.setAttribute('aria-hidden', 'true');
    orbit.innerHTML = '<span class="solar-sun"></span><i class="solar-orbit orbit-one"><b></b></i><i class="solar-orbit orbit-two"><b></b></i><i class="solar-orbit orbit-three"><b></b></i>';
    copy.prepend(orbit);
    info.append(copy, meta, actions);
    row.append(img, info);
    row.addEventListener('click', event => {
      if (event.target.closest('button,a,input,select,textarea')) return;
      startTrack();
    });
    row.style.cursor = 'pointer';
    requestAnimationFrame(() => {
      if (t.scrollWidth > titleViewport.clientWidth + 3) {
        titleViewport.style.setProperty('--title-overflow', (t.scrollWidth - titleViewport.clientWidth) + 'px');
        titleViewport.classList.add('is-overflowing');
      }
    });
    return row;
  }

  function button(label, onClick, cls) {
    const b = document.createElement('button');
    b.className = cls || 'btn small';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function emptyNote(text) {
    const d = document.createElement('div');
    d.className = 'empty';
    d.textContent = text;
    return d;
  }

  function officialMatchScore(track, query) {
    const title = String(track.title || '').toLowerCase();
    const channel = String(track.artist || '').toLowerCase();
    const excluded = /\b(lyrics?|lyric video|cover|karaoke|nightcore|slowed|reverb|sped up|speed up|8d audio|bass boosted|reaction|shorts?|fan edit|非公式)\b/i;
    if (excluded.test(title)) return -1;

    let score = 0;
    if (/\b(vevo|topic|official|records?|recordings|music|entertainment)\b/i.test(channel)) score += 4;
    if (/\b(vevo|official)\b/i.test(title)) score += 3;
    if (/\b(official audio|official video|music video)\b/i.test(title)) score += 2;
    if (channel && title.includes(channel.replace(/\s*[-–]?\s*topic$/, '').trim())) score += 2;

    const ignored = new Set(['official', 'audio', 'video', 'music', 'song', 'songs', 'the', 'and', 'for', 'from']);
    const queryWords = String(query || '').toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length > 2 && !ignored.has(word));
    if (queryWords.some(word => channel.includes(word))) score += 2;
    return score;
  }

  function getOfficialResults() {
    return state.rawResults
      .map(track => ({ track, score: officialMatchScore(track, state.lastQuery) }))
      .filter(item => item.score >= 2)
      .sort((a, b) => b.score - a.score)
      .map(item => item.track);
  }

  function renderHomeShelves() {
    const host = $('homeShelves');
    if (!host) return;
    host.replaceChildren();
    const popular = state.rawResults.slice();
    const history = Store.getHistory().slice(0, 9);
    if (!popular.length && !history.length) {
      host.append(emptyNote('Popular picks will appear here when music loads.'));
      return;
    }
    const shuffle = (items, seed) => {
      const copy = items.slice();
      let value = seed >>> 0;
      for (let i = copy.length - 1; i > 0; i--) {
        value = (value * 1664525 + 1013904223) >>> 0;
        const j = value % (i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };
    const unique = items => {
      const seen = new Set();
      return items.filter(track => {
        const key = track.id || track.title;
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    };
    const sections = [];
    if (history.length) sections.push({ title:'Pick up where you left off', subtitle:'Your recent rotation', tracks:history.slice(0,6) });
    if (popular.length) {
      // Split one shuffled catalogue into non-overlapping shelves. Rotating the same
      // array made "Popular" and "Your next repeat" show many of the same songs.
      const recentIds = new Set(history.map(track => track.id).filter(Boolean));
      const mixed = shuffle(unique(popular).filter(track => !recentIds.has(track.id)), Date.now() >>> 4);
      const fresh = mixed.slice(0,4);
      const trending = mixed.slice(4,8);
      const nextRepeat = mixed.slice(8,16);
      if (fresh.length) sections.push({ title:'Fresh finds', subtitle:'A few tracks worth a listen', tracks:fresh });
      if (trending.length) sections.push({ title:'Popular right now', subtitle:'Trending picks from your region', tracks:trending });
      if (nextRepeat.length) sections.push({ title:'Your next repeat', subtitle:'More tracks picked from the catalogue', tracks:nextRepeat });
    }
    sections.forEach(section => {
      if (!section.tracks.length) return;
      const shelf = document.createElement('section');
      shelf.className = 'home-shelf';
      const heading = document.createElement('div');
      heading.className = 'home-shelf-heading';
      const labels = document.createElement('div');
      const title = document.createElement('h2');
      title.textContent = section.title;
      const subtitle = document.createElement('p');
      subtitle.textContent = section.subtitle;
      labels.append(title, subtitle);
      const playAll = button('▶ Play all', () => playFromList(section.tracks, section.tracks[0]), 'btn small ghost');
      heading.append(labels, playAll);
      const grid = document.createElement('div');
      grid.className = 'track-list home-track-grid';
      section.tracks.forEach(track => grid.append(trackRow(track, { list:section.tracks })));
      shelf.append(heading, grid);
      host.append(shelf);
    });
  }

  function renderMobileHomeShelves() {
    const host = $('mobileHomeShelves');
    if (!host) return;
    host.replaceChildren();
    const unique = items => {
      const seen = new Set();
      return (items || []).filter(track => {
        const key = track?.id || track?.title;
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    };
    const history = unique(Store.getHistory()).slice(0, 8);
    const historyIds = new Set(history.map(track => track.id).filter(Boolean));
    // Keep recommendation shelves separate from recent plays, then partition the
    // shuffled catalogue so each shelf gets its own songs instead of rotated repeats.
    const catalogue = unique([
      ...state.rawResults,
      ...getDiscoveryPool()
    ]).filter(track => !historyIds.has(track.id));
    const shuffled = items => {
      const copy = items.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const n = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[n]] = [copy[n], copy[i]];
      }
      return copy;
    };
    const mixed = shuffled(catalogue);
    // Keep eight tracks in Your Next Repeat and retain a separate compact
    // two-column Songs for You shelf when the catalogue has enough tracks.
    const sections = [
      { title:'Your Frequent Plays', tracks:history, style:'mobile-frequent-shelf' },
      { title:'Fresh finds', tracks:mixed.slice(0,4), style:'mobile-cover-shelf' },
      { title:'Popular right now', tracks:mixed.slice(4,8), style:'mobile-cover-shelf' },
      { title:'Your next repeat', tracks:mixed.slice(8,16), style:'mobile-cover-shelf' },
      { title:'Songs for You', tracks:mixed.slice(16,24), style:'mobile-songs-shelf' }
    ];
    const recommendationSections = sections.filter(section => section.title === 'Your Frequent Plays' || section.tracks.length);
    if (!catalogue.length && !history.length) {
      const note = document.createElement('p');
      note.className = 'mobile-shelf-empty';
      note.textContent = 'Recommendations are temporarily unavailable. Try refreshing in a moment.';
      host.append(note);
      return;
    }
    recommendationSections.forEach(section => {
      const shelf = document.createElement('section');
      shelf.className = 'mobile-home-shelf ' + section.style;
      const heading = document.createElement('div');
      heading.className = 'mobile-shelf-heading';
      const title = document.createElement('h2');
      title.textContent = section.title;
      const rule = document.createElement('span');
      rule.className = 'mobile-shelf-rule';
      heading.append(title, rule);
      const list = document.createElement('div');
      list.className = 'mobile-track-list';
      if (section.tracks.length) {
        section.tracks.forEach(track => list.append(trackRow(track, { list:section.tracks })));
      } else {
        const note = document.createElement('p');
        note.className = 'mobile-shelf-empty';
        note.textContent = section.title === 'Your Frequent Plays'
          ? 'Play a few tracks and they will appear here.'
          : 'Music recommendations will appear here once tracks load.';
        list.append(note);
      }
      shelf.append(heading, list);
      host.append(shelf);
    });
  }

  function renderResults() {
    const box = $('results');
    box.replaceChildren();
    const home = !state.isSearch && state.searchSource === 'youtube';
    $('homeShelves')?.classList.toggle('hidden', !home);
    $('discoveryFeature')?.closest('.discovery-shell')?.classList.toggle('hidden', !home);
    document.querySelector('.search-provider-row')?.classList.toggle('hidden', home);
    document.querySelector('.search-filter-bar')?.classList.toggle('hidden', home);
    box.classList.toggle('hidden', home);
    state.results = state.isSearch && state.searchSource === 'youtube' && officialOnlyToggle.checked
      ? getOfficialResults()
      : state.rawResults.slice();
    if (home) {
      renderHomeShelves();
      renderMobileHomeShelves();
      return;
    }
    state.results.forEach(track => box.append(trackRow(track, { list:state.results })));
  }

  function renderHistory() {
    const box = $('historyList');
    box.replaceChildren();
    const list = Store.getHistory();
    if (!list.length) return box.append(emptyNote('Nothing played yet.'));
    list.forEach(track => box.append(trackRow(track, { list })));
  }

  $('clearHistoryBtn').addEventListener('click', () => {
    if (confirm('Clear your play history?')) {
      Store.clearHistory();
      renderHistory();
    }
  });

  function renderPlaylists() {
    const c = $('playlistsContainer');
    c.replaceChildren();
    const pls = Store.getPlaylists();
    if (!window.__resonaPlaylistMenusBound) {
      window.__resonaPlaylistMenusBound = true;
      document.addEventListener('pointerdown', event => {
        if (event.target.closest('.playlist-menu-wrap')) return;
        document.querySelectorAll('.playlist-actions-menu').forEach(menu => { menu.hidden = true; });
        document.querySelectorAll('.playlist-menu-button[aria-expanded="true"]').forEach(btn => btn.setAttribute('aria-expanded', 'false'));
      });
      document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        document.querySelectorAll('.playlist-actions-menu').forEach(menu => { menu.hidden = true; });
        document.querySelectorAll('.playlist-menu-button[aria-expanded="true"]').forEach(btn => btn.setAttribute('aria-expanded', 'false'));
      });
    }
    if (!pls.length) return c.append(emptyNote('No playlists yet. Create your first playlist above.'));

    pls.forEach(pl => {
      const card = document.createElement('div');
      card.className = 'playlist-card';

      const head = document.createElement('div');
      head.className = 'playlist-head';
      const cover = document.createElement('img');
      cover.className = 'playlist-cover';
      cover.alt = '';
      const coverUrl = pl.cover || pl.tracks?.[0]?.thumbnail || '';
      if (coverUrl) cover.src = coverUrl;
      else cover.classList.add('is-empty');
      const heading = document.createElement('div');
      heading.className = 'playlist-heading';
      const h = document.createElement('h3');
      h.textContent = pl.name;
      const count = document.createElement('span');
      count.className = 'playlist-track-count';
      count.textContent = `${pl.tracks.length} ${pl.tracks.length === 1 ? 'song' : 'songs'}`;
      heading.append(h, count);

      const acts = document.createElement('div');
      acts.className = 'playlist-card-actions';
      acts.append(
        button('▶ Play all', () => pl.tracks.length && playFromList(pl.tracks, pl.tracks[0]), 'btn small primary'),
        button('Queue all', () => { pl.tracks.forEach(t => addToQueue(t, true)); renderQueue(); }, 'btn small')
      );

      const menuWrap = document.createElement('div');
      menuWrap.className = 'playlist-menu-wrap';
      const menuButton = button('⋯', () => {
        const opening = menu.hidden;
        document.querySelectorAll('.playlist-actions-menu').forEach(m => { m.hidden = true; });
        menu.hidden = !opening;
        menuButton.setAttribute('aria-expanded', String(opening));
      }, 'btn small playlist-menu-button');
      menuButton.setAttribute('aria-label', 'Playlist options');
      menuButton.setAttribute('aria-expanded', 'false');
      const menu = document.createElement('div');
      menu.className = 'playlist-actions-menu';
      menu.hidden = true;
      menu.append(
        button('Rename playlist', () => {
          const name = prompt('New name for playlist:', pl.name);
          if (name && name.trim()) { Store.renamePlaylist(pl.id, name); renderPlaylists(); }
        }, 'playlist-menu-item'),
        button('Change cover', () => coverInput.click(), 'playlist-menu-item'),
        button('Delete playlist', () => {
          if (confirm(`Delete playlist "${pl.name}"? Saved tracks in your library are not affected.`)) {
            Store.deletePlaylist(pl.id);
            renderPlaylists();
          }
        }, 'playlist-menu-item danger')
      );
      menu.addEventListener('click', event => event.stopPropagation());
      menuWrap.append(menuButton, menu);
      const coverInput = document.createElement('input');
      coverInput.type = 'file';
      coverInput.accept = 'image/*';
      coverInput.hidden = true;
      coverInput.addEventListener('change', () => {
        const file = coverInput.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          flashStatus('Choose an image file for the playlist cover.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const image = new Image();
          image.onload = () => {
            const canvas = document.createElement('canvas');
            const size = 500;
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            const scale = Math.max(size / image.width, size / image.height);
            const sw = size / scale, sh = size / scale;
            ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, 0, 0, size, size);
            Store.setPlaylistCover(pl.id, canvas.toDataURL('image/jpeg', 0.82));
            renderPlaylists();
          };
          image.onerror = () => flashStatus('That image could not be opened. Try another one.');
          image.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
      menuWrap.append(coverInput);
      acts.append(menuWrap);
      head.append(cover, heading, acts);
      card.append(head);

      const list = document.createElement('div');
      list.className = 'track-list';
      if (!pl.tracks.length) list.append(emptyNote('Empty. Use "Add to playlist" on any track.'));
      pl.tracks.forEach(track => list.append(trackRow(track, {
        list: pl.tracks,
        removable: () => { Store.removeFromPlaylist(pl.id, track.id); renderPlaylists(); }
      })));
      card.append(list);
      c.append(card);
    });
  }
  $('createPlaylistBtn').addEventListener('click', () => {
    const input = $('newPlaylistName');
    if (!input.value.trim()) return;
    Store.createPlaylist(input.value);
    input.value = '';
    renderPlaylists();
  });

  // ---------- Playlist picker ----------
  function openPicker(track) {
    state.pickerTrack = track;
    const list = $('pickerList');
    list.replaceChildren();
    const pls = Store.getPlaylists();

    const createPanel = document.createElement('div');
    createPanel.className = 'picker-create-panel';
    const createInput = document.createElement('input');
    createInput.type = 'text';
    createInput.maxLength = 48;
    createInput.placeholder = 'New playlist name';
    createInput.setAttribute('aria-label', 'New playlist name');
    const createButton = button('Create playlist', () => {
      const name = createInput.value.trim();
      if (!name) {
        createInput.focus();
        return;
      }
      const created = Store.createPlaylist(name);
      if (track) Store.addToPlaylist(created.id, track);
      $('pickerDialog').classList.add('hidden');
      renderPlaylists();
      flashStatus(`Created "${created.name}" and added the song.`);
    }, 'btn primary');
    createInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') createButton.click();
    });
    createPanel.append(createInput, createButton);

    if (!pls.length) {
      const note = document.createElement('p');
      note.className = 'picker-empty-note';
      note.textContent = 'You do not have any playlists yet. Create one here and this song will be added automatically.';
      list.append(note, createPanel);
    } else {
      const note = document.createElement('p');
      note.className = 'picker-empty-note';
      note.textContent = 'Choose a playlist, or make a new one.';
      list.append(note);
      pls.forEach(pl => {
        list.append(button(`${pl.name} · ${pl.tracks.length} songs`, () => {
          Store.addToPlaylist(pl.id, track);
          $('pickerDialog').classList.add('hidden');
          renderPlaylists();
          flashStatus(`Added "${track.title}" to "${pl.name}".`);
        }, 'btn ghost picker-playlist-option'));
      });
      list.append(createPanel);
    }
    $('pickerDialog').classList.remove('hidden');
    $('pickerDialog').setAttribute('aria-hidden', 'false');
    if (!pls.length) requestAnimationFrame(() => createInput.focus());
  }
  $('pickerClose').addEventListener('click', () => $('pickerDialog').classList.add('hidden'));

  // ---------- Queue ----------
  function saveQueue() {
    Store.setQueue(state.queue);
    $('queueCount').textContent = state.queue.length;
  }

  function addToQueue(track, silent) {
    if (!track || !track.id) return;
    state.queue.push(track);
    saveQueue();
    if (!silent) flashStatus(`Added "${track.title}" to the queue.`);
    if (state.currentIndex === -1 && !state.currentTrack) playQueueIndex(0);
  }

  function playFromList(list, track) {
    const start = list.findIndex(t => t.id === track.id);
    state.queue = list.slice(Math.max(start, 0)).map(t => ({ ...t }));
    saveQueue();
    playQueueIndex(0);
  }

  // Move a queue item from index i to index j, keeping the current track pointer correct
  function moveQueue(i, j) {
    if (j < 0 || j >= state.queue.length) return;
    const [item] = state.queue.splice(i, 1);
    state.queue.splice(j, 0, item);
    const c = state.currentIndex;
    if (c === i) state.currentIndex = j;
    else if (i < c && c <= j) state.currentIndex = c - 1;
    else if (j <= c && c < i) state.currentIndex = c + 1;
    saveQueue();
    renderQueue();
  }

  let draggedQueueIndex = null;
  function renderQueue() {
    const box = $('queueList');
    box.replaceChildren();
    $('queueCount').textContent = state.queue.length;
    if (!state.queue.length) return box.append(emptyNote('Queue is empty. Drag songs here after adding them to your queue.'));
    state.queue.forEach((track, i) => {
      const row = trackRow(track, {
        list: state.queue,
        moveable: (dir) => moveQueue(i, i + dir),
        removable: () => {
          state.queue.splice(i, 1);
          if (i < state.currentIndex) state.currentIndex--;
          else if (i === state.currentIndex) state.currentIndex = -1;
          saveQueue();
          renderQueue();
        }
      });
      row.classList.add('queue-draggable');
      row.draggable = true;
      row.setAttribute('aria-roledescription', 'Draggable queue item');
      row.addEventListener('dragstart', event => {
        draggedQueueIndex = i;
        row.classList.add('queue-dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(i));
      });
      row.addEventListener('dragover', event => {
        if (draggedQueueIndex === null || draggedQueueIndex === i) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        row.classList.add('queue-drop-target');
      });
      row.addEventListener('dragleave', () => row.classList.remove('queue-drop-target'));
      row.addEventListener('drop', event => {
        if (draggedQueueIndex === null) return;
        event.preventDefault();
        row.classList.remove('queue-drop-target');
        const from = draggedQueueIndex;
        draggedQueueIndex = null;
        if (from !== i) moveQueue(from, i);
      });
      row.addEventListener('dragend', () => {
        draggedQueueIndex = null;
        row.classList.remove('queue-dragging');
        box.querySelectorAll('.queue-drop-target').forEach(el => el.classList.remove('queue-drop-target'));
      });
      row.addEventListener('dblclick', () => playQueueIndex(i));
      box.append(row);
    });
  }

  window.addEventListener('deepflow:queue-track', (e) => addToQueue(e.detail, true));
  window.addEventListener('deepflow:sleep-stop', () => {
    if (state.audioMode) ResonaAudio.pause();
    else if (state.playerReady && state.player) state.player.pauseVideo();
    setPlayingUI(false);
    flashStatus('Sleep timer finished. Playback paused.');
    window.dispatchEvent(new Event('deepflow:sleep-ended'));
  });

  $('shuffleQueueBtn')?.addEventListener('click', () => {
    const start = Math.max(0, state.currentIndex + 1);
    const upcoming = state.queue.slice(start);
    if (upcoming.length < 2) {
      flashStatus('Add at least two upcoming tracks to shuffle.');
      return;
    }
    for (let i = upcoming.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [upcoming[i], upcoming[j]] = [upcoming[j], upcoming[i]];
    }
    state.queue.splice(start, upcoming.length, ...upcoming);
    saveQueue();
    renderQueue();
    flashStatus('Upcoming tracks shuffled. The current song stays in place.');
  });

  $('clearQueueBtn').addEventListener('click', () => {
    state.queue = [];
    state.currentIndex = -1;
    saveQueue();
    renderQueue();
  });

  // ---------- Playback (official YouTube IFrame Player API) ----------
  function loadYouTubeApi() {
    if (window.YT && window.YT.Player) return;
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.append(tag);
  }

  window.onYouTubeIframeAPIReady = function () {
    state.player = new YT.Player('ytHolder', {
      width: '200',
      height: '113',
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1, enablejsapi: 1, origin: window.location.origin },
      events: {
        onReady: () => {
          state.playerReady = true;
          applyVolume();
          if (state.pendingVideoId) {
            state.player.loadVideoById(state.pendingVideoId);
            state.pendingVideoId = null;
          }
        },
        onStateChange: onPlayerStateChange,
        onError: (e) => {
          const unavailableCodes = [2, 100, 101, 150, 153];
          const detail = {
            2: 'This video ID is invalid.',
            100: 'This video was removed, made private, or is unavailable.',
            101: 'The owner does not allow this song to play in embedded players.',
            150: 'The owner does not allow this song to play in embedded players.',
            153: 'YouTube could not configure playback for this video.',
            5: 'YouTube encountered an HTML5 playback error.'
          }[e.data] || 'YouTube could not play this track.';
          const msg = unavailableCodes.includes(e.data)
            ? 'Song not available — ' + detail
            : 'Unable to play song — ' + detail;
          setPlayingUI(false);
          showPlaybackError(msg);
          const status = $('audioToolsStatus');
          if (status) status.textContent = msg;
        }
      }
    });
  };

  function onPlayerStateChange(e) {
    if (e.data === 1) stopHoverPreview();
    if (state.audioMode) return;
    // YT.PlayerState: ENDED = 0, PLAYING = 1, PAUSED = 2
    if (e.data === 0) handleTrackEnded();
    if (e.data === 1) setPlayingUI(true);
    if (e.data === 2) setPlayingUI(false);
  }

  async function playQueueIndex(i) {
    if (i < 0 || i >= state.queue.length) return;
    state.currentIndex = i;
    const track = state.queue[i];
    state.currentTrack = track;
    state.audioMode = track.source === 'audius' || track.source === 'local-audio';
    if (state.audioMode && state.playerReady) state.player.pauseVideo();
    Store.addToHistory(track);
    renderDiscovery();
    showNowPlaying(track);
    window.dispatchEvent(new CustomEvent('resona:track-changed', { detail: { track } }));

    if (track.source === 'audius') {
      state.pendingVideoId = null;
      try {
        const streamUrl = AudiusAPI.getStreamUrl(track.audiusId);
        ResonaAudio.loadUrl(streamUrl);
        ResonaAudio.setVolume(Number($('volumeSlider').value));
        $('audioSourceTitle').textContent = track.title;
        const sourceName = 'Audius';
        $('audioSourceMeta').textContent = sourceName + ' audio · Resona EQ enabled';
        $('audioToolsStatus').textContent = 'Equalizer active for ' + sourceName + ' playback.';
        await ResonaAudio.play();
      } catch (err) {
        setPlayingUI(false);
        $('audioToolsStatus').textContent = track.source + ' playback failed: ' + err.message;
        flashStatus(track.source + ' playback failed: ' + err.message);
      }
    } else if (track.source === 'local-audio') {
      setPlayingUI(false);
      $('audioToolsStatus').textContent = 'Re-import this local file to play it again.';
      flashStatus('This local file needs to be imported again.');
    } else {
      state.audioMode = false;
      ResonaAudio.stop();
      if (state.playerReady) state.player.loadVideoById(track.id);
      else state.pendingVideoId = track.id;
    }
    renderQueue();
    refreshCurrent();
  }

  async function handleTrackEnded() {
    const sleepEvent = new Event('resona:track-ended', { cancelable: true });
    window.dispatchEvent(sleepEvent);
    if (sleepEvent.defaultPrevented) { setPlayingUI(false); return; }
    const endedIndex = state.currentIndex;
    if (endedIndex + 1 >= state.queue.length) {
      if (state.radioActive) { playNext(); return; }
      setPlayingUI(false);
      return;
    }

    await SupportMessage.afterTrackEnds();
    // If the user pressed Next while the announcement was playing, don't skip again.
    if (state.currentIndex === endedIndex) playNext();
  }

  function playNext() {
    SupportMessage.cancel();
    if (state.currentIndex + 1 < state.queue.length) {
      playQueueIndex(state.currentIndex + 1);
      if (state.radioActive && state.queue.length - state.currentIndex <= 4) void extendRadioQueue();
    } else if (state.radioActive) {
      void extendRadioQueue();
    } else if (state.audioMode) { ResonaAudio.pause(); setPlayingUI(false); }
    else setPlayingUI(false);
  }

  function playPrev() {
    if (state.audioMode) { ResonaAudio.seek(0); return; }
    if (state.currentIndex > 0) playQueueIndex(state.currentIndex - 1);
  }

  function togglePlay() {
    if (!state.currentTrack) return;
    if (state.audioMode) {
      ResonaAudio.toggle().catch(err => flashStatus('Audio playback failed: ' + err.message));
      return;
    }
    if (!state.playerReady) return;
    const st = state.player.getPlayerState();
    if (st === 1) state.player.pauseVideo();
    else state.player.playVideo();
  }

  // Small bridge used by Listening Rooms to keep each member's player aligned.
  window.ResonaPlayback = {
    play(track, position = 0, playing = true) {
      if (!track || track.source === 'local-audio') return;
      // Room playback must not overwrite a listener's personal queue.
      const personalQueue = state.queue;
      const personalIndex = state.currentIndex;
      playFromList([track], track);
      state.queue = personalQueue;
      state.currentIndex = personalIndex;
      saveQueue();
      renderQueue();
      window.setTimeout(() => this.setState(playing, position), 1200);
    },
    setState(playing, position = null) {
      if (!state.currentTrack) return;
      if (position !== null && Number.isFinite(Number(position))) {
        const target = Math.max(0, Number(position));
        if (state.audioMode) ResonaAudio.seek(target);
        else if (state.playerReady) state.player.seekTo(target, true);
      }
      if (state.audioMode) {
        if (playing) ResonaAudio.play().catch(err => flashStatus('Room audio could not start: ' + err.message));
        else ResonaAudio.pause();
      } else if (state.playerReady) {
        if (playing) state.player.playVideo();
        else state.player.pauseVideo();
      }
    },
    getPosition() {
      try {
        if (state.audioMode) return ResonaAudio.getTime();
        if (state.playerReady) return state.player.getCurrentTime();
      } catch (_) {}
      return 0;
    }
  };

  // Keep mobile lock-screen / notification media controls in sync with Resona.
  let lastMediaPositionUpdate = 0;
  function updateMediaPosition(force = false) {
    if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
    const now = Date.now();
    if (!force && now - lastMediaPositionUpdate < 4000) return;
    let duration = 0, position = 0;
    try {
      if (state.audioMode) {
        duration = ResonaAudio.getDuration();
        position = ResonaAudio.getTime();
      } else if (state.playerReady && state.player && state.currentTrack) {
        duration = Number(state.player.getDuration()) || 0;
        position = Number(state.player.getCurrentTime()) || 0;
      }
      if (duration > 0 && Number.isFinite(duration) && Number.isFinite(position)) {
        navigator.mediaSession.setPositionState({ duration, playbackRate: 1, position: Math.max(0, Math.min(position, duration)) });
        lastMediaPositionUpdate = now;
      }
    } catch (_) {}
  }

  function syncMediaSession(playing) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      if (state.currentTrack && 'MediaMetadata' in window) {
        const track = state.currentTrack;
        const artwork = track.thumbnail ? [{ src: track.thumbnail, sizes: '512x512', type: 'image/jpeg' }] : [];
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title || 'Resona',
          artist: track.artist || 'Unknown artist',
          album: 'Resona',
          artwork
        });
      }
      updateMediaPosition(true);
    } catch (_) {}
  }

  if ('mediaSession' in navigator) {
    const actions = {
      play: () => togglePlay(),
      pause: () => {
        if (state.audioMode) ResonaAudio.pause();
        else if (state.playerReady && state.player) state.player.pauseVideo();
      },
      previoustrack: () => playPrev(),
      nexttrack: () => playNext(),
      seekbackward: (details) => {
        const offset = Number(details.seekOffset) || 10;
        if (state.audioMode) ResonaAudio.seek(ResonaAudio.getTime() - offset);
        else if (state.playerReady && state.player) state.player.seekTo(Math.max(0, state.player.getCurrentTime() - offset), true);
        updateMediaPosition(true);
      },
      seekforward: (details) => {
        const offset = Number(details.seekOffset) || 10;
        if (state.audioMode) ResonaAudio.seek(ResonaAudio.getTime() + offset);
        else if (state.playerReady && state.player) state.player.seekTo(state.player.getCurrentTime() + offset, true);
        updateMediaPosition(true);
      },
      seekto: (details) => {
        if (!Number.isFinite(details.seekTime)) return;
        if (state.audioMode) ResonaAudio.seek(details.seekTime);
        else if (state.playerReady && state.player) state.player.seekTo(details.seekTime, true);
        updateMediaPosition(true);
      }
    };
    Object.entries(actions).forEach(([name, handler]) => {
      try { navigator.mediaSession.setActionHandler(name, handler); } catch (_) {}
    });
  }

  function setPlayingUI(playing) {
    NowPlaying.setPlaying(playing);
    $('playBtn').textContent = playing ? '❚❚' : '▶';
    $('visualizer').classList.toggle('active', playing);
    $('visualizer').classList.toggle('audio-reactive', !!playing && !!state.audioMode);
    syncMediaSession(playing);
    if (state.currentTrack) notifyArcana("resona:playing", { playing: !!playing });
  }

  function showNowPlaying(track) {
    $('npTitle').textContent = track.title;
    $('npArtist').textContent = track.artist;
    $('npThumb').src = track.thumbnail || '';
    NowPlaying.setTrack(track);
    syncMediaSession(true);
    setPlayingUI(true);
    updateAlbumBg();
  }

  function applyVolume() {
    const volume = Math.max(0, Math.min(100, Number($('volumeSlider').value)));
    ResonaAudio.setVolume(volume);
    Store.saveSettings({ volume });
    if (state.playerReady) state.player.setVolume(volume);
  }

  // Restore the last chosen volume before the YouTube player becomes ready.
  const savedVolume = Store.getSettings().volume;
  if (savedVolume !== undefined && Number.isFinite(Number(savedVolume))) {
    $('volumeSlider').value = Math.max(0, Math.min(100, Number(savedVolume)));
  }

  $('playBtn').addEventListener('click', togglePlay);
  $('nextBtn').addEventListener('click', playNext);
  $('prevBtn').addEventListener('click', playPrev);
  $('volumeSlider').addEventListener('input', applyVolume);

  // Global playback shortcuts. Text fields and sliders keep their normal keyboard behaviour.
  document.addEventListener('keydown', event => {
    const target = event.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    if (event.altKey || event.metaKey) return;

    if (event.ctrlKey && event.key === 'ArrowRight') {
      event.preventDefault();
      playNext();
      return;
    }
    if (event.ctrlKey && event.key === 'ArrowLeft') {
      event.preventDefault();
      playPrev();
      return;
    }
    if (event.ctrlKey) return;

    if (event.code === 'Space') {
      event.preventDefault();
      togglePlay();
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      if (!state.currentTrack) return;
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 5 : -5;
      if (state.audioMode) ResonaAudio.seek(ResonaAudio.getTime() + delta);
      else if (state.playerReady) state.player.seekTo(Math.max(0, state.player.getCurrentTime() + delta), true);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const change = event.key === 'ArrowUp' ? 5 : -5;
      $('volumeSlider').value = Math.max(0, Math.min(100, Number($('volumeSlider').value) + change));
      applyVolume();
    } else if (event.key.toLowerCase() === 'm') {
      event.preventDefault();
      const slider = $('volumeSlider');
      if (Number(slider.value) > 0) {
        Store.saveSettings({ preMuteVolume: Number(slider.value) });
        slider.value = 0;
      } else {
        slider.value = Store.getSettings().preMuteVolume || 80;
      }
      applyVolume();
    }
  });

  $('eqBtn').addEventListener('click', () => {
    syncEqualizerControls();
    $('audioToolsDialog').classList.remove('hidden');
    $('audioToolsDialog').setAttribute('aria-hidden', 'false');
  });
  $('closeAudioTools').addEventListener('click', () => {
    $('audioToolsDialog').classList.add('hidden');
    $('audioToolsDialog').setAttribute('aria-hidden', 'true');
  });
  $('importAudioBtn').addEventListener('click', () => $('audioFileInput').click());
  $('startTabCaptureBtn').addEventListener('click', async () => {
    const startButton = $('startTabCaptureBtn');
    startButton.disabled = true;
    $('audioToolsStatus').textContent = 'Choose the Resona tab in your browser picker and enable Share tab audio.';
    try {
      ResonaAudio.pause();
      await ResonaAudio.startVisualizerCapture();
      $('startTabCaptureBtn').textContent = 'Tab capture active';
      $('stopTabCaptureBtn').disabled = false;
      $('audioSourceTitle').textContent = 'Browser tab audio';
      $('audioSourceMeta').textContent = 'Resona tab · Real-time EQ enabled';
      $('audioToolsStatus').textContent = 'Tab audio is now routed through Resona EQ. Adjust Bass, Mids, Treble or Advanced bands while the tab plays.';
      syncEqualizerControls();
    } catch (err) {
      $('audioToolsStatus').textContent = err.message || 'Could not capture tab audio.';
      startButton.disabled = false;
    }
  });
  $('stopTabCaptureBtn').addEventListener('click', () => ResonaAudio.stopTabCapture());
  window.addEventListener('resona:tab-capture-start', () => {
    $('startTabCaptureBtn').disabled = true;
    $('stopTabCaptureBtn').disabled = false;
  });
  window.addEventListener('resona:tab-capture-stop', () => {
    $('startTabCaptureBtn').disabled = false;
    $('startTabCaptureBtn').textContent = 'Capture tab audio for EQ';
    $('stopTabCaptureBtn').disabled = true;
    $('audioToolsStatus').textContent = 'Tab capture stopped. Your browser tab audio is no longer routed through Resona EQ.';
  });
  $('audioFileInput').addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      if (state.playerReady) state.player.pauseVideo();
      const info = ResonaAudio.loadFile(file);
      const track = {
        id: 'local-audio-' + Date.now(),
        title: file.name.replace(/\.[^.]+$/, ''),
        artist: 'Local audio file',
        thumbnail: '',
        source: 'local-audio',
        fileName: file.name
      };
      state.audioMode = true;
      state.currentIndex = -1;
      state.currentTrack = track;
      Store.addToHistory(track);
      renderDiscovery();
      showNowPlaying(track);
      ResonaAudio.setVolume(Number($('volumeSlider').value));
      $('audioSourceTitle').textContent = info.name;
      $('audioSourceMeta').textContent = 'Local file · ' + (info.type || 'audio file');
      $('audioToolsStatus').textContent = 'Equalizer active for this local track.';
      await ResonaAudio.play();
      setPlayingUI(true);
      flashStatus('Playing imported audio with Resona EQ.');
      syncEqualizerControls();
    } catch (err) {
      $('audioToolsStatus').textContent = err.message || 'Could not open this audio file.';
      flashStatus('Audio playback failed: ' + (err.message || 'unsupported file'));
    }
    event.target.value = '';
  });
  function syncEqualizerControls() {
    const values = ResonaAudio.getBands();
    document.querySelectorAll('[data-eq-band]').forEach(input => {
      const index = Number(input.dataset.eqBand);
      input.value = values[index] ?? 0;
      input.parentElement.querySelector('output').textContent = Number(input.value).toFixed(1).replace(/\\.0$/, '') + ' dB';
    });
    const simple = ResonaAudio.getSimpleBands();
    document.querySelectorAll('[data-eq-simple]').forEach(input => {
      input.value = simple[input.dataset.eqSimple] ?? 0;
      input.parentElement.querySelector('output').textContent = Number(input.value).toFixed(1).replace(/\\.0$/, '') + ' dB';
    });
  }
  document.querySelectorAll('[data-eq-band]').forEach(input => {
    input.addEventListener('input', () => {
      const index = Number(input.dataset.eqBand);
      ResonaAudio.setBand(index, Number(input.value));
      input.parentElement.querySelector('output').textContent = Number(input.value).toFixed(1).replace(/\\.0$/, '') + ' dB';
      $('eqPreset').value = 'custom';
      syncEqualizerControls();
    });
  });
  document.querySelectorAll('[data-eq-simple]').forEach(input => {
    input.addEventListener('input', () => {
      ResonaAudio.setSimpleBand(input.dataset.eqSimple, Number(input.value));
      input.parentElement.querySelector('output').textContent = Number(input.value).toFixed(1).replace(/\\.0$/, '') + ' dB';
      $('eqPreset').value = 'custom';
      syncEqualizerControls();
    });
  });
  $('eqAdvancedToggle').addEventListener('click', () => {
    const panel = $('eqAdvancedPanel');
    const open = panel.classList.toggle('hidden') === false;
    $('eqAdvancedToggle').textContent = open ? 'Simple' : 'Advanced';
    $('eqAdvancedToggle').setAttribute('aria-expanded', String(open));
  });
  $('eqHelpToggle').addEventListener('click', () => {
    const panel = $('eqHelpPopover');
    const open = panel.classList.toggle('hidden') === false;
    $('eqHelpToggle').setAttribute('aria-expanded', String(open));
  });
  $('eqPreset').addEventListener('change', () => {
    if ($('eqPreset').value === 'custom') return;
    const values = ResonaAudio.applyPreset($('eqPreset').value);
    document.querySelectorAll('[data-eq-band]').forEach(input => {
      input.value = values[Number(input.dataset.eqBand)];
      input.parentElement.querySelector('output').textContent = Number(input.value).toFixed(1).replace(/\\.0$/, '') + ' dB';
    });
    syncEqualizerControls();
  });
  $('eqReset').addEventListener('click', () => {
    $('eqPreset').value = 'flat';
    ResonaAudio.applyPreset('flat');
    syncEqualizerControls();
  });
  $('audioToolsDialog').addEventListener('click', event => {
    if (event.target === $('audioToolsDialog')) {
      $('audioToolsDialog').classList.add('hidden');
      $('audioToolsDialog').setAttribute('aria-hidden', 'true');
    }
  });
  // Full-screen visualizer: real frequency data for direct audio and captured tab audio.
  const visualizerStage = $('npFull');
  const visualizerCanvas = $('visualizerCanvas');
  const visualizerContext = visualizerCanvas?.getContext('2d');
  let visualStageFrame = 0;
  let visualMode = 'spectrum';
  let visualStageOpen = false;
  let visualStageTick = 0;
  let beatPulse = 0;
  let bassAverage = 0.08;
  let lastBeatAt = 0;
  let smoothedEnergy = 0;
  let bassMotion = 0;
  const visualBarLevels = Array.from({ length: 48 }, () => 0);
  function visualizerIsPlaying() {
    if (state.audioMode) return ResonaAudio.isPlaying();
    try { return !!(state.playerReady && state.player && state.player.getPlayerState() === 1); }
    catch (_) { return false; }
  }
  function startSongScreenSpectrum() {
    if (!visualizerStage || visualizerStage.classList.contains('hidden')) return;
    visualStageOpen = true;
    updateDynamicVisualizerSource();
    resizeDynamicVisualizer();
    cancelAnimationFrame(visualStageFrame);
    visualStageFrame = requestAnimationFrame(drawDynamicVisualizer);
  }
  function stopSongScreenSpectrum() {
    visualStageOpen = false;
    cancelAnimationFrame(visualStageFrame);
  }
  function updateDynamicVisualizerTrack() {
    const track = state.currentTrack;
    // Track details are already shown in the expanded song header and dock.
  }
  function updateDynamicVisualizerSource() {
    const status = $('visualizerSourceStatus');
    if (!status) return;
    const beatButton = $('visualizerBeatSyncBtn');
    const liveSource = state.audioMode || ResonaAudio.isVisualizerCapturing() || ResonaAudio.isTabCapturing();
    if (beatButton) beatButton.classList.toggle('hidden', liveSource || !state.currentTrack);
    if (liveSource) {
      status.textContent = 'LIVE AUDIO · BEAT SYNC ACTIVE';
      status.classList.add('is-live');
    } else if (state.currentTrack) {
      status.textContent = 'YOUTUBE AUDIO IS ISOLATED · ENABLE BEAT SYNC';
      status.classList.remove('is-live');
    } else {
      status.textContent = 'PLAY A TRACK TO BEGIN';
      status.classList.remove('is-live');
    }
  }
  function resizeDynamicVisualizer() {
    if (!visualizerCanvas || !visualizerContext) return;
    const rect = visualizerCanvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width * ratio));
    const height = Math.max(1, Math.floor(rect.height * ratio));
    if (visualizerCanvas.width !== width || visualizerCanvas.height !== height) {
      visualizerCanvas.width = width;
      visualizerCanvas.height = height;
      visualizerContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
  }
  function drawDynamicVisualizer() {
    if (!visualStageOpen || !visualizerContext || !visualizerCanvas) return;
    resizeDynamicVisualizer();
    const ctx = visualizerContext;
    const width = visualizerCanvas.clientWidth;
    const height = visualizerCanvas.clientHeight;
    const playing = visualizerIsPlaying();
    const liveData = (state.audioMode || ResonaAudio.isVisualizerCapturing() || ResonaAudio.isTabCapturing()) ? ResonaAudio.getFrequencyData() : [];
    const live = liveData.length > 0;
    const now = performance.now();
    // Bass transient detection: look for a sudden low-frequency rise, not just loudness.
    const bassBins = live ? liveData.slice(1, 11) : [];
    const measuredBass = bassBins.length ? bassBins.reduce((sum, value) => sum + value, 0) / (bassBins.length * 255) : 0;
    // Expand the useful low-volume range without introducing sharp flashes or sudden jumps.
    const bassEnergy = live ? Math.max(0, Math.min(1, (measuredBass - 0.025) * 5.2)) : 0;
    const bassRise = bassEnergy - bassAverage;
    if (live && playing && now - lastBeatAt > 420 && bassEnergy > 0.16 && bassRise > Math.max(0.045, bassAverage * 0.48)) {
      beatPulse = 0.28;
      lastBeatAt = now;
    }
    bassAverage = bassAverage * 0.94 + bassEnergy * 0.06;
    beatPulse *= 0.94;
    const rawEnergy = live ? liveData.slice(2, 22).reduce((sum, value) => sum + value, 0) / (20 * 255) : (playing ? 0.12 : 0.025);
    smoothedEnergy += (rawEnergy - smoothedEnergy) * 0.09;
    const energy = smoothedEnergy * 0.55 + beatPulse * 0.045;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#55dfff';
    const warm = getComputedStyle(document.documentElement).getPropertyValue('--warm').trim() || '#f0a064';
    visualStageTick += playing ? 1 : 0.18;
    ctx.clearRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(width * 0.5, height * 0.48, 8, width * 0.5, height * 0.48, Math.max(width, height) * 0.68);
    glow.addColorStop(0, 'rgba(22,105,130,' + (0.08 + energy * 0.08) + ')');
    glow.addColorStop(0.55, 'rgba(8,25,36,0.12)');
    glow.addColorStop(1, 'rgba(2,6,10,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    bassMotion += ((live && playing ? bassEnergy : 0) - bassMotion) * 0.16;
    const count = 48;
    const bassAmount = Math.min(1, bassMotion * 1.9);

    if (visualMode === 'spectrum') {
      const gap = Math.max(2, Math.min(5, width * 0.004));
      const barWidth = Math.max(2, (width - gap * (count - 1) - 32) / count);
      const totalWidth = count * barWidth + (count - 1) * gap;
      const left = (width - totalWidth) / 2;
      const baseline = height * 0.79;
      for (let i = 0; i < count; i++) {
        const position = i / (count - 1);
        // Logarithmic frequency mapping gives bass and low-mids more visual space.
        const lowBin = Math.max(1, Math.floor(Math.pow(position, 2.15) * (liveData.length - 2)));
        const highBin = Math.max(lowBin + 1, Math.min(liveData.length, Math.floor(Math.pow(Math.min(1, position + 1 / count), 2.15) * (liveData.length - 1)) + 1));
        let bandLevel = 0;
        if (live) {
          let peak = 0, total = 0;
          for (let bin = lowBin; bin < highBin; bin++) {
            const value = (liveData[bin] || 0) / 255;
            peak = Math.max(peak, value);
            total += value;
          }
          const average = total / Math.max(1, highBin - lowBin);
          bandLevel = average * 0.62 + peak * 0.38;
        }
        const target = live ? Math.min(1, bandLevel * 1.22) : 0.12 + 0.08 * (0.5 + Math.sin(visualStageTick * 0.025 + i * 0.28));
        const smoothing = target > visualBarLevels[i] ? 0.24 : 0.105;
        visualBarLevels[i] += (target - visualBarLevels[i]) * smoothing;
        const bassBoost = 1 - Math.min(1, position * 1.65);
        const midPresence = Math.max(0, 1 - Math.abs(position - 0.42) * 2.1);
        const barHeight = Math.max(4, (0.025 + visualBarLevels[i] * (playing ? 0.56 : 0.12) + bassAmount * bassBoost * 0.105 + energy * midPresence * 0.035) * height);
        const x = left + i * (barWidth + gap), y = baseline - barHeight;
        const gradient = ctx.createLinearGradient(0, y, 0, baseline);
        gradient.addColorStop(0, position > 0.72 ? warm : accent);
        gradient.addColorStop(0.58, 'rgba(91,190,205,0.72)');
        gradient.addColorStop(1, 'rgba(57,139,160,0.16)');
        ctx.fillStyle = gradient;
        ctx.shadowBlur = 4 + bassBoost * bassAmount * 5;
        ctx.shadowColor = accent;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, Math.min(barWidth / 2, 8));
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(width * 0.12, baseline + 5);
      ctx.lineTo(width * 0.88, baseline + 5);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    visualStageFrame = requestAnimationFrame(drawDynamicVisualizer);
  }
  window.addEventListener('resona:np-open', startSongScreenSpectrum);
  window.addEventListener('resona:np-close', stopSongScreenSpectrum);
  $('visualizerBeatSyncBtn')?.addEventListener('click', async () => {
    const button = $('visualizerBeatSyncBtn');
    button.disabled = true;
    button.textContent = 'Waiting for permission…';
    try {
      await ResonaAudio.startVisualizerCapture();
      updateDynamicVisualizerSource();
      $('visualizerSourceStatus').textContent = 'LIVE AUDIO · BEAT SYNC ACTIVE';
    } catch (err) {
      $('visualizerSourceStatus').textContent = err.message || 'Could not enable audio analysis.';
      button.disabled = false;
      button.textContent = 'Enable beat sync';
    }
  });
  window.addEventListener('resize', resizeDynamicVisualizer);
  window.addEventListener('resona:track-changed', () => {
    updateDynamicVisualizerTrack();
    updateDynamicVisualizerSource();
  });
  window.addEventListener('resona:audio-play', updateDynamicVisualizerSource);
  window.addEventListener('resona:tab-capture-start', updateDynamicVisualizerSource);
  window.addEventListener('resona:tab-capture-stop', updateDynamicVisualizerSource);
  window.addEventListener('resona:visualizer-capture-start', updateDynamicVisualizerSource);
  window.addEventListener('resona:visualizer-capture-stop', updateDynamicVisualizerSource);
  window.addEventListener('resona:audio-pause', updateDynamicVisualizerSource);

  let visualizerFrame = 0;
  function animateAudioVisualizer() {
    if (!state.audioMode || !ResonaAudio.isPlaying()) {
      $('visualizer').querySelectorAll('span').forEach(bar => { bar.style.height = ''; });
      return;
    }
    const values = ResonaAudio.getFrequencyData();
    const bassEnergy = ResonaAudio.getBassEnergy();
    const bars = $('visualizer').querySelectorAll('span');
    if (bassEnergy > 0.58 && animateAudioVisualizer.lastBass < 0.48) {
      const visualizer = $('visualizer');
      visualizer.classList.add('beat-hit');
      setTimeout(() => visualizer.classList.remove('beat-hit'), 115);
    }
    animateAudioVisualizer.lastBass = bassEnergy;
    bars.forEach((bar, index) => {
      const bin = Math.min(values.length - 1, Math.floor(1 + Math.pow(index / Math.max(1, bars.length - 1), 1.65) * (values.length * 0.72)));
      bar.style.height = (3 + ((values[bin] || 0) / 255) * 17) + 'px';
    });
    visualizerFrame = requestAnimationFrame(animateAudioVisualizer);
  }
  window.addEventListener('resona:audio-play', () => {
    if (!state.audioMode) return;
    setPlayingUI(true);
    updateMediaPosition(true);
    cancelAnimationFrame(visualizerFrame);
    visualizerFrame = requestAnimationFrame(animateAudioVisualizer);
  });
  window.addEventListener('resona:audio-timeupdate', () => updateMediaPosition());
  window.addEventListener('resona:audio-pause', () => {
    if (!state.audioMode) return;
    setPlayingUI(false);
    cancelAnimationFrame(visualizerFrame);
    $('visualizer').querySelectorAll('span').forEach(bar => { bar.style.height = ''; });
  });
  ResonaAudio.onTrackEnded(() => {
    if (!state.audioMode) return;
    $('audioToolsStatus').textContent = 'Track finished.';
    if (state.currentIndex + 1 < state.queue.length) playNext();
    else setPlayingUI(false);
  });
  window.addEventListener('resona:audio-error', event => {
    $('audioToolsStatus').textContent = event.detail.message;
    setPlayingUI(false);
  });


  // ---------- Playback error popup ----------

  function showPlaybackError(message) {
    const dialog = $('playbackErrorDialog');
    const text = $('playbackErrorMessage');
    if (!dialog || !text) {
      flashStatus(message);
      return;
    }
    text.textContent = message;
    dialog.classList.remove('hidden');
    dialog.setAttribute('aria-hidden', 'false');
    $('closePlaybackError')?.focus();
  }

  function closePlaybackError() {
    const dialog = $('playbackErrorDialog');
    if (!dialog) return;
    dialog.classList.add('hidden');
    dialog.setAttribute('aria-hidden', 'true');
  }

  $('closePlaybackError')?.addEventListener('click', closePlaybackError);
  $('playbackErrorDialog')?.addEventListener('click', event => {
    if (event.target === $('playbackErrorDialog')) closePlaybackError();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('playbackErrorDialog') && !$('playbackErrorDialog').classList.contains('hidden')) {
      closePlaybackError();
    }
  });

  // ---------- Status helper ----------
  let statusTimer = null;
  function flashStatus(text) {
    $('searchStatus').textContent = text;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      if (state.lastQuery) $('searchStatus').textContent = '';
    }, 3000);
  }

  function refreshCurrent() {
    const active = document.querySelector('.view.active');
    if (!active) return;
    if (active.id === 'view-search') renderResults();
    if (active.id === 'view-playlists') renderPlaylists();
    if (active.id === 'view-history') renderHistory();
    if (active.id === 'view-queue') renderQueue();
  }

  // ---------- Background (user-provided MP4 only) ----------
  $('bgFileInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!Background.chooseFile(file)) {
        e.target.value = '';
        $('freshBgToggle').checked = false;
        $('bgEnabled').checked = false;
        Background.setEnabled(false);
      } else {
        $('freshBgToggle').checked = true;
        $('bgEnabled').checked = true;
      }
    } else if (!Background.hasSource()) {
      $('freshBgToggle').checked = false;
      $('bgEnabled').checked = false;
      Background.setEnabled(false);
    }
  });

  $('bgEnabled').addEventListener('change', (e) => {
    Background.setEnabled(e.target.checked);
    $('freshBgToggle').checked = e.target.checked;
  });
  $('freshBgToggle').addEventListener('change', (e) => {
    const enabled = e.target.checked;
    $('bgEnabled').checked = enabled;
    if (enabled && !Background.hasSource()) {
      $('bgFileInput').click();
      return;
    }
    Background.setEnabled(enabled);
  });

  // ---------- Settings dialog ----------
  $('customizeBtn').addEventListener('click', () => {
    $('settingsBtn').click();
    $('themeStudioTitle')?.scrollIntoView({ behavior:'smooth', block:'start' });
  });

  $('settingsBtn').addEventListener('click', () => {
    const s = Store.getSettings();
    $('sizeSelect').value = s.windowSize;
    $('regionSelect').value = s.popularRegion || 'US';
    $('albumBgToggle').checked = !!s.albumBg;
    $('glassToggle').checked = !!s.glass;
    $('npGlassToggle').checked = !!s.npGlass;
    loadThemeStudioControls(s);
    $('bgEnabled').checked = !!s.bgEnabled;
    $('freshBgToggle').checked = !!s.bgEnabled;
    $('settingsDialog').classList.remove('hidden');
  });

  $('albumBgToggle').addEventListener('change', (e) => {
    Store.saveSettings({ albumBg: e.target.checked });
    updateAlbumBg();
  });

  $('glassToggle').addEventListener('change', (e) => {
    Store.saveSettings({ glass: e.target.checked });
    applySettings();
  });

  $('npGlassToggle').addEventListener('change', (e) => {
    Store.saveSettings({ npGlass: e.target.checked });
    applySettings();
  });

  ['themeAccent','themeSecondary','glassTint','glassEdge','glassGlow','glassReflection','glassOpacity','glassBlur','glassSaturation','glassEdgeStrength'].forEach(id => {
    $(id).addEventListener('input', saveThemeStudioFromControls);
    $(id).addEventListener('change', saveThemeStudioFromControls);
  });
  ['themeAccent','themeSecondary','glassTint','glassEdge','glassGlow','glassReflection'].forEach(id => {
    const field = $(id + 'Hex');
    const applyHex = () => {
      const value = field.value.trim();
      if (/^#[0-9a-f]{6}$/i.test(value)) {
        $(id).value = value;
        saveThemeStudioFromControls();
        field.setCustomValidity('');
      } else {
        field.setCustomValidity('Enter a 6-digit HEX colour, for example #67CFE0.');
      }
    };
    field.addEventListener('input', applyHex);
    field.addEventListener('change', () => {
      applyHex();
      if (!/^#[0-9a-f]{6}$/i.test(field.value.trim())) field.reportValidity();
    });
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); applyHex(); field.blur(); }
    });
  });
  document.querySelectorAll('[data-theme-preset]').forEach(button => {
    button.addEventListener('click', () => {
      loadThemeStudioControls(THEME_PRESETS[button.dataset.themePreset]);
      saveThemeStudioFromControls();
      document.querySelectorAll('[data-theme-preset]').forEach(item => item.classList.toggle('active', item === button));
    });
  });
  $('resetThemeStudio').addEventListener('click', () => {
    loadThemeStudioControls(DEFAULT_THEME_STUDIO);
    saveThemeStudioFromControls();
    document.querySelectorAll('[data-theme-preset]').forEach(item => item.classList.remove('active'));
  });

  $('closeSettingsBtn').addEventListener('click', () => {
    const size = $('sizeSelect').value;
    Store.saveSettings({
      windowSize: size,
      popularRegion: $('regionSelect').value
    });
    if (window.desktop) {
      const [w, h] = size.split('x').map(Number);
      window.desktop.setSize(w, h);
    }
    $('settingsDialog').classList.add('hidden');
    updateQuotaBadge();
    if (!state.lastQuery) showHome();
  });

  $('clearCacheBtn').addEventListener('click', () => {
    Store.clearCache();
    flashStatus('Search cache cleared.');
  });

  NowPlaying.init({
    getTime: () => (state.audioMode ? ResonaAudio.getTime() : (state.playerReady ? state.player.getCurrentTime() : 0)),
    getDuration: () => (state.audioMode ? ResonaAudio.getDuration() : (state.playerReady ? state.player.getDuration() : 0)),
    seek: (t) => { if (state.audioMode) ResonaAudio.seek(t); else if (state.playerReady) state.player.seekTo(t, true); },
    toggle: togglePlay,
    next: playNext,
    prev: playPrev
  });

  // Full-page cursor lighting: viewport coordinates cover every scroll position and section.
  let spotlightFrame = 0;
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    if (spotlightFrame) cancelAnimationFrame(spotlightFrame);
    spotlightFrame = requestAnimationFrame(() => {
      document.documentElement.style.setProperty('--pointer-x', event.clientX + 'px');
      document.documentElement.style.setProperty('--pointer-y', event.clientY + 'px');
      document.body.classList.add('pointer-active');
      spotlightFrame = 0;
    });
  }, { passive: true });
  document.addEventListener('pointerleave', () => {
    document.body.classList.remove('pointer-active');
  });

  // ---------- Arcana desktop companion bridge ----------
  let arcanaParentOrigin = "";
  window.addEventListener("message", async (event) => {
    if (event.source !== window.parent || !["tauri://localhost", "https://tauri.localhost", "http://tauri.localhost"].includes(event.origin)) return;
    const message = event.data;
    if (message?.type === "arcana:hello") {
      arcanaParentOrigin = event.origin;
      notifyArcana("resona:ready");
      if (state.currentTrack) notifyArcana("resona:track", { track: { title: state.currentTrack.title, artist: state.currentTrack.artist, thumbnail: state.currentTrack.thumbnail }, playing: !!state.currentTrack });
      return;
    }
    if (!message || message.type !== "arcana:command" || typeof message.command !== "string") return;
    arcanaParentOrigin = event.origin;
    try {
      if (message.command === "search" || message.command === "play-search") {
        const shouldPlay = message.command === "play-search";
        const query = String(message.query || "").trim();
        if (query.length < 3 || query.length > 160) return;
        $("searchSourceSelect").value = "youtube";
        $("searchSourceSelect").dispatchEvent(new Event("change", { bubbles: true }));
        $("searchInput").value = query;
        await runSearch(query, true);
        if (shouldPlay) {
          const first = state.results[0];
          if (first) { playFromList(state.results, first); notifyArcana("resona:status", { message: `Playing ${first.title}` }); }
          else notifyArcana("resona:status", { message: `No playable results found for “${query}”.` });
        } else notifyArcana("resona:status", { message: `Searching for “${query}”…` });
      } else if (message.command === "toggle") togglePlay();
      else if (message.command === "pause") { if (state.audioMode) ResonaAudio.pause(); else if (state.playerReady) state.player.pauseVideo(); setPlayingUI(false); }
      else if (message.command === "play") { if (!state.currentTrack) { notifyArcana("resona:status", { message: "Choose a track first." }); return; } if (state.audioMode) ResonaAudio.play().catch(error => flashStatus(error.message)); else if (state.playerReady) state.player.playVideo(); setPlayingUI(true); }
      else if (message.command === "next") playNext();
      else if (message.command === "previous") playPrev();
      else if (message.command === "library") showView("playlists");
    } catch (error) { notifyArcana("resona:status", { message: "Resona control failed: " + (error?.message || "unknown error") }); }
  });
  function notifyArcana(type, detail = {}) {
    if (!arcanaParentOrigin) return;
    window.parent.postMessage({ type, ...detail }, arcanaParentOrigin);
  }
  window.addEventListener("resona:track-changed", event => {
    const track = event.detail && event.detail.track;
    if (track) notifyArcana("resona:track", { track: { title: track.title, artist: track.artist, thumbnail: track.thumbnail }, playing: true });
  });
  window.addEventListener("resona:track-ended", () => notifyArcana("resona:playing", { playing: false }));
  window.addEventListener("resona:audio-pause", () => notifyArcana("resona:playing", { playing: false }));
  window.addEventListener("resona:audio-play", () => notifyArcana("resona:playing", { playing: true }));
  window.addEventListener("message", event => {
    if (event.source === window.parent && event.origin === arcanaParentOrigin && event.data?.type === "arcana:hello") {
      notifyArcana("resona:ready");
      if (state.currentTrack) notifyArcana("resona:track", { track: { title: state.currentTrack.title, artist: state.currentTrack.artist, thumbnail: state.currentTrack.thumbnail }, playing: true });
    }
  });

  // ---------- Start ----------
  applySettings();
  saveQueue();
  updateQuotaBadge();
  loadYouTubeApi();
  renderQueue();
  Background.init();
  $('freshBgToggle').checked = !!Store.getSettings().bgEnabled;

  const startSettings = Store.getSettings();
  if (window.desktop && startSettings.windowSize) {
    const [w, h] = startSettings.windowSize.split('x').map(Number);
    window.desktop.setSize(w, h);
  }

  showHome();
})();
