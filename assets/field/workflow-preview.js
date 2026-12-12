// Mirror the active demo. The backdrop owns playback, quality and loading.
(() => {
  'use strict';
  const backdrop = document.querySelector('.portfolio-backdrop');
  if (!backdrop?.shadowRoot || !HTMLVideoElement.prototype.requestVideoFrameCallback ||
      !window.IntersectionObserver) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const targets = new Map();
  let playing, frame;

  function clear(target) {
    const {figure, canvas, caption, artwork} = target;
    if (playing?.target === target) cancel();
    if (!canvas.isConnected) return;
    figure.classList.remove('showing-demo');
    canvas.remove();
    caption.remove();
    canvas.width = 0;
    artwork?.setAttribute('aria-pressed', 'true');
  }

  function cancel() {
    if (playing && frame !== undefined) playing.video.cancelVideoFrameCallback(frame);
    frame = undefined;
    playing = null;
  }

  function display(target, video) {
    const {figure, canvas, caption, image, artwork} = target;
    const step = Number(target.overview ? video.dataset.clip : video.dataset.demo) + 1;
    const total = Number(video.dataset.total);
    caption.dataset.step = step;
    caption.querySelector('.demo-step').textContent =
      String(step).padStart(2, '0') + (target.overview ? '/' : ' / ') + String(total).padStart(2, '0');
    const segments = caption.querySelector('.demo-segments');
    if (segments) {
      if (segments.childElementCount !== total) {
        segments.replaceChildren(...Array.from({length: total}, () => document.createElement('i')));
      }
      segments.querySelectorAll('i').forEach((item, i) => item.toggleAttribute('data-active', i + 1 === step));
    }
    caption.querySelector('.demo-title').textContent = target.overview
      ? window.portfolioScenes.pages['projects/' + video.dataset.project + '.html'].title
      : video.dataset.title;
    if (!canvas.isConnected) {
      image.append(canvas);
      figure.querySelector('figcaption, .demo-caption').prepend(caption);
      artwork?.setAttribute('aria-pressed', 'false');
      figure.classList.add('showing-demo');
    }
  }

  function mirror(video = backdrop.shadowRoot.querySelector('video[data-current]')) {
    if (playing?.video === video) return;
    // Leave the previous canvas intact until its card leaves the viewport.
    cancel();
    const target = targets.get(video?.dataset.scene);
    if (!target?.visible || target.manual || (!target.overview && video.dataset.project !== target.project) ||
        (!target.artwork && target.figure.contains(document.activeElement)) ||
        !video.hasAttribute('data-current') || reduced.matches || navigator.connection?.saveData) return;

    const {canvas, image} = target;
    const context = canvas.getContext('2d', {alpha: false});
    if (!context) return;
    // Bound the backing store to the displayed frame, even on a 4K source.
    const scale = Math.ceil(image.clientWidth * devicePixelRatio / 16);
    const unit = Math.min(scale, Math.floor(video.videoWidth / 16), 120);
    if (unit <= 0) return;
    if (canvas.width !== unit * 16) {
      canvas.width = unit * 16;
      canvas.height = unit * 9;
    }

    let first = true;
    playing = {target, video};
    function draw() {
      if (playing?.video !== video || !video.hasAttribute('data-current')) return;
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        try {
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
        } catch {
          clear(target);
          return;
        }
        if (first) {
          display(target, video);
          first = false;
        }
      }
      frame = video.requestVideoFrameCallback(draw);
    }
    draw();
  }

  for (const figure of document.querySelectorAll('[data-folio-proof], [data-case-plate], .demo-monitor')) {
    const overview = figure.matches('.demo-monitor');
    const card = figure.closest('.project-card[data-pf]');
    const project = card?.dataset.pf || figure.closest('main[data-project]')?.dataset.project;
    const image = figure.querySelector('.folio-proof-image, #plate-artwork, .demo-screen');
    if ((!overview && !project) || !image) continue;

    const canvas = document.createElement('canvas');
    canvas.className = 'workflow-preview';
    canvas.setAttribute('aria-hidden', 'true');
    const caption = document.createElement('span');
    caption.className = 'workflow-caption';
    caption.innerHTML = '<span class="demo-step"></span><span class="demo-title"></span>' +
      (overview ? '' : '<span class="demo-segments" aria-hidden="true"></span>');
    const artwork = figure.querySelector('[data-plate-view="artwork"]');
    const target = {project, image, figure, canvas, caption, artwork, overview};
    targets.set(overview ? 'hero' : card?.id || 'projects/' + project + '.html', target);

    // Respect a deliberate switch to the original still or workflow diagram.
    figure.addEventListener('click', event => {
      if (!event.target.closest('[data-plate-view], [data-proof-view]')) return;
      target.manual = true;
      clear(target);
    }, true);
  }

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const target = [...targets.values()].find(item => item.figure === entry.target);
      target.visible = entry.isIntersecting;
      if (!target.visible) {
        // Keep the case cover's geometry fixed when scrolling past it. Cards
        // can release their pixel buffers because their caption is reserved.
        if (playing?.target === target) cancel();
        if (!target.artwork) clear(target);
      }
    }
    mirror();
  }, {rootMargin: '24px 0px'});
  for (const target of targets.values()) visibility.observe(target.figure);

  document.addEventListener('portfolio:clip', event => mirror(event.detail.video));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel();
    else mirror();
  });
  function reset() {
    for (const target of targets.values()) clear(target);
    mirror();
  }
  reduced.addEventListener('change', reset);
  navigator.connection?.addEventListener('change', reset);
})();
