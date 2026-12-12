(() => {
  'use strict';
  const config = window.portfolioScenes;
  if (!config || !document.currentScript) return;

  const body = document.body;
  const root = document.documentElement;
  const site = new URL('../../', document.currentScript.src);
  const stages = [];
  if (body.classList.contains('folio-home')) {
    for (const el of document.querySelectorAll('main > section, main .work-index, main .skill-practice, main .project-card[data-pf]')) {
      const key = el.matches('.hero') ? 'hero' : el.matches('.skill-practice') ? 'skill-practice' :
        el.matches('.work-index') ? 'work-index' : el.id;
      const scene = el.dataset.pf ? config.pages['projects/' + el.dataset.pf + '.html'] :
        config.home[key === 'work-index' ? 'project-gallery' : key];
      if (scene) stages.push({el, key, scene});
    }
  } else {
    const key = body.classList.contains('lost-page') ? '404.html' : location.pathname.slice(site.pathname.length);
    if (config.pages[key]) stages.push({el: body, key, scene: config.pages[key]});
  }
  if (!stages.length) return;

  // Isolate decorative media from the portfolio's film and narration controls.
  const layer = document.createElement('div');
  layer.className = 'portfolio-backdrop';
  layer.setAttribute('aria-hidden', 'true');
  const shadow = layer.attachShadow({mode: 'open'});
  const sheet = document.createElement('style');
  sheet.textContent = `
    video {position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;
      opacity:0;transition:opacity 800ms ease;transform:scale(1.08) translateY(var(--scene-pan,0%))}
    video[data-current],video[data-outgoing] {opacity:1}
    @media(prefers-reduced-motion:reduce) {video {transition:none}}
  `;
  shadow.append(sheet);
  body.prepend(layer);
  body.classList.add('portfolio-backdrop-on');

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const nextIndex = new Map();
  let active, current, incoming, outgoing;
  let frame, delay, timeout, fade;
  let foreground = false;

  function staticPreference() {
    return preference.matches || connection?.saveData || root.classList.contains('paused') ||
      root.dataset.motion === 'paused' || body.dataset.motion === 'paused';
  }
  function preferredQuality() {
    const slow = ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
    return !slow && innerWidth > 760 && innerWidth * devicePixelRatio >= 1920 ? 'url' : 'hd';
  }
  function release(video) {
    if (!video) return;
    video.remove();
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  function finishFade() {
    clearTimeout(fade);
    release(outgoing);
    outgoing = null;
  }
  function cancelLoad() {
    clearTimeout(delay);
    delay = 0;
    clearTimeout(timeout);
    release(incoming);
    incoming = null;
  }
  function stop(unload) {
    cancelLoad();
    finishFade();
    current?.pause();
    if (unload || current?.dataset.scene !== active?.key) {
      release(current);
      current = null;
      layer.removeAttribute('data-ready');
      delete layer.dataset.clip;
    }
  }

  function load(quality = preferredQuality()) {
    if (incoming || document.hidden || foreground || staticPreference()) return;
    finishFade();
    const stage = active;
    const {topic, src} = stage.scene;
    const clips = window.portfolioClips?.[topic] || [];
    const index = nextIndex.get(topic) || 0;
    const clip = quality !== 'fallback' && clips[index];
    const video = document.createElement('video');
    incoming = video;
    video.playsInline = true;
    video.muted = video.defaultMuted = true;
    video.loop = true;
    video.preload = 'none';
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    video.dataset.scene = stage.key;
    video.src = new URL(clip ? clip[quality] : src, site).href;
    shadow.append(video);

    function failed(error) {
      if (stage !== active || (video !== incoming && video !== current)) return;
      if (video === current && incoming) return;
      cancelLoad();
      if (clip && error?.name !== 'NotAllowedError') {
        // Retain the selected scene when UHD decoding or bandwidth is limited.
        load(quality === 'url' ? 'hd' : 'fallback');
      } else {
        stop(true); // Leave the section's still visible if playback is unavailable.
      }
    }
    video.addEventListener('error', failed);
    timeout = setTimeout(failed, quality === 'url' ? 5000 : 8000);
    video.play().then(() => {
      if (video !== incoming) return;
      clearTimeout(timeout);
      outgoing = current;
      if (outgoing) {
        outgoing.pause();
        outgoing.removeAttribute('data-current');
        outgoing.setAttribute('data-outgoing', '');
        fade = setTimeout(finishFade, 900);
      }
      current = video;
      incoming = null;
      video.setAttribute('data-current', '');
      layer.setAttribute('data-ready', '');
      layer.dataset.clip = clip ? index : 'fallback';
      if (!clip || clips.length < 2) return;
      nextIndex.set(topic, (index + 1) % clips.length);
      // Start only the next clip near the cut. Loop underneath during buffering.
      video.addEventListener('timeupdate', () => {
        if (current !== video || stage !== active || video.paused || incoming) return;
        if (video.currentTime >= video.duration - 1.2) load();
      });
    }, failed);
  }

  function sync() {
    if (!active) return;
    if (staticPreference()) return stop(true);
    if (document.hidden || foreground) return stop(false);
    if (current?.dataset.scene === active.key) {
      if (current.paused) current.play().catch(() => {});
    } else if (!delay) {
      load();
    }
  }
  function select(stage) {
    cancelLoad();
    const initial = !active;
    active = stage;
    layer.dataset.scene = stage.key;
    layer.dataset.topic = stage.scene.topic;
    const poster = new URL(stage.scene.poster, site).href;
    layer.style.setProperty('--scene-poster', 'url(' + JSON.stringify(poster) + ')');
    // Skip brief intermediate sections during smooth anchor jumps or fast scrolling.
    if (initial) return sync();
    delay = setTimeout(() => { delay = 0; sync(); }, 160);
  }

  function paint() {
    frame = 0;
    const focus = window.innerHeight * .48;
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
  function updateForeground() {
    foreground = [...document.querySelectorAll('video, audio')].some(media => !media.paused && !media.ended);
    sync();
  }
  for (const event of ['play','pause','ended','emptied']) document.addEventListener(event, updateForeground, true);
  preference.addEventListener('change', sync);
  connection?.addEventListener('change', sync);
  const observer = new MutationObserver(sync);
  observer.observe(root, {attributes: true, attributeFilter: ['class','data-motion']});
  observer.observe(body, {attributes: true, attributeFilter: ['data-motion']});
  if ('ResizeObserver' in window) {
    const sizes = new ResizeObserver(schedule);
    for (const {el} of stages) sizes.observe(el);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); sync(); });
  window.addEventListener('pagehide', () => stop(false));
  window.addEventListener('pageshow', () => { paint(); sync(); });
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, {passive:true});
  updateForeground();
  paint();
})();
