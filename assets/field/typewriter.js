// Type the real, selectable introduction without replacing its text or
// rearranging the lines. A highlight conceals just the unwritten suffix.
(() => {
  'use strict';
  const line = document.querySelector('.intro-line');
  if (!line || !window.Highlight || !window.CSS?.highlights || !window.IntersectionObserver) return;
  const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  const letters = [];
  let time = 150;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    let offset = 0;
    for (const letter of node.data) {
      offset += letter.length;
      letters.push({node, offset, time});
      time += letter === ' ' ? 60 : letter === '-' ? 52 : 34;
    }
  }
  if (!letters.length) return;

  const tail = document.createRange();
  const caret = document.createRange();
  let frame, visible = false, started, count;
  function finish() {
    cancelAnimationFrame(frame);
    CSS.highlights.delete('intro-pending');
    line.classList.remove('typing');
    line.style.removeProperty('--cursor-x');
    line.style.removeProperty('--cursor-y');
    frame = null;
  }
  function position() {
    const {node, offset} = letters[Math.max(count - 1, 0)];
    caret.setStart(node, count ? offset : 0);
    caret.collapse(true);
    const rect = caret.getBoundingClientRect();
    const box = line.getBoundingClientRect();
    line.style.setProperty('--cursor-x', (rect.left - box.left) + 'px');
    line.style.setProperty('--cursor-y', (rect.top + rect.height / 2 - box.top) + 'px');
  }
  function tick(now) {
    started ??= now;
    const elapsed = now - started;
    if (elapsed >= time + 380) return finish();
    const previous = count;
    while (count < letters.length && letters[count].time <= elapsed) count++;
    if (previous !== count) {
      const {node, offset} = letters[count - 1];
      tail.setStart(node, offset);
      position();
    }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    if (frame || still.matches || document.hidden) return;
    started = null;
    count = 0;
    tail.selectNodeContents(line);
    CSS.highlights.set('intro-pending', new Highlight(tail));
    line.classList.add('typing');
    position();
    frame = requestAnimationFrame(tick);
  }
  // Replay only after leaving the introduction and coming back to it.
  // Changing the video or the color theme must never erase a sentence.
  new IntersectionObserver(([entry]) => {
    line.classList.add('ink-ready');
    if (!entry.isIntersecting) {
      visible = false;
      finish();
    } else if (!visible && entry.intersectionRatio >= .45) {
      visible = true;
      play();
    }
  }, {threshold:[0, .45]}).observe(line);
  still.addEventListener('change', () => { if (still.matches) finish(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
  line.addEventListener('pointerdown', finish);
  window.addEventListener('beforeprint', finish);
  window.addEventListener('resize', () => { if (frame) position(); });
  document.fonts?.ready.then(() => { if (frame) position(); });
})();
