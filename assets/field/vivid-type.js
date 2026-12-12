// Keep the accessible job title steady. The visible second line follows
// the project actually playing, including failover and reverse scrolling.
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const role = document.querySelector('.hero-role .role-text');
  if (role) {
    const title = role.textContent;
    const label = role.cloneNode(true);
    label.className = 'role-label';
    role.before(label);
    role.setAttribute('aria-hidden','true');
    const focus = {
      'epigraphix-ai': 'Computer Vision',
      quietnote: 'Full-Stack Development',
      'aegisforge-x': 'Code Analysis',
      deciphera: 'Blockchain Simulation'
    };
    let lastProject;
    function draw(project) {
      lastProject = project;
      const text = reduced.matches ? title : (focus[project] || title);
      if (text === role.textContent) return;
      role.textContent = text;
      role.dataset.project = reduced.matches ? '' : project;
      if (!reduced.matches && role.animate) {
        role.replaceChildren(...text.split(/(\s+)/).map((word, i) => {
          if (!word.trim()) return document.createTextNode(word);
          const span = document.createElement('span');
          span.textContent = word;
          span.animate([
            {transform:'perspective(9em) translateY(.55em) rotateX(-56deg)', opacity:0},
            {transform:'perspective(9em) translateY(0) rotateX(0)', opacity:1}
          ], {duration:670, delay:i*65, fill:'backwards',
            easing:'cubic-bezier(.16,.78,.19,1)', id:'write-role'});
          return span;
        }));
      }
    }
    document.addEventListener('portfolio:clip', ({detail}) => {
      const {scene, project} = detail.video.dataset;
      if (scene === 'hero') draw(project);
    });
    reduced.addEventListener('change', () => draw(lastProject));
  }

  // Keep the photo effects tied to visibility, independently of the lettering.
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const surfaces = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      target.classList.toggle('in-view', isIntersecting);
    }
  });
  document.querySelectorAll([
    '.studio-width.hero', '.work-index', '.lo-footer', '.folio-plate-image', '.folio-proof-image',
    '.experience-image', '.lower-campus-window', '.plate-aperture'
  ].join(',')).forEach(el => surfaces.observe(el));
  // Animate existing text blocks once. Keeping their original nodes preserves
  // line breaks, selection, links and the labels on interactive controls.
  const titles = 'h1, h2, h3, h4, h5, h6';
  const blocks = [
    titles, 'p', 'blockquote', 'figcaption', 'dt', 'dd', 'li', 'summary',
    'th', 'td', '.folio-plate-label', '.screen-description', '.workflow-caption',
    '.lo-line-text', '.chapter-label', '.lo-meta', '.story-caption', '.reach span',
    '.work-index strong', '.hero-role .role-text', '.summary-role', '.stage-nav a',
    '.lo-explore > a', '.lo-top', '.lo-contact-links a', '.lo-mail',
    '.card-links a', '.button', '.studio-button', 'header nav a', 'footer a'
  ].join(', ');
  const seen = new IntersectionObserver(entries => {
    let order = 0;
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      if (reduced.matches || target.matches(':focus-within') || document.hidden) continue;
      const heading = target.matches(titles);
      const link = target.matches('a, summary');
      // Controls remain stationary so a pointer can always reach them.
      const frames = link ? [{opacity:.48}, {opacity:1}] : [
        {translate:heading ? '0 .5em' : '0 .66em', opacity:heading ? .18 : .34},
        {translate:'0 0', opacity:1}
      ];
      target.animate(frames, {
        id:heading ? 'section-title' : 'copy-in',
        duration:heading ? 760 : link ? 460 : 570,
        delay:Math.min(order++, 5)*50, fill:'backwards',
        easing:'cubic-bezier(.16,.76,.25,1)'
      });
    }
  }, {threshold:.08});
  const observed = new WeakSet();
  for (const el of document.querySelectorAll(blocks)) {
    if (!el.textContent.trim() || el.closest('template, [aria-hidden=true], [aria-live], .field-index')) continue;
    // Preserve the title choreography and scroll-linked captions already on
    // the page. Avoid a second reveal inside a parent that will be animated.
    if (el.matches('#hero-title, .hero-role, .intro-line, [data-atelier-title], [data-motion-title], .scroll-type, #sceneName')) continue;
    if (el.closest('[data-atelier-title], [data-motion-title]')) continue;
    if (el.matches('li, dd, figcaption, blockquote, .story-caption') && el.querySelector('p, h2, h3, h4, li, .screen-description, button')) continue;
    if (observed.has(el.parentElement.closest(blocks))) continue;
    observed.add(el);
    seen.observe(el);
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      for (const animation of document.getAnimations()) {
        if (['write-role','section-title','copy-in'].includes(animation.id)) animation.cancel();
      }
    }
  });
})();
