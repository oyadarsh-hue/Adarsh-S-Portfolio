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

  // Show one shot from each project before advancing to its next demonstration.
  // Project views never fall back to stock footage, even on a failed download.
  const overviews = ['hero', 'work-index', 'project-gallery', 'projects'];
  const demos = window.portfolioDemos || {};
  const projects = Object.keys(demos);
  const caseProject = document.querySelector('main[data-project]')?.dataset.project;
  function demonstrations(project) {
    return (demos[project] || []).map((clip, demo) => ({...clip, project, demo}));
  }
  for (const stage of stages) {
    stage.project = stage.el.dataset.pf || caseProject;
    const start = overviews.indexOf(stage.key);
    stage.demoOnly = Boolean(stage.project) || start >= 0;
    if (stage.project) {
      stage.clips = demonstrations(stage.project);
    } else if (start >= 0) {
      const order = projects.slice(start).concat(projects.slice(0, start));
      stage.clips = order.flatMap(demonstrations).sort((a, b) => a.demo - b.demo);
    } else {
      stage.clips = window.portfolioClips?.[stage.scene.topic] || [];
    }
  }

  // Isolate decorative media from the portfolio's film and narration controls.
  const layer = document.createElement('div');
  layer.className = 'portfolio-backdrop';
  layer.setAttribute('aria-hidden', 'true');
  const reflection = document.createElement('span');
  reflection.className = 'reflected-light';
  const shadow = layer.attachShadow({mode: 'open'});
  const sheet = document.createElement('style');
  sheet.textContent = `
    video {position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;
      opacity:0;transition:opacity 800ms ease,transform 240ms cubic-bezier(.2,.7,.3,1);
      transform:translate3d(0,var(--scene-pan,0%),0) scale(var(--scene-zoom,1.08))}
    /* Only the older diagrams carry embedded captions below their artwork.
       Studio scenes keep the standard viewport cover and their original colors. */
    video[data-project]:not([data-realistic]) {height:140%;top:-20%}
    video[data-current],video[data-outgoing] {opacity:1}
    @media(prefers-reduced-motion:reduce) {video {transition:none}}
  `;
  layer.append(reflection);
  shadow.append(sheet, document.createElement('slot'));
  body.prepend(layer);
  body.classList.add('portfolio-backdrop-on');

  const clipFields = ['clip', 'title', 'project', 'demo', 'total', 'realistic'];
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  // Only crossing a scroll band changes the requested slot. Idle rotation can
  // advance independently without a resize or a one-pixel scroll resetting it.
  let band = 0, slot = 0, rotation;
  let preferHD = false;
  let active, current, incoming, outgoing;
  let frame, delay, timeout, fade;
  let foreground = false;
  let lastY = window.scrollY, drive = 0, boost = 0, rateTimer;

  function staticPreference() {
    return preference.matches || connection?.saveData || root.classList.contains('paused') ||
      root.dataset.motion === 'paused' || body.dataset.motion === 'paused';
  }
  function preferredQuality() {
    const slow = ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
    return !preferHD && !slow && innerWidth > 760 && innerWidth * devicePixelRatio >= 1920 ? 'url' : 'hd';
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
    clearTimeout(rotation);
    rotation = 0;
    clearTimeout(delay);
    delay = 0;
    clearTimeout(timeout);
    release(incoming);
    incoming = null;
  }
  function resetRate() {
    clearTimeout(rateTimer);
    rateTimer = drive = boost = 0;
    if (current && current.playbackRate !== 1) current.playbackRate = 1;
  }
  // Smooth the scroll impulse separately from layout. Stop ticking once the
  // video settles back to normal speed, even if the clip changed mid-scroll.
  function easeRate() {
    if (!current || current.paused || document.hidden || foreground || staticPreference()) return resetRate();
    boost += (drive - boost) * .35;
    drive *= .8;
    if (Math.max(drive, boost) < .005) return resetRate();
    const rate = 1 + Math.round(boost * 100) / 100;
    if (current.playbackRate !== rate) current.playbackRate = rate;
    rateTimer = setTimeout(easeRate, 50);
  }
  function onScroll() {
    schedule();
    const delta = Math.abs(window.scrollY - lastY);
    lastY = window.scrollY;
    if (!delta || !current || current.paused) return;
    drive = Math.min(.28, drive + delta / window.innerHeight);
    if (!rateTimer) easeRate();
  }
  function matchesTarget() {
    return current?.dataset.scene === active.key && Number(current.dataset.slot) === slot;
  }
  function stop(unload) {
    resetRate();
    cancelLoad();
    finishFade();
    current?.pause();
    // A foreground film can start just after the playlist advances, while
    // its next clip is still buffering. Keep the last frame of this scene
    // visible. On resume, sync() loads the requested slot if it differs.
    if (unload || current?.dataset.scene !== active?.key) {
      release(current);
      current = null;
      layer.removeAttribute('data-ready');
      for (const key of clipFields) delete layer.dataset[key];
    }
  }
  function advance() {
    if (incoming || delay || !active.clips.length || foreground || document.hidden || staticPreference()) return;
    cancelLoad();
    slot = (slot + 1) % active.clips.length;
    load();
  }
  function startRotation() {
    if (!rotation && active.clips.length > 1) {
      // Wall time remains reliable even during stalls, loops and missed timeupdates.
      const interval = current.dataset.project ? 5000 : current.dataset.clip === 'fallback' ? 2200 : 4200;
      rotation = setTimeout(() => {
        rotation = 0;
        advance();
      }, interval);
    }
  }

  function load(quality = preferredQuality()) {
    if (incoming || document.hidden || foreground || staticPreference()) return;
    finishFade();
    const stage = active;
    const {topic, src} = stage.scene;
    const index = slot;
    const clip = quality !== 'fallback' && stage.clips[index];
    if (!clip && stage.demoOnly) return;
    const video = document.createElement('video');
    incoming = video;
    video.playsInline = true;
    video.muted = video.defaultMuted = true;
    // Short demonstrations run to completion. Keep their final frame on screen
    // while the next shot buffers, instead of replaying the opening frames.
    video.loop = !clip?.project;
    video.preload = 'none';
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    video.dataset.scene = stage.key;
    video.dataset.topic = topic;
    video.dataset.slot = index;
    video.dataset.clip = clip ? index : 'fallback';
    video.dataset.total = stage.clips.length;
    if (clip?.realistic) video.dataset.realistic = 'true';
    video.dataset.title = clip ? clip.title : stage.scene.title;
    if (clip?.project) {
      video.dataset.project = clip.project;
      video.dataset.demo = clip.demo;
    }
    video.src = new URL(clip ? clip[quality] : src, site).href;
    shadow.append(video);

    function failed(error) {
      if (stage !== active || slot !== index || (video !== incoming && video !== current)) return;
      if (video === current && incoming) return;
      cancelLoad();
      if (error?.name === 'NotAllowedError') {
        stop(true);
        // Let the next ordinary interaction satisfy restrictive autoplay policies.
        window.addEventListener('pointerup', sync, {once: true});
        window.addEventListener('keydown', sync, {once: true});
      } else if (clip && quality === 'url') {
        preferHD = true;
        load('hd');
      } else if (clip && !stage.demoOnly) {
        load('fallback');
      } else {
        // Never substitute unrelated footage on a project. Retry the next
        // demonstration after a short delay, even if no media events arrive.
        stop(true);
        rotation = setTimeout(advance, 1500);
      }
    }
    video.addEventListener('error', failed);
    timeout = setTimeout(failed, quality === 'url' ? 3500 : 5500);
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
      for (const key of clipFields) {
        if (key in video.dataset) layer.dataset[key] = video.dataset[key];
        else delete layer.dataset[key];
      }
      startRotation();
      if (clip) video.addEventListener(clip.project ? 'ended' : 'timeupdate', () => {
        if (current !== video || stage !== active || slot !== index) return;
        if (video.ended || (!video.paused && video.currentTime >= video.duration - 1.1)) advance();
      });
      layer.dispatchEvent(new CustomEvent('portfolio:clip', {bubbles: true, detail: {video}}));
    }, failed);
  }

  function sync() {
    if (!active) return;
    if (staticPreference()) return stop(true);
    if (document.hidden || foreground) return stop(false);
    schedule();
    if (matchesTarget()) {
      if (current.paused) current.play().catch(() => {});
      startRotation();
    } else if (!delay && !rotation) {
      load();
    }
  }
  function select(stage, nextBand) {
    cancelLoad();
    const initial = !active;
    band = slot = nextBand;
    if (stage.demoOnly && current && (!current.dataset.project ||
        (stage.project && current.dataset.project !== stage.project))) stop(true);
    // Keep the outgoing shot in place while the new section starts its pan.
    for (const video of [current, outgoing]) {
      if (!video) continue;
      for (const prop of ['--scene-pan', '--scene-zoom']) {
        if (video.dataset.scene === stage.key) video.style.removeProperty(prop);
        else if (!video.style.getPropertyValue(prop)) video.style.setProperty(prop, layer.style.getPropertyValue(prop));
      }
    }
    active = stage;
    layer.dataset.scene = stage.key;
    layer.dataset.topic = stage.scene.topic;
    const poster = new URL(stage.scene.poster, site).href;
    layer.style.setProperty('--scene-poster', 'url(' + JSON.stringify(poster) + ')');
    // Skip brief intermediate sections during smooth anchor jumps or fast scrolling.
    if (initial) return sync();
    delay = setTimeout(() => { delay = 0; sync(); }, 130);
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
    // The opening is already partly in view at scrollY = 0. Give it a full
    // camera move from there. The scale covers the pan at both extremes.
    const hero = best.key === 'hero';
    const position = hero ? window.scrollY / Math.max(innerHeight * .5, bounds.bottom + window.scrollY - focus)
                          : (focus - bounds.top) / bounds.height;
    const progress = Math.min(1, Math.max(0, position));
    // A project card or page has a scroll band per clip. In the opening,
    // keep bands at least 150px apart so a small scroll only moves the camera.
    const length = best.clips.length;
    const count = best.project ? length : Math.min(length, Math.ceil(bounds.height / (innerHeight * .75)));
    const nextBand = hero ? Math.max(0, Math.min(length - 1, Math.floor(window.scrollY / 150)))
                          : Math.max(0, Math.min(count - 1, Math.floor(progress * count)));
    if (best !== active || nextBand !== band) select(best, nextBand);
    if (foreground) return;
    // Posters ignore these values. Keep them current so switching off data
    // saving starts the first video at the correct crop without a zoom jump.
    const strength = best.demoOnly ? .62 : 1;
    const pan = (hero ? -9 * progress : 6 - 15 * progress) * strength;
    const zoom = 1 + (hero ? .08 + .12 * progress : .14 + .07 * progress) * strength;
    layer.style.setProperty('--scene-pan', pan.toFixed(3) + '%');
    layer.style.setProperty('--scene-zoom', zoom.toFixed(4));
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
  window.addEventListener('scroll', onScroll, {passive:true});
  updateForeground();
  paint();
})();
