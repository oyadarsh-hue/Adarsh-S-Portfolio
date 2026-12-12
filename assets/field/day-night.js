(() => {
  'use strict';
  const button = document.querySelector('#themeToggle, #themeButton, #theme');
  if (!button) return;
  const scene = document.createElement('span');
  scene.className = 'day-night-scene';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = '<span class="night-range"></span><span class="celestial-body solar-disc"></span><span class="celestial-body lunar-disc"></span><span class="horizon"></span>';
  button.append(scene);
  button.classList.add('day-night');
  if (window.CSS?.registerProperty && CSS.supports("mask-image", "radial-gradient(black,transparent)")) {
    document.documentElement.classList.add("soft-light");
  }

  const root = document.documentElement;
  const instant = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  let current;
  const clear = () => {
    current = null;
    root.classList.remove('changing-theme');
    for (const prop of ['--sky-x', '--sky-y', '--sky-radius']) root.style.removeProperty(prop);
  };
  instant.addEventListener('change', () => { if (instant.matches) current?.skipTransition(); });

  // The native theme handlers still own storage, system settings and ARIA.
  // Only the actual theme button triggers the circular sunrise / nightfall.
  window.transitionTheme = apply => {
    current?.skipTransition();
    if (instant.matches || document.hidden) return apply();
    if (!document.startViewTransition) {
      apply();
      document.body.animate?.([{opacity: .8}, {opacity: 1}], {duration: 290});
      return;
    }
    const bounds = button.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth-x), Math.max(y, innerHeight-y));
    root.style.setProperty('--sky-x', x + 'px');
    root.style.setProperty('--sky-y', y + 'px');
    root.style.setProperty('--sky-radius', Math.ceil(radius) + 'px');
    root.classList.add('changing-theme');
    let updated = false;
    const commit = () => { if (!updated) { updated = true; apply(); } };
    try {
      const transition = document.startViewTransition(commit);
      current = transition;
      transition.ready.catch(() => {}); // A second click can skip this transition.
      const finish = () => { if (current === transition) { commit(); clear(); } };
      transition.finished.then(finish, finish);
    } catch {
      clear();
      commit();
    }
  };
})();
