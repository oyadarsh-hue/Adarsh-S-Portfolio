(() => {
  'use strict';

  const config = window.portfolioScenes;
  if (!config || !document.currentScript) return;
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
  // Isolate ambient media from document-wide foreground film and narration controls.
  const shadow = layer.attachShadow({mode: 'open'});
  const sheet = document.createElement('style');
  sheet.textContent = 'video{display:block;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .4s ease}' +
    ':host([data-ready]) video{opacity:1}@media(prefers-reduced-motion:reduce){video{transition:none}}';
  const video = document.createElement('video');
  video.playsInline = true;
  video.defaultMuted = true;
  video.muted = true;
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
  const control = document.createElement('button');
  control.type = 'button';
  control.className = 'portfolio-motion-toggle';
  control.setAttribute('aria-label', 'Pause background motion');
  document.body.append(control);

  let current = null;
  let source = '';
  let attempted = false;
  let foreground = false;
  let frame = 0;
  function stopPlayback(unload) {
    attempted = false;
    video.pause();
    if (unload && source) {
      source = '';
      layer.removeAttribute('data-ready');
      video.removeAttribute('src');
      video.load();
    }
  }

  function syncPlayback() {
    const staticOnly = preference.matches || connection?.saveData || root.classList.contains('paused') ||
      root.dataset.motion === 'paused' || document.body.dataset.motion === 'paused';
    const run = current && !staticOnly && !paused && !foreground && !document.hidden;
    layer.toggleAttribute('data-moving', Boolean(run));
    control.hidden = Boolean(staticOnly);
    control.setAttribute('aria-pressed', String(paused));
    control.title = paused ? 'Resume background motion' : 'Pause background motion';
    if (!run) {
      stopPlayback(staticOnly || !current);
      return;
    }
    const next = url(current.scene.src);
    if (!next) return;
    if (source !== next) {
      layer.removeAttribute('data-ready');
      source = next;
      video.src = next;
      attempted = false;
    }
    if (!attempted) {
      attempted = true;
      video.play().catch(() => {
        // A rejected autoplay leaves the scene's still and animated light visible.
      });
    }
  }

  video.addEventListener('playing', () => {
    if (source && video.currentSrc === source) layer.setAttribute('data-ready', '');
  });
  video.addEventListener('error', () => layer.removeAttribute('data-ready'));

  function chooseStage() {
    const line = innerHeight * .48;
    let best = null;
    let distance = Infinity;
    for (const stage of stages) {
      const rect = stage.element.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= innerHeight || !rect.height) continue;
      const gap = Math.max(rect.top - line, line - rect.bottom, 0);
      if (gap < distance || (gap === distance && best?.element.contains(stage.element))) {
        best = stage;
        distance = gap;
      }
    }
    return best;
  }

  let mount = null;
  function paint() {
    frame = 0;
    const next = chooseStage();
    if (current !== next) {
      if (mount) mount.classList.remove('portfolio-ambient-host', 'portfolio-ambient-relative');
      if (source && source !== url(next?.scene.src)) stopPlayback(true);
      current = next;
      if (current) {
        // The hero has a dedicated photographic plane behind the portrait.
        mount = current.key === 'hero' ? current.element.querySelector('.hero-art') : null;
        mount ||= current.element;
        if (getComputedStyle(mount).position === 'static') mount.classList.add('portfolio-ambient-relative');
        mount.classList.add('portfolio-ambient-host');
        layer.toggleAttribute('data-art', mount.matches('.hero-art'));
        layer.dataset.scene = current.key;
        layer.style.setProperty('--ambient-color', current.scene.color || '#8bb9ca');
        layer.style.setProperty('--ambient-poster', current.scene.poster ?
          'url(' + JSON.stringify(url(current.scene.poster)) + ')' : 'none');
        const ordinal = Math.max(0, Object.keys(isHome ? config.home : config.pages).indexOf(current.key));
        layer.style.setProperty('--ambient-angle', (75 + ordinal * 17) + 'deg');
        mount.append(layer);
        attempted = false;
      } else {
        mount = null;
        layer.remove();
      }
      syncPlayback();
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

  control.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem(storageKey, String(paused)); } catch { /* This page retains the setting. */ }
    syncPlayback();
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) { paused = readPause(); syncPlayback(); }
  });
  for (const event of ['play', 'pause', 'ended', 'emptied']) {
    document.addEventListener(event, updateForeground, true);
  }
  document.addEventListener('visibilitychange', () => { syncPlayback(); schedule(); });
  window.addEventListener('pagehide', () => stopPlayback(false));
  window.addEventListener('pageshow', () => { syncPlayback(); schedule(); });
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, {passive: true});
  preference.addEventListener('change', syncPlayback);
  connection?.addEventListener('change', syncPlayback);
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
