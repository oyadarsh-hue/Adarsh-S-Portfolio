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
    const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
    let lastProject, writing;
    // Measure the actual letter edges so even narrow letters and spaces
    // are revealed in one step without changing the width of the headline.
    function writeRole() {
      const range = document.createRange();
      const {left, width} = role.getBoundingClientRect();
      if (!width) return;
      range.setStart(role.firstChild, 0);
      const frames = [];
      for (let i = 0; i <= role.firstChild.length; ++i) {
        range.setEnd(role.firstChild, i);
        const edge = i ? range.getBoundingClientRect().right - left : 0;
        const inset = Math.max(0, 100 - 100 * edge / width);
        frames.push({clipPath:'inset(-10% ' + inset + '% -10% 0)', easing:'steps(1,end)'});
      }
      writing = role.animate(frames, {duration:role.textContent.length * 48, id:'write-role'});
    }
    function draw(project) {
      lastProject = project;
      const text = still.matches ? title : (focus[project] || title);
      if (role.dataset.project !== undefined && text === role.textContent && !still.matches) return;
      writing?.cancel();
      role.textContent = text;
      role.dataset.project = still.matches ? '' : project;
      if (!still.matches && role.animate) writeRole();
    }
    draw('assenttag');
    document.addEventListener('portfolio:clip', ({detail}) => {
      const {scene, project} = detail.video.dataset;
      if (scene === 'hero') draw(project);
    });
    still.addEventListener('change', () => draw(lastProject));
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
    '.work-index strong', '.summary-role', '.stage-nav a',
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
