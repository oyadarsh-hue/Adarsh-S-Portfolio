// Each case opens with four studio scenes, then the original illustrated steps.
// Keep file numbers stable so previous links still work.
(() => {
  const steps = {
    'assenttag': {
      studio: ['Detect faces', 'Compare identities', 'Request consent', 'Apply privacy masks'],
      diagrams: ['Facial landmarks', 'Uploader matching', 'Privacy masking']
    },
    'epigraphix-ai': {
      studio: ['Inspect the leaf', 'Separate strokes', 'Isolate glyphs', 'Review characters'],
      diagrams: ['Palm-leaf scan', 'Fibre removal', 'Glyph segmentation']
    },
    'quietnote': {
      studio: ['Compose a note', 'Set access rules', 'Claim a link', 'Revoke a share'],
      diagrams: ['Single-use link', 'Concurrent requests', 'Atomic claim']
    },
    'aegisforge-x': {
      studio: ['Review files', 'Inspect source', 'Trace a proof', 'Export evidence'],
      diagrams: ['Comment masking', 'Source coordinates', 'Evidence hash']
    },
    'deciphera': {
      studio: ['Set an amount', 'Follow a round', 'Test an oracle', 'Compare narratives'],
      diagrams: ['Simulated transfer', 'State change', 'Three perspectives']
    }
  };
  window.portfolioDemos = Object.fromEntries(Object.entries(steps).map(([project, {studio, diagrams}]) => {
    function clip(title, number, realistic) {
      const file = project + '-' + number + '.mp4';
      return {title, realistic, hd: 'assets/workflows/' + file, url: 'assets/workflows/uhd/' + file};
    }
    return [project, [
      ...studio.map((title, i) => clip(title, diagrams.length + i + 1, true)),
      ...diagrams.map((title, i) => clip(title, i + 1, false))
    ]];
  }));
})();
