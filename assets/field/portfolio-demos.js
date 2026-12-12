// Each group follows the steps shown in its case study. Both renditions are silent.
(() => {
  const steps = {
    'assenttag': ['Facial landmarks', 'Uploader matching', 'Privacy masking'],
    'epigraphix-ai': ['Palm-leaf scan', 'Fibre removal', 'Glyph segmentation'],
    'quietnote': ['Single-use link', 'Concurrent requests', 'Atomic claim'],
    'aegisforge-x': ['Comment masking', 'Source coordinates', 'Evidence hash'],
    'deciphera': ['Simulated transfer', 'State change', 'Three perspectives']
  };
  window.portfolioDemos = Object.fromEntries(Object.entries(steps).map(([project, titles]) => [
    project, titles.map((title, i) => {
      const file = project + '-' + (i + 1) + '.mp4';
      return {title, hd: 'assets/workflows/' + file, url: 'assets/workflows/uhd/' + file};
    })
  ]));
})();
