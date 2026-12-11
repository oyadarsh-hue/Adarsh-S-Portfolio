(() => {
  'use strict';

  window.createPortfolioViewer = function createPortfolioViewer({onPlay, onCollapse, onExpand}) {
    const main = document.querySelector('main');
    const viewer = document.createElement('div');
    viewer.className = 'portfolio-film-viewer';
    viewer.setAttribute('role', 'region');
    viewer.setAttribute('aria-label', 'Current section animation');
    viewer.innerHTML = `
      <div class="portfolio-film-band">
        <span class="portfolio-film-title"></span>
        <div class="portfolio-film-frame" id="portfolio-inline-film"></div>
        <div class="portfolio-film-actions">
          <button type="button" class="portfolio-motion-toggle"></button>
          <button type="button" class="portfolio-film-expand" aria-haspopup="dialog"></button>
          <button type="button" class="portfolio-film-collapse" aria-expanded="true" aria-controls="portfolio-inline-film"></button>
        </div>
      </div>`;

    // Keep the sticky band in the page scrollport, including on the nested 404 layout.
    const anchor = main?.closest('body > *');
    if (anchor) anchor.before(viewer);
    else document.body.prepend(viewer);

    const dialog = document.createElement('dialog');
    dialog.className = 'portfolio-film-dialog';
    dialog.setAttribute('aria-labelledby', 'portfolio-expanded-title');
    dialog.innerHTML = `
      <div class="portfolio-film-dialog-content">
        <div class="portfolio-film-frame"></div>
        <div class="portfolio-film-dialog-tools">
          <span class="portfolio-film-title" id="portfolio-expanded-title"></span>
          <div class="portfolio-film-actions">
            <button type="button" class="portfolio-expanded-play"></button>
            <button type="button" class="portfolio-film-close"></button>
          </div>
        </div>
      </div>`;
    document.body.append(dialog);

    const title = viewer.querySelector('.portfolio-film-title');
    const expandedTitle = dialog.querySelector('.portfolio-film-title');
    const inlineSurface = viewer.querySelector('.portfolio-film-frame');
    const expandedSurface = dialog.querySelector('.portfolio-film-frame');
    const play = viewer.querySelector('.portfolio-motion-toggle');
    const expandedPlay = dialog.querySelector('.portfolio-expanded-play');
    const expand = viewer.querySelector('.portfolio-film-expand');
    const collapse = viewer.querySelector('.portfolio-film-collapse');
    const close = dialog.querySelector('.portfolio-film-close');

    const paths = {
      pause: '<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',
      play: '<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
      expand: '<path d="M14 4h6v6m0-6-6 6M10 20H4v-6m0 6 6-6"/>',
      collapse: '<path d="m6 15 6-6 6 6"/>',
      show: '<path d="m6 9 6 6 6-6"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
    };
    function setButton(button, icon, text, label) {
      button.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" ' +
        'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
        'aria-hidden="true" focusable="false">' + paths[icon] + '</svg><span>' + text + '</span>';
      button.setAttribute('aria-label', label);
      button.title = label;
    }
    setButton(expand, 'expand', 'Expand', 'Expand animation');
    setButton(close, 'close', 'Close', 'Close expanded animation');
    setButton(collapse, 'collapse', 'Hide', 'Hide animation viewer');

    let collapsed = false;
    let playing;
    let available = true;
    function setPlaying(active) {
      if (playing === Boolean(active)) return;
      playing = Boolean(active);
      for (const button of [play, expandedPlay]) {
        setButton(button, playing ? 'pause' : 'play', playing ? 'Pause' : 'Play',
          playing ? 'Pause animation' : 'Play animation');
        button.setAttribute('aria-pressed', String(!playing));
      }
    }
    setPlaying(false);
    play.addEventListener('click', onPlay);
    expandedPlay.addEventListener('click', onPlay);

    // Scroll targets should clear both the site navigation and this film band.
    const root = document.documentElement;
    root.classList.add('has-portfolio-film');
    const header = document.querySelector('body > .mast, body > .folio-head, body > .studio-top');
    function measure() {
      const style = header && getComputedStyle(header);
      const pinned = style && (style.position === 'sticky' || style.position === 'fixed');
      const top = pinned ? header.offsetHeight + (parseFloat(style.top) || 0) : 0;
      root.style.setProperty('--portfolio-film-top', top + 'px');
      root.style.setProperty('--portfolio-film-offset', top + viewer.offsetHeight + 'px');
    }
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(measure);
      observer.observe(viewer);
      if (header) observer.observe(header);
    }
    window.addEventListener('resize', measure);
    measure();

    collapse.addEventListener('click', () => {
      collapsed = !collapsed;
      viewer.toggleAttribute('data-collapsed', collapsed);
      inlineSurface.hidden = collapsed;
      collapse.setAttribute('aria-expanded', String(!collapsed));
      setButton(collapse, collapsed ? 'show' : 'collapse', collapsed ? 'Show animation' : 'Hide',
        collapsed ? 'Show animation' : 'Hide animation viewer');
      measure();
      onCollapse(collapsed);
    });
    expand.addEventListener('click', () => {
      if (!available || dialog.open) return;
      dialog.showModal();
      document.documentElement.classList.add('portfolio-film-expanded');
      onExpand(true);
      close.focus({preventScroll: true});
    });
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      document.documentElement.classList.remove('portfolio-film-expanded');
      onExpand(false);
      if (available) expand.focus({preventScroll: true});
    });

    return {
      inlineSurface, expandedSurface,
      get collapsed() { return collapsed; },
      get expanded() { return dialog.open; },
      setPlaying,
      setScene(key, text, color, posterUrl) {
        title.textContent = expandedTitle.textContent = text;
        const poster = posterUrl ? 'url(' + JSON.stringify(posterUrl) + ')' : 'none';
        for (const surface of [viewer, dialog]) {
          surface.dataset.scene = key;
          surface.style.setProperty('--film-accent', color || '#edb987');
          surface.style.setProperty('--film-poster', poster);
        }
      },
      setAvailable(value) {
        available = Boolean(value);
        if (!available && dialog.open) dialog.close();
        // Leave the band in flow while the scroll focus crosses a gap between chapters.
        expand.disabled = play.disabled = !available;
      },
    };
  };
})();
