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

  // Reveal headings once as they enter the viewport without reflowing text.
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
  const seen = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      if (reduced.matches || target.matches(':target')) continue;
      target.animate([
        {translate:'0 .55em', opacity:.2},
        {translate:'0 0', opacity:1}
      ], {id:'section-title', duration:780, easing:'cubic-bezier(.18,.8,.32,1)'});
    }
  }, {threshold:.22});
  document.querySelectorAll([
    '.pf-title h3', '.folio-gallery-inner .plate-head h2', '.story-heading h2',
    '.lo-head h2', '.experience-intro h2', '.lo-panorama-ink h2',
    '.lo-skill-heading h2', '.lo-cert-heading h2', '.folio-contact-head h2',
    '.case-v3 .chapter > h2', '.tool-section h2', '.summary-section h2',
    '.studio-page .step-head h2'
  ].join(',')).forEach(heading => seen.observe(heading));
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      for (const animation of document.getAnimations()) {
        if (animation.id === 'write-role' || animation.id === 'section-title') animation.cancel();
      }
    }
  });
})();
