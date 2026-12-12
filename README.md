# Adarsh S — Engineering, AI & Research

## Current visual design

The opening pairs a studio-style AI adaptation of Adarsh’s headshot with original animations of his five projects. The original JPEG remains in About and the recruiter overview. Four shortcuts pair photographs with original 3D renders of a laptop, briefcase, mortarboard and tools. The headline types a role for the project on screen. The introduction cycles through seven sentences. All five project descriptions and six other sections have their own typing sequences. Each line types, holds for reading and erases before the next one starts. The layout reserves space for the longest variant. Offscreen fields and hidden tabs stop their timers. Screen readers, reduced motion, forced colors, print and pages without JavaScript retain the original text. Headings, labels, links and body text enter in short sequences when first scrolled into view. Screen readers and visitors who prefer reduced motion get the stable title “Software Engineer”. The gallery below still rotates the five credited development photos.

The larger header switch shows the sun setting and the moon rising over the same mountain ridge. A soft sweep of warm or cool light starts at the switch when you change themes. Browsers without the View Transition API use a quick fade. Reduced motion and forced colors skip the sweep. Both follow the system setting until a visitor chooses a theme. The site remembers that choice across pages in local storage. The favicon uses the vector logo in `assets/field/mark.svg`. The header and footer share a 1350 × 725 Blender render of the beveled AS monogram in `assets/field/objects/monogram.webp`.

The introduction and project sections play **35 original videos** from `assets/workflows/`. Each project opens with four new 3D studio scenes (files 4–7), followed by three animated diagrams (files 1–3). The scenes show simulated interfaces with sample data, including fictional faces for AssentTag. They combine 4K screen graphics with 1920 × 1080 rendered workspaces. Light mode concentrates the tint behind the text so the surroundings retain their color.

| Project | Studio sequence | Animated diagrams |
| --- | --- | --- |
| AssentTag | Detect faces, compare identities, request consent and apply masks | Facial landmarks, uploader matching and privacy masking |
| EpigraphiX-AI | Inspect a palm leaf, separate strokes, isolate glyphs and review characters | Malayalam lines, adaptive thresholding and glyph segmentation |
| QuietNote | Compose a note, set access rules, claim a link and revoke a share | Single-use links, concurrent readers and atomic updates |
| AegisForge-X | Review files, inspect source, trace a proof and export evidence | Comment masking, source coordinates and a SHA-256 fingerprint |
| Deciphera | Set an amount, follow a round, test an oracle and compare narratives | Simulated transfers, state changes and explanations for three audiences |

The homepage cycles through all five projects before starting the next step of each. The counter beside the portrait identifies the current clip. Each card and case study plays only its own seven clips. Scrolling through a project selects its steps in either direction. When scrolling stops, the playlist keeps advancing. The inline frames use the same video decoder as the background. Each silent clip lasts 4.5 seconds at 24 fps and ships as both 3840 × 2160 and 1280 × 720 H.264. `assets/field/portfolio-demos.js` defines the playlists. If a video fails, the player retries in HD and then skips to the next animation.

Other sections use a collection of 50 silent background clips across ten topics. The footage illustrates the work, skills and settings. It does not document Adarsh’s actual classes or employers. The named schools and internship albums keep their own photographs.

- `assets/field/portfolio-clips.js` lists each creator, original [Pexels](https://www.pexels.com/license/) source and local video paths. The four shortcut images are frame grabs from these sources.
- `assets/field/portfolio-scenes.js` assigns playlists, backup loops and still images to sections and pages. `portfolio-motion.js` loads one active clip, briefly overlapping the next for a crossfade. Backgrounds have no playback buttons.
- The clips are up to eight seconds long and encoded as H.264 at 24 fps. They retain their original 3840 × 2160 resolution in `assets/ambient/uhd/`. The player selects UHD at 1920 physical pixels or wider, with 1280 × 720 files for smaller displays, narrow viewports, slow connections or UHD playback failures.
- Scrolling changes the camera position and magnification within each section. Playback speeds up to 1.28× while scrolling, then eases back to 1×.
- Backgrounds pause while a film or narration plays and while the tab is hidden. Reduced motion and data saving select still posters. No external video host or player library is required.
- The cover layout lives in `assets/field/cover.css`. The moving frame highlights and project-colored edge lighting use `finishes.css` and the vector mask in `filaments.svg`. The shared button and frame palette is in `portfolio-colors.css`, with page-specific styles in `portfolio-backdrop-home.css` and `portfolio-backdrop-pages.css`.

The 21 independent film players each offer three selectable stills from their footage. The two premieres, thirteen topic films, two long documentaries and four archive reels have HD and 3840 × 2160 versions. The case studies use the same film and frame controls.

Audio Studio and the film panels share language and recording selection. The panels distinguish translated wording, the voice and its region, show both the English and selected scripts, and can open Audio Studio for exports. Where available, packaged narration plays directly. Translation of uploaded recordings, transcription and additional synthesized voices depend on the language and browser. The description and narration credits are in the audio asset folders, and `ICON-LICENSES.txt` identifies the contact icons.

A personal portfolio for Adarsh S. Static HTML, CSS and JavaScript, compatible with GitHub Pages at **https://oyadarsh-hue.github.io/Adarsh-S-Portfolio/**.

### Photography and footage credits

The theme switch uses an AI-generated pair of mountain panoramas and [Moon Phase and Libration, 2024](https://svs.gsfc.nasa.gov/5187/) by NASA’s Scientific Visualization Studio. The local Moon image is [frame 591](https://svs.gsfc.nasa.gov/vis/a000000/a005100/a005187/frames/730x730_1x1_30p/moon.0591.jpg). The photographs under the four Blender miniatures come from the credited footage below.

The new video files and stills in `assets/ambient/` are used under the [Pexels License](https://www.pexels.com/license/). The MIT license for the site code does not apply to the stock footage. The original publications and authors for all 50 clips are in [the playlist](assets/field/portfolio-clips.js). The following clips also supply still frames.

- **Workspace** — [Modern Workspace with Coding and Note-taking](https://www.pexels.com/video/modern-workspace-with-coding-and-note-taking-34160315/) by Jakub Zerdzicki
- **Projects** — [Modern Desktop Coding Setup with Neon Glow](https://www.pexels.com/video/modern-desktop-coding-setup-with-neon-glow-34279721/) by Jakub Zerdzicki
- **Internships** — [People Checking Out the Programming in a Computer](https://www.pexels.com/video/people-checking-out-the-programming-in-a-computer-8632606/) by Kampus Production
- **Education** — [Modern Library Interior with Glass Elevator](https://www.pexels.com/video/modern-library-interior-with-glass-elevator-34345704/) by Atif Dar
- **Skills** — [Vibrant Abstract Fiber Optic Lights Display](https://www.pexels.com/video/vibrant-abstract-fiber-optic-lights-display-33717724/) by Pachon in Motion

## Included

- New engineering lab at `lab.html`: step through competing one-time note readers and compute/compare real SHA-256 digests in the browser.
- New opportunity workbench at `workbench.html`: map requirement terms to evidence, compare up to three projects, share a selection and export a tailored project brief as text or print/PDF.
- A concise recruiter overview at `recruiter.html`, with CV, contact, printable summary and project evidence.
- Role-based project filters, searchable tools/topics, shareable filter URLs and accessible result announcements.
- Implementation and test-source links, review scenarios, scope and next engineering steps for every case study.
- Supplied portrait and updated, original CV PDF.
- Hero, profile, projects, experience, research, toolkit, certifications, education, GitHub and contact.
- Five case studies: AssentTag, EpigraphiX-AI, AegisForge-X, Deciphera and QuietNote.
- Verified IJRASET publication link and DOI metadata.
- Dark/light themes, responsive navigation, skill filters and expandable credentials.
- Automatic scroll and text effects that follow the device’s reduced-motion preference.
- Keyboard navigation, visible focus, semantic content and no-JavaScript fallbacks.
- Canonical URLs, social preview, JSON-LD, favicon, sitemap and robots file.

## Run locally

No build step, framework or runtime dependencies are needed. From the repository directory:

```sh
python -m http.server 8000
```

Open **http://localhost:8000/**. Use `python3` if needed on macOS/Linux. Opening `index.html` directly also works, but a local server is recommended.

Optional structural verification, using Node.js:

```sh
node scripts/check-site.mjs
node scripts/check-backgrounds.mjs
node scripts/check-recruiter.mjs
node scripts/check-tools.mjs
node --check assets/field/home.js
node --check assets/field/interior.js
```

## GitHub Pages

1. Keep these files at the repository root on `main`.
2. In **Settings → Pages**, choose **Deploy from a branch**, **main**, **/(root)**.
3. Save and wait for the Pages deployment to finish.
4. Check the homepage, a nested case-study URL and `assets/docs/Adarsh_S_CV.pdf`.

The `.nojekyll` file is intentional. Relative assets and links support the repository subdirectory. The 404 page uses the explicit public portfolio URL because it can be served at arbitrary nested paths.

## Editing

| File | Purpose |
|---|---|
| `index.html` | Homepage and structured data |
| `assets/field/home.css`, `lower.css`, `interior.css` | Current design, typography and motion |
| `assets/field/home.js`, `lower.js`, `interior.js` | Theme switches, film player and interactions |
| `assets/js/motion.js` | Portrait tilt, scroll depth and typewriter motion |
| `assets/js/choreography.js` | Drag spring, sequential experience and heading typing |
| `assets/images/adarsh-s.jpeg` | Original supplied portrait |
| `assets/images/social-preview.png` | Social sharing image |
| `assets/docs/Adarsh_S_CV.pdf` | Original replacement CV |
| `projects/*.html` | Five standalone case studies |
| `sitemap.xml`, `robots.txt`, `404.html` | Search and hosting support |
| `scripts/check-site.mjs` | Dependency-free structural verification |
| `VERIFICATION.md` | Test results, provenance and limitations |

The initial theme follows the system appearance. The chosen theme is saved locally when storage is available. Movement follows the system setting. Content stays readable if scripts or storage are disabled. Contact opens the visitor’s email application; no contact backend or inert form is included.

The supplied portrait is centered, gently animated and displayed in full color, with no grayscale filter. The original JPEG is preserved. Project diagrams are original conceptual illustrations, not application screenshots.

## Earlier design notes

The following sections document prior revisions. See **Current visual design** for active styling and playback behavior.

## Repeating body-text motion

Existing text blocks now use scroll-linked depth in browsers supporting CSS view timelines, with repeat-on-entry animation elsewhere. Includes paragraphs, project headings, dates and experience bullets. Verified motion across two visits in both scroll directions and cancellation under pause/reduced motion.

## Education and project presentation

Education uses the same replayable timeline as experience, ordered MCA, B.Sc. Computer Science, Class 12 (Biology) and Class 10. Dates, institutions and grades come from the supplied CV. All five project titles and taglines type again on scroll re-entry, with dimensional title styling and a subtle animated dot texture.

## Continuous project typing

Project titles and taglines remain complete and readable. Decorative hero motion and section reveals remain available with the existing pause and reduced-motion controls. The body content plane stays fixed while scrolling.

## Contact icons and heading motion

Visible GitHub, LinkedIn, Gmail and phone links use inline SVG marks, avoiding external icon requests. Brand glyphs: Simple Icons (GitHub/Gmail, and LinkedIn from v11.15.0); phone: Lucide. Section headings reveal word by word in 3D each time they enter the viewport. Motion follows the device’s reduced-motion preference.

## Recruiter overview and evidence

Share **https://oyadarsh-hue.github.io/Adarsh-S-Portfolio/recruiter.html** for a concise first review, or the homepage for the complete visual portfolio. The summary supports browser printing and PDF saving. Email copying falls back to visible text when clipboard access is unavailable.

Project filters combine a role and search terms. URLs such as `index.html?focus=web#projects` restore the selected view. All projects remain visible when JavaScript is disabled; inactive search controls stay hidden. Download links preserve the original CV bytes and suggest the filename **Adarsh S CV.pdf**.

Each case study links to source snapshots. Scope labels distinguish an academic application, research prototype, local review tool, browser simulator and deployed assessment POC. The public EpigraphiX-AI Python engine uses simulated attention and deterministic character mapping; this portfolio does not claim that it demonstrates trained TrOCR inference or independently reproduces the paper's benchmark results.

## Automated verification

`.github/workflows/quality.yml` runs structural, JavaScript syntax, project search and scroll-geometry checks. A separate browser job installs pinned Playwright tooling for QA only; the website still has no runtime dependencies. It checks desktop/mobile layouts, filters and deep links, menu navigation, theme persistence, static project headings, no-JavaScript content, system reduced motion, clipboard/storage fallback and case-study evidence.

To run browser checks locally after installing Python and Playwright:

```sh
python -m pip install playwright==1.58.0
python -m playwright install chromium
python scripts/browser-smoke.py
python scripts/browser-vivid.py
python scripts/browser-tools.py
```

Screenshots, a print PDF and the browser report are uploaded as the `portfolio-browser-evidence` Actions artifact for 14 days. Test output is kept out of the published source.

## Opportunity workbench and engineering lab

The homepage and recruiter overview link to both new pages. `assets/js/workbench-data.js` contains a curated, editable project-evidence catalog. Requirement matching uses explicit aliases and token boundaries; it does not interpret negation, seniority or general language, and produces no hiring/ATS score. Unsupported catalog terms are shown as having no linked project evidence, not as claims about all the candidate's skills. The suggested shortlist ranks projects by the number of matched catalog terms, with stable catalog order for ties.

Comparison links include only validated project IDs. Job text, company and role stay in the current tab and are not stored or sent. Briefs use the selected project evidence and scope; they accompany the original CV. All user-entered text is rendered as text, with clipboard fallback and plain-text download. Use the browser print dialog to save the focused brief as a PDF.

The race experiment is a deterministic interleaving model, not a database benchmark or simultaneous network requests. Every unsafe read precedes every write, exposing stale permission; the atomic model permits one conditional claim. Expired and revoked states deny all readers. The integrity tool uses Web Crypto SHA-256 over exact UTF-8 text and compares it with an in-memory baseline. It is an integrity demonstration, not encryption or proof of authorship. It requires HTTPS or localhost and shows an explicit fallback if Web Crypto is unavailable.

New files: `workbench.html`, `lab.html`, `assets/css/workbench.css`, `assets/js/workbench-data.js`, `assets/js/workbench.js` and `assets/js/lab.js`. Node checks cover matching boundaries, unknown evidence, share selection validation, brief content, race invariants and SHA-256 vectors. Browser checks exercise actual controls, downloads, print, layouts, no-JavaScript content, reduced motion and restricted storage/clipboard/crypto contexts.

## Colour edition — 7 November 2026

The homepage now has an original portrait collage, rotating role banner, coral/violet/lime/cyan palette, a two-column project gallery and a simpler navigation. Recruiter, case-study and interactive-tool pages use the same palette. The existing project evidence, CV, search/filter deep links, theme preferences and reduced-motion controls remain available.

`assets/css/prism.css` and `assets/js/prism.js` own the new homepage presentation. `assets/css/secondary-color.css` styles the other pages. The previous decorative animation scripts are no longer loaded by the homepage; the shared core and recruiter behavior remain in use.

For a manual responsive check when a local browser runtime is unavailable, open `scripts/responsive-preview.html` from the served site. It embeds the real pages at 320, 390, 768 and 1440 CSS pixels. This unlinked, no-index developer preview checks responsive layout; it is not a substitute for physical-device testing.

## Restored 7 November edition and original logos

The complete site is restored from commit `8163bcf12aab30a559056692d5e6e176f7eb5290`,
the latest committed edition on 7 November 2026. The subsequent 8 November
revision remains recoverable on branch `backup/pre-restore-20261108` at
`55fe66969cf2e24c5914ad43cbcbab3bd1744898`; history was not rewritten.

The restoration retains the original portrait, all five case studies, recruiter
page, engineering lab, opportunity workbench, project filters, motion controls,
responsive layout and rendered video. New additions are authentic source-supplied
marks for Bluegen Solutions, The Skybrisk, CODTECH IT Solutions, GEC Thrissur and
the IHRD emblem used by CAS Thamarassery. Bluegen's official website is linked.
The original MGM HSS Engapuzha emblem was recovered from user-supplied school materials and added unchanged. The GVHSS Thamarassery emblem is now a faithful low-resolution crop from the school gate photo supplied by the owner.

Original image URLs and byte checksums are in `assets/images/logos/sources.json`.
Run `node scripts/check-logos.mjs` for asset provenance checks and
`python scripts/browser-logos.py` for responsive logo checks and screenshots.

### Course logos and school visibility

The MGM emblem has a larger, mobile-friendly presentation and no hyperlink.
Every course from the restored site is preserved; additional credentials are
expanded initially. Verified issuer logos appear beside each applicable course,
including repeat providers. Original assets, sources and outstanding identity or
retrieval gaps are documented in `assets/images/certificates/sources.json`.

The publication section includes the official IJRASET emblem and wordmark. The
Fireflies provider mark comes from the exact website identified by the owner,
completing authentic logo coverage for all 15 course entries.
