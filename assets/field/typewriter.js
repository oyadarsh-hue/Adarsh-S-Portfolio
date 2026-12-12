// The first sentence in each sequence comes from the HTML. The rest are
// short enough to read independently of the rotating film behind them.
(() => {
  'use strict';
  if (!window.IntersectionObserver) return;
  const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  const ink = (text, color) => ({text, color});
  const lines = {
    intro: [
      ['In ', ink('AssentTag', 'build'), ', I use ', ink('face detection', 'vision'), ' to protect ', ink('people’s privacy', 'privacy'), ' in group photos.'],
      ['With ', ink('EpigraphiX-AI', 'writing'), ', I separate ', ink('Malayalam handwriting', 'build'), ' from the fibres of ', ink('palm leaves', 'vision'), '.'],
      ['I built ', ink('QuietNote', 'vision'), ' so only ', ink('one reader', 'privacy'), ' can open a note, even when two people click together.'],
      [ink('AegisForge-X', 'build'), ' connects a ', ink('code review finding', 'writing'), ' to the exact ', ink('source line', 'vision'), ' that triggered it.'],
      ['In ', ink('Deciphera', 'privacy'), ', I explain one ', ink('simulated Bitcoin transfer', 'build'), ' from ', ink('three perspectives', 'writing'), '.'],
      ['My internships took me from ', ink('Django APIs', 'vision'), ' to ', ink('React interfaces', 'build'), ' and ', ink('automated deployments', 'writing'), '.']
    ],
    assenttag: [
      ['A face match identifies the uploader. Other faces still need a consent check.'],
      ['Before sharing, the app hides faces that need protection.']
    ],
    'epigraphix-ai': [
      ['The challenge is telling a handwritten stroke apart from a palm-leaf fibre.'],
      ['OpenCV cleans the image before the pipeline isolates individual characters.']
    ],
    quietnote: [
      ['Two readers can open the same link at once. Only one receives the note.'],
      ['The sender can revoke a link before anyone claims the note.']
    ],
    'aegisforge-x': [
      ['Follow a finding back to the exact line of code that triggered it.'],
      ['Each report includes the rule, the location and a fingerprint of the source.']
    ],
    deciphera: [
      ['One simulated transfer becomes three explanations for different audiences.'],
      ['Follow the balance changes as the simulation moves from one round to the next.']
    ],
    about: [
      ['I work on photo privacy and computer vision.'],
      ['I graduated from GEC Thrissur in 2026.']
    ],
    research: [
      ['Which marks are Malayalam letters, and which are natural fibres?'],
      ['Can we isolate individual characters without losing their faintest strokes?']
    ],
    internships: [
      ['At Bluegen, I traced requests from Django endpoints to MySQL tables.'],
      ['At The Skybrisk, I built React screens for orders and invoices.'],
      ['At CODTECH, I automated builds and tests with GitHub Actions.']
    ],
    skills: [
      ['I use ', ink('OpenCV', 'vision'), ' to isolate handwritten strokes on palm leaves.'],
      ['I build order and invoice screens with ', ink('React', 'build'), '.'],
      ['I automate builds and tests with ', ink('GitHub Actions', 'writing'), '.']
    ],
    education: [
      ['I studied computer science in Thamarassery before moving to Thrissur for my MCA.'],
      ['My postgraduate projects explored photo privacy and Malayalam handwriting recognition.']
    ],
    contact: [
      ['Hiring a full-stack developer? I’d love to hear about the role.'],
      ['Working on computer vision? Tell me about your project.']
    ]
  };

  // Keep every possible line in the same grid cell. CSS reserves the untyped
  // suffix, so completed words never jump to a different row mid-sentence.
  function makeLine(chunks) {
    const line = document.createElement('span');
    line.className = 'type-line';
    line.setAttribute('aria-hidden', 'true');
    let length = 0;
    const parts = chunks.map(chunk => {
      const {text, color} = typeof chunk === 'string' ? {text:chunk} : chunk;
      const part = document.createElement('span');
      part.className = 'type-piece' + (color ? ' ' + color : '');
      part.dataset.tail = text;
      const prefix = document.createTextNode('');
      part.append(prefix);
      line.append(part);
      const start = length;
      length += text.length;
      return {part, prefix, text, start};
    });
    function draw(count, pen) {
      let cursor = parts[0].part;
      for (const {part, prefix, text, start} of parts) {
        const n = Math.max(0, Math.min(text.length, count - start));
        if (n > 0) cursor = part;
        if (n === prefix.length) continue;
        prefix.data = text.slice(0, n);
        part.dataset.tail = text.slice(n);
      }
      if (pen.parentNode !== cursor) cursor.append(pen);
    }
    return {line, length, draw};
  }

  const fields = new Map();
  function createField(el) {
    const key = el.dataset.typeCycle;
    const source = document.createElement('span');
    source.className = 'type-source';
    source.append(...el.childNodes);
    const first = Array.from(source.childNodes, n => ink(n.textContent, n.className));
    const messages = [first, ...lines[key]].map(makeLine);
    const pen = document.createElement('i');
    pen.className = 'type-pen';
    el.append(source, ...messages.map(m => m.line));
    el.classList.add('type-cycle');
    // The visible copies are decorative. Screen readers keep one complete,
    // unchanged sentence even while the next letter is appearing.
    const hero = key === 'intro';
    let index = 0, timer, visible = false;
    let current = messages[index];

    function type() {
      el.dataset.message = index;
      current.line.classList.add('is-current');
      animate('typing', current.length * (hero ? 30 : 26), () => {
        el.dataset.phase = 'reading';
        timer = setTimeout(() => animate('erasing', 680, next), hero ? 2150 : 2600);
      });
    }
    function animate(phase, duration, done) {
      el.dataset.phase = phase;
      const start = performance.now();
      function step() {
        const fraction = Math.min(1, (performance.now() - start) / duration);
        const progress = phase === 'typing' ? fraction : 1 - fraction;
        current.draw(Math.round(current.length * progress), pen);
        if (fraction >= 1) done();
        else timer = setTimeout(step, phase === 'typing' ? 25 : 22);
      }
      step();
    }
    function next() {
      current.line.classList.remove('is-current');
      index = (index + 1) % messages.length;
      current = messages[index];
      type();
    }
    function stop() {
      clearTimeout(timer);
      pen.remove();
      current.line.classList.remove('is-current');
      delete el.dataset.phase;
    }
    function sync(inView = visible) {
      visible = inView;
      if (!visible || document.hidden) stop();
      else if (!el.dataset.phase) {
        el.classList.add('ink-ready');
        type();
      }
    }
    function destroy() {
      stop();
      el.classList.remove('type-cycle', 'ink-ready');
      el.replaceChildren(...source.childNodes);
      delete el.dataset.message;
    }
    return {sync, destroy};
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) fields.get(entry.target)?.sync(entry.isIntersecting);
  });
  function configure() {
    observer.disconnect();
    for (const field of fields.values()) field.destroy();
    fields.clear();
    if (still.matches) return;
    for (const el of document.querySelectorAll('[data-type-cycle]')) {
      fields.set(el, createField(el));
      observer.observe(el);
    }
  }
  document.addEventListener('visibilitychange', () => {
    for (const field of fields.values()) field.sync();
  });
  still.addEventListener('change', configure);
  configure();
})();
