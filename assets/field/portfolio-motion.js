(() => {
  'use strict';

  const config = window.portfolioScenes;
  if (!config || !document.currentScript || !window.createPortfolioViewer) return;
  const root = document.documentElement;
  const site = new URL('../../', document.currentScript.src);
  const url = path => path ? new URL(path, site).href : '';
  const isHome = document.body.classList.contains('folio-home');
  const page = document.body.classList.contains('lost-page') ? '404.html' :
    location.pathname.slice(site.pathname.length);
  const stages = [];

  function addStage(element, key, scene) {
    if (!scene) return;
    stages.push({element, key, scene});
  }

  if (isHome) {
    for (const element of document.querySelectorAll('main > section, main .skill-practice')) {
      const key = element.id || (element.matches('.hero') ? 'hero' : 'skill-practice');
      addStage(element, key, config.home[key]);
    }
  } else {
    const areas = document.querySelectorAll(
      'main > section, main > .case-splash, main > .tool-hero, main > .case-brief, ' +
      'main > .chapter-pair > section, main > .workflow > .panel, .lost-cover, .lost-destinations'
    );
    for (const element of areas.length ? areas : [document.querySelector('main')]) {
      if (element) addStage(element, page, config.pages[page]);
    }
  }
  if (!stages.length) return;

  const layer = document.createElement('div');
  layer.className = 'portfolio-ambient';
  layer.setAttribute('aria-hidden', 'true');
  // One decoder drives the full frame and its smaller background projection.
  const projection = document.createElement('canvas');
  projection.className = 'portfolio-projection';
  projection.width = 480;
  projection.height = 270;
  const canvas = projection.getContext('2d', {alpha: false});
  layer.append(projection);

  const player = document.createElement('div');
  player.className = 'portfolio-film-player';
  const shadow = player.attachShadow({mode: 'open'});
  const sheet = document.createElement('style');
  sheet.textContent = 'video{display:block;width:100%;height:100%;object-fit:var(--film-fit,contain);background:#111}';
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = video.defaultMuted = true;
  video.loop = true;
  video.preload = 'none';
  video.disablePictureInPicture = true;
  video.disableRemotePlayback = true;
  shadow.append(sheet, video);

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const storageKey = 'portfolio-ambient-paused-v1';
  function readPause() {
    try { return localStorage.getItem(storageKey) === 'true'; } catch { return false; }
  }
  let paused = readPause();
  let manualScene = '';
  let blocked = false;
  let foreground = false;
  let current = null;
  let mount = null;
  let source = '';
  let attempt = null;
  let frame = 0;
  let projectionFrame = 0;
  let lastDraw = -Infinity;

  const viewer = window.createPortfolioViewer({
    onPlay: togglePlayback,
    onCollapse: setSurface,
    onExpand: setSurface
  });

  function wantsStatic() {
    return preference.matches || connection?.saveData || root.classList.contains('paused') ||
      root.dataset.motion === 'paused' || document.body.dataset.motion === 'paused';
  }

  function setSurface() {
    const target = viewer.expanded ? viewer.expandedSurface : viewer.collapsed ? layer : viewer.inlineSurface;
    if (target !== player.parentNode) {
      target.append(player);
      attempt = null;
    }
    if (target === layer) layer.removeAttribute('data-projected');
    syncPlayback();
  }

  function project(now) {
    if (!canvas || player.parentNode === layer || viewer.expanded || document.hidden || !mount ||
        video.readyState < 2 || video.currentSrc !== source) return;
    const bounds = mount.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= innerHeight || now - lastDraw < 80) return;
    canvas.drawImage(video, 0, 0, projection.width, projection.height);
    layer.setAttribute('data-projected', '');
    lastDraw = now;
  }
  function drawFrame(now) {
    projectionFrame = 0;
    if (video.paused || player.parentNode === layer || viewer.expanded || document.hidden) return;
    project(now);
    if (video.requestVideoFrameCallback) projectionFrame = video.requestVideoFrameCallback(drawFrame);
  }
  function stopDrawing() {
    if (projectionFrame) video.cancelVideoFrameCallback?.(projectionFrame);
    projectionFrame = 0;
  }

  function stopPlayback(unload = false) {
    attempt = null;
    video.pause();
    stopDrawing();
    viewer.setPlaying(false);
    if (unload && source) {
      source = '';
      video.removeAttribute('src');
      video.load();
      layer.removeAttribute('data-projected');
    }
  }
  function syncPlayback() {
    if (!current) return;
    const automaticOff = wantsStatic() && manualScene !== current.key;
    if (automaticOff || paused || blocked || foreground || document.hidden) {
      layer.removeAttribute('data-moving');
      stopPlayback(automaticOff);
      return;
    }
    if (!source) {
      const src = new URL(current.scene.src, site);
      src.searchParams.set('v', '2');
      source = src.href;
      video.src = source;
    }
    if (!video.paused) {
      viewer.setPlaying(true);
      layer.setAttribute('data-moving', '');
      if (!projectionFrame) drawFrame(performance.now());
      return;
    }
    if (attempt) return;
    const token = {};
    attempt = token;
    video.play().then(() => {
      if (attempt === token) attempt = null;
    }, error => {
      if (attempt !== token) return;
      attempt = null;
      // Safari can require a gesture in Low Power Mode. Keep an actionable Play button.
      if (error.name !== 'AbortError') blocked = true;
      viewer.setPlaying(false);
      layer.removeAttribute('data-moving');
    });
  }
  function togglePlayback() {
    if (!current) return;
    const starting = video.paused;
    paused = !starting;
    blocked = false;
    manualScene = starting ? current.key : '';
    try { localStorage.setItem(storageKey, String(paused)); } catch { /* Session-only preference. */ }
    attempt = null;
    syncPlayback(); // Keep play() within the click for gesture-gated mobile browsers.
  }
  video.addEventListener('playing', () => {
    viewer.setPlaying(true);
    layer.setAttribute('data-moving', '');
    if (!projectionFrame) drawFrame(performance.now());
  });
  video.addEventListener('pause', () => {
    if (!video.paused) return;
    viewer.setPlaying(false);
    layer.removeAttribute('data-moving');
    stopDrawing();
  });
  video.addEventListener('error', () => {
    if (!video.error || !source) return;
    blocked = true;
    stopPlayback(true);
  });
  if (!video.requestVideoFrameCallback) {
    video.addEventListener('timeupdate', () => project(performance.now()));
  }

  function chooseStage() {
    const line = innerHeight * .48;
    let best = null;
    let distance = Infinity;
    for (const stage of stages) {
      const rect = stage.element.getBoundingClientRect();
      if (!rect.height) continue;
      const gap = Math.max(rect.top - line, line - rect.bottom, 0);
      if (gap < distance || (gap === distance && best?.element.contains(stage.element))) {
        best = stage;
        distance = gap;
      }
    }
    return best;
  }
  function paint() {
    frame = 0;
    const next = chooseStage();
    if (next && current !== next) {
      const changed = next.key !== current?.key;
      mount?.classList.remove('portfolio-ambient-host', 'portfolio-ambient-relative');
      current = next;
      mount = current.key === 'hero' ? current.element.querySelector('.hero-art') : null;
      mount ||= current.element;
      if (getComputedStyle(mount).position === 'static') mount.classList.add('portfolio-ambient-relative');
      mount.classList.add('portfolio-ambient-host');
      layer.toggleAttribute('data-art', mount.matches('.hero-art'));
      mount.append(layer);
      if (changed) {
        stopPlayback(true);
        blocked = false;
        manualScene = '';
        const {poster, title, color} = current.scene;
        layer.dataset.scene = current.key;
        layer.removeAttribute('data-projected');
        layer.style.setProperty('--ambient-color', color);
        layer.style.setProperty('--ambient-poster', 'url(' + JSON.stringify(url(poster)) + ')');
        const ordinal = Object.keys(isHome ? config.home : config.pages).indexOf(current.key);
        layer.style.setProperty('--ambient-angle', (75 + ordinal * 17) + 'deg');
        video.poster = url(poster);
        viewer.setScene(current.key, title, color, url(poster));
        lastDraw = -Infinity;
      }
      setSurface();
    }
    if (mount) {
      const rect = mount.getBoundingClientRect();
      const y = Math.min(Math.max(-rect.top, 0), Math.max(0, rect.height - innerHeight));
      layer.style.transform = 'translateY(' + Math.round(y) + 'px)';
    }
  }

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function updateForeground(event) {
    if (event && !(event.target instanceof HTMLMediaElement)) return;
    foreground = Array.from(document.querySelectorAll('video, audio')).some(media => !media.paused && !media.ended);
    syncPlayback();
  }
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      paused = readPause();
      manualScene = '';
      syncPlayback();
    }
  });
  for (const event of ['play', 'pause', 'ended', 'emptied']) {
    document.addEventListener(event, updateForeground, true);
  }
  document.addEventListener('visibilitychange', () => { syncPlayback(); schedule(); });
  window.addEventListener('pagehide', () => stopPlayback());
  window.addEventListener('pageshow', () => { syncPlayback(); schedule(); });
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, {passive: true});
  function updatePreference() { manualScene = ''; syncPlayback(); }
  preference.addEventListener('change', updatePreference);
  connection?.addEventListener('change', updatePreference);
  const motionObserver = new MutationObserver(syncPlayback);
  motionObserver.observe(root, {attributes: true, attributeFilter: ['class', 'data-motion']});
  motionObserver.observe(document.body, {attributes: true, attributeFilter: ['data-motion']});
  if ('ResizeObserver' in window) {
    const sizes = new ResizeObserver(schedule);
    sizes.observe(document.body);
    for (const {element} of stages) sizes.observe(element);
  }
  updateForeground();
  paint();
})();
