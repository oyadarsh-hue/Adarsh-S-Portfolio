(() => {
  'use strict';
  const config = window.portfolioScenes;
  if (!config || !document.currentScript) return;

  const body = document.body;
  const root = document.documentElement;
  const site = new URL('../../', document.currentScript.src);
  const isHome = body.classList.contains('folio-home');
  const stages = [];
  if (isHome) {
    for (const el of document.querySelectorAll('main > section, main .skill-practice')) {
      const key = el.id || (el.matches('.hero') ? 'hero' : 'skill-practice');
      if (config.home[key]) stages.push({el, key, scene: config.home[key]});
    }
  } else {
    const key = body.classList.contains('lost-page') ? '404.html' : location.pathname.slice(site.pathname.length);
    if (config.pages[key]) stages.push({el: body, key, scene: config.pages[key]});
  }
  if (!stages.length) return;

  const layer = document.createElement('div');
  layer.className = 'portfolio-backdrop';
  layer.setAttribute('aria-hidden', 'true');
  const shadow = layer.attachShadow({mode: 'open'});
  const sheet = document.createElement('style');
  sheet.textContent = `
    video {display:block;width:100%;height:100%;object-fit:cover;object-position:center;
      pointer-events:none;opacity:0;transition:opacity 180ms ease;}
    :host([data-ready]) video {opacity:1}
    :host([data-dynamic]) video {transform: scale(1.08) translate3d(0,var(--scene-pan,0%),0)}
    @media(prefers-reduced-motion:reduce) {video {transition:none}}
  `;
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = video.defaultMuted = true;
  video.loop = true;
  video.preload = 'none';
  video.disablePictureInPicture = true;
  video.disableRemotePlayback = true;
  shadow.append(sheet, video);
  body.prepend(layer);
  body.classList.add('portfolio-backdrop-on');

  const control = document.createElement('button');
  control.className = 'portfolio-motion-toggle';
  control.type = 'button';
  control.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>';
  const icon = control.querySelector('path');
  body.append(control);
  function setPlaying(value) {
    const label = value ? 'Pause background animation' : 'Play background animation';
    control.setAttribute('aria-label', label);
    control.setAttribute('aria-pressed', String(!value));
    control.title = label;
    icon.setAttribute('d', value ? 'M6 4h4v16H6zm8 0h4v16h-4z' : 'M7 4l13 8-13 8z');
  }
  setPlaying(false);

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const storageKey = 'portfolio-ambient-paused-v1';
  function readPause() {
    try { return localStorage.getItem(storageKey) === 'true'; } catch { return false; }
  }
  let paused = readPause();
  let active = null;
  let manualScene = '';
  let source = '';
  let blocked = false;
  let foreground = false;
  let attempt = null;
  let frame = 0;

  function staticPreference() {
    return preference.matches || connection?.saveData || root.classList.contains('paused') ||
      root.dataset.motion === 'paused' || body.dataset.motion === 'paused';
  }
  function stop(unload = false) {
    attempt = null;
    video.pause();
    setPlaying(false);
    layer.removeAttribute('data-dynamic');
    if (unload && source) {
      source = '';
      video.removeAttribute('src');
      video.load();
      layer.removeAttribute('data-ready');
    }
  }
  function sync() {
    if (!active) return;
    const automaticOff = staticPreference() && manualScene !== active.key;
    if (paused || blocked || automaticOff || document.hidden || foreground) {
      stop(automaticOff);
      return;
    }
    if (!source) {
      const url = new URL(active.scene.src, site);
      url.searchParams.set('v', '3');
      source = url.href;
      video.src = source;
    }
    if (attempt || !video.paused) return;
    const token = {};
    attempt = token;
    video.play().then(() => {
      if (attempt === token) attempt = null;
    }, error => {
      if (attempt !== token) return;
      attempt = null;
      blocked = error.name !== 'AbortError';
      setPlaying(false);
    });
  }
  function select(stage) {
    stop(true);
    active = stage;
    blocked = false;
    manualScene = '';
    const poster = new URL(stage.scene.poster, site).href;
    layer.style.setProperty('--scene-poster', 'url(' + JSON.stringify(poster) + ')');
    video.poster = poster;
    layer.dataset.scene = stage.key;
    sync();
  }

  // A section crossing the focus line selects the film. While the reader moves
  // within it, map scroll progress to a small camera drift in either direction.
  function paint() {
    frame = 0;
    const viewport = window.innerHeight;
    const focus = viewport * .48;
    let best;
    let bounds;
    let distance = Infinity;
    for (const stage of stages) {
      const rect = stage.el.getBoundingClientRect();
      if (!rect.height) continue;
      const gap = Math.max(0, rect.top - focus, focus - rect.bottom);
      if (gap < distance || (gap === distance && best?.el.contains(stage.el))) {
        best = stage;
        bounds = rect;
        distance = gap;
      }
    }
    if (!best) return;
    if (best !== active) select(best);
    const progress = Math.min(1, Math.max(0, (focus - bounds.top) / bounds.height));
    layer.style.setProperty('--scene-pan', ((progress - .5) * -6).toFixed(3) + '%');
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function updateForeground(event) {
    if (event && !(event.target instanceof HTMLMediaElement)) return;
    foreground = [...document.querySelectorAll('video, audio')].some(media => !media.paused && !media.ended);
    sync();
  }
  video.addEventListener('playing', () => {
    if (video.currentSrc !== source || video.paused) return;
    layer.setAttribute('data-ready', '');
    layer.toggleAttribute('data-dynamic', !staticPreference());
    setPlaying(true);
  });
  video.addEventListener('pause', () => { if (video.paused) setPlaying(false); });
  video.addEventListener('error', () => {
    if (!video.error || !source) return;
    blocked = true;
    stop(true);
  });
  control.addEventListener('click', () => {
    if (!active) return;
    paused = !video.paused;
    manualScene = paused ? '' : active.key;
    blocked = false;
    attempt = null;
    try { localStorage.setItem(storageKey, String(paused)); } catch { /* Session-only setting. */ }
    sync();
  });
  window.addEventListener('storage', event => {
    if (!event.key || event.key === storageKey) { paused = readPause(); manualScene = ''; sync(); }
  });
  for (const event of ['play','pause','ended','emptied']) document.addEventListener(event, updateForeground, true);
  function updatePreference() { manualScene = ''; sync(); }
  preference.addEventListener('change', updatePreference);
  connection?.addEventListener('change', updatePreference);
  const observer = new MutationObserver(sync);
  observer.observe(root, {attributes: true, attributeFilter: ['class','data-motion']});
  observer.observe(body, {attributes: true, attributeFilter: ['data-motion']});
  if ('ResizeObserver' in window) {
    const sizes = new ResizeObserver(schedule);
    for (const {el} of stages) sizes.observe(el);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); sync(); });
  window.addEventListener('pagehide', () => stop());
  window.addEventListener('pageshow', () => { paint(); sync(); });
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, {passive:true});
  updateForeground();
  paint();
})();
