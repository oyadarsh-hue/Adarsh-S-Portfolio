"""Check decorative video behavior independently of the narrated film players."""
import hashlib

from browser_fixture import ROOT, run_suite
from playwright.sync_api import expect


PROJECTS = {
    'assenttag': 'ai',
    'epigraphix-ai': 'ai',
    'quietnote': 'security',
    'aegisforge-x': 'security',
    'deciphera': 'projects',
}
DEMOS_PER_PROJECT = 7
HERO_COUNT = len(PROJECTS) * DEMOS_PER_PROJECT


def playing(page, topic, index=None, *, scene=None, project=None, quality='hd', timeout=9000):
    # Check the actual promoted decoder. During a dissolve the outgoing and
    # preloading videos can both exist while a new scene is being selected.
    page.wait_for_function("""([topic,index,scene,project,quality]) => {
        const host = document.querySelector('.portfolio-backdrop');
        const v = host?.shadowRoot.querySelector('video[data-current]');
        if (!v || !v.muted || !v.playsInline || v.controls || v.paused || !v.currentTime) return false;
        const data = v.dataset;
        if (['scene','topic','clip','project','demo','title','total','realistic'].some(k => host.dataset[k] !== data[k]) ||
            data.topic !== topic || (scene && data.scene !== scene) ||
            (index !== null && data.clip !== String(index))) return false;
        if (index === 'fallback') return !data.project && !data.demo &&
            v.currentSrc.endsWith('/' + portfolioScenes.pages[scene].src);
        const overview = ['hero','work-index','project-gallery','projects'].includes(data.scene);
        if (overview || project) {
            const groups = Object.values(window.portfolioDemos);
            const demo = overview ? Math.floor(Number(data.clip) / groups.length) : data.clip;
            const total = overview ? groups.flat().length : window.portfolioDemos[project].length;
            const [width, height] = quality === 'url' ? [3840,2160] : [1280,720];
            if (!data.project || (project && data.project !== project) || data.demo !== String(demo) ||
                data.total !== String(total) || v.videoWidth !== width || v.videoHeight !== height) return false;
        } else if (data.project || data.demo || data.realistic) return false;
        const clip = data.project ? window.portfolioDemos[data.project]?.[data.demo]
                                  : window.portfolioClips[topic]?.[data.clip];
        return clip && data.title === clip.title && data.realistic === (clip.realistic ? 'true' : undefined)
            && v.currentSrc.endsWith('/' + clip[quality]);
    }""", arg=[topic, index, scene, project, quality], timeout=timeout)


def verify_demos(demos, test):
    test.check(set(demos) == set(PROJECTS) and all(len(group) == DEMOS_PER_PROJECT for group in demos.values()),
               'Every project has seven demonstrations')
    test.check(all(bool(clip.get('realistic')) == (step < 4)
                   for group in demos.values() for step, clip in enumerate(group)),
               'Each project opens with four new 3D scenes before its three original demonstrations')
    paths = [clip[key] for group in demos.values() for clip in group for key in ('hd', 'url')]
    test.check(len(set(paths)) == HERO_COUNT * 2 and all(p.startswith('assets/workflows/') for p in paths),
               'All project clips have separate local HD and UHD paths')
    digests = set()
    for path in paths:
        with (ROOT / path).open('rb') as stream:
            digests.add(hashlib.file_digest(stream, 'sha256').digest())
    test.check(len(digests) == len(paths), 'All local demonstration files have distinct contents')


def verify_hero(page, test, requests, demos):
    host = page.locator('.portfolio-backdrop')
    current = host.locator('video[data-current]')
    # Observe two automatic changes without a gesture, then seek near the
    # end of each remaining demonstration to verify the entire sequence.
    projects = list(PROJECTS)
    for index in (*range(1, HERO_COUNT), 0):
        if index not in (1, 2):
            current.evaluate('v => { v.currentTime = v.duration - .15 }')
        project = projects[index % len(projects)]
        playing(page, 'workspace', index, scene='hero', project=project)
        if index in (1, 2, 4 * len(projects), HERO_COUNT - 1, 0):
            expect(page.locator('.demo-monitor canvas')).to_be_visible()
            expect(page.locator('.demo-monitor .demo-step')).to_have_text(f'{index + 1:02d}/{HERO_COUNT}')
    expect(host.locator('video')).to_have_count(1)
    expected = {test.base + clip['hd'] for group in demos.values() for clip in group}
    test.check(set(requests) == expected,
               'The hero rotates through five projects per round, plays only the 35 demos and wraps')


def verify_overviews(page, test):
    for scene, selector, slug in (('work-index', '.work-index', 'epigraphix-ai'),
                                  ('project-gallery', '#project-gallery', 'quietnote'),
                                  ('projects', '#projects', 'aegisforge-x')):
        page.locator(selector).evaluate("""e => scrollTo({
            top: scrollY + e.getBoundingClientRect().top + 32 - innerHeight * .48, behavior:'instant'
        })""")
        playing(page, 'projects', 0, scene=scene, project=slug)
        test.check(True, f'{scene} opens with a project demonstration')


def verify_project(page, test, slug, *, detail=False):
    scene = f'projects/{slug}.html' if detail else 'project-' + slug
    stage = page.locator('body' if detail else '#' + scene)
    forward = range(DEMOS_PER_PROJECT)
    for index in (*forward, *reversed(forward[:-1])):
        # Centre the player's focus line within each clip's scroll band.
        stage.evaluate("""(element, progress) => {
            const box = element.getBoundingClientRect();
            const top = scrollY + box.top + box.height * progress - innerHeight * .48;
            scrollTo({top, behavior:'instant'});
        }""", (index + .5) / DEMOS_PER_PROJECT)
        playing(page, PROJECTS[slug], index, scene=scene, project=slug, timeout=3500)
        if index == 0 and not detail:
            expect(stage.locator('.demo-step')).to_have_text(f'01 / {DEMOS_PER_PROJECT:02d}')
            expect(stage.locator('.demo-segments i')).to_have_count(DEMOS_PER_PROJECT)
            expect(stage.locator('.demo-segments i[data-active]')).to_have_count(1)
    expect(page.locator('.portfolio-motion-toggle, .portfolio-backdrop button')).to_have_count(0)
    test.check(True, f'{scene}: scrolling selects each demo in both directions without playback controls')
    if detail or slug == 'assenttag':
        playing(page, PROJECTS[slug], 1, scene=scene, project=slug)
        test.check(True, f'{scene}: the demonstration advances while the visitor stays still')


def verify_scroll(page, test):
    current = page.locator('.portfolio-backdrop video[data-current]')

    def camera():
        return current.evaluate("""v => {
            const t = new DOMMatrix(getComputedStyle(v).transform);
            const box = v.getBoundingClientRect();
            return [t.m42, t.m11, box.top <= 0 && box.bottom >= innerHeight];
        }""")

    origin = camera()
    for position in (125, 0):
        page.evaluate("y => scrollTo({top:y, behavior:'instant'})", position)
        page.wait_for_function("""() => {
            const host = document.querySelector('.portfolio-backdrop');
            const rate = host.shadowRoot.querySelector('video[data-current]').playbackRate;
            return rate > 1 && rate <= 1.28;
        }""")
        expect(current).to_have_js_property('playbackRate', 1)
        pan, scale, covered = camera()
        test.check(covered, 'Scrolling keeps both video edges outside the viewport')
        if position:
            test.check(pan < origin[0] - 10 and scale > origin[1] + .01, 'The video pans and zooms on scroll')
        else:
            test.check([pan, scale, covered] == origin, 'Scrolling back restores the composition and normal speed')


with run_suite('ambient') as (browser, test):
    with browser.new_context(viewport={'width': 1366, 'height': 800}) as context:
        page = test.page(context)
        requests = []
        page.on('request', lambda r: requests.append(r.url) if r.url.endswith('.mp4') else None)
        page.add_init_script("localStorage.setItem('portfolio-ambient-paused-v1','true')")
        test.visit(page)
        host = page.locator('.portfolio-backdrop')
        current = host.locator('video[data-current]')
        expect(page.locator('.portfolio-motion-toggle')).to_have_count(0)
        playing(page, 'workspace', 0, scene='hero', project='assenttag')
        demos = page.evaluate('window.portfolioDemos')
        test.check(len(set(requests)) == 1, 'Only the opening background downloads on entry')
        test.check(page.evaluate("""() => {
            const groups = Object.values(portfolioClips);
            const scenes = [...Object.values(portfolioScenes.home), ...Object.values(portfolioScenes.pages)];
            return groups.length === 10 && groups.every(group => group.length === 5)
                && ['url', 'hd', 'source'].every(key => new Set(groups.flat().map(c => c[key])).size === 50)
                && scenes.every(s => portfolioClips[s.topic])
                && new Set(scenes.map(s => s.topic)).size === groups.length;
        }"""), 'Ten topics cover 50 distinct background films in two resolutions')
        verify_hero(page, test, requests, demos)
        verify_scroll(page, test)
        verify_demos(demos, test)
        foreground = page.locator('video[controls]').first
        foreground.evaluate('v => { v.muted = true; return v.play() }')
        expect(current).to_have_js_property('paused', True)
        foreground.evaluate('v => v.pause()')
        playing(page, 'workspace', scene='hero')
        verify_overviews(page, test)
        for slug in PROJECTS:
            verify_project(page, test, slug)
        for target, topic in (('experience', 'internships'), ('skills', 'skills'), ('education', 'education'),
                              ('publication', 'research'), ('showreel', 'studio')):
            page.locator('#' + target).evaluate("e => e.scrollIntoView({behavior:'instant'})")
            playing(page, topic)
        page.emulate_media(reduced_motion='reduce')
        expect(host.locator('video')).to_have_count(0)
        page.emulate_media(reduced_motion='no-preference')
        playing(page, 'studio')
        test.visit(page, 'projects/quietnote.html')
        playing(page, 'security', 0, project='quietnote')
        test.check(current.evaluate('v => v.videoWidth === 1280'), 'Nested project uses its topic and HD rendition')
        verify_project(page, test, 'quietnote', detail=True)

    with browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3) as context:
        page = test.page(context)
        page.add_init_script("Object.defineProperty(navigator.connection, 'saveData', {value:true, configurable:true})")
        test.visit(page)
        expect(page.locator('.portfolio-backdrop')).to_have_count(1)
        expect(page.locator('.portfolio-backdrop video')).to_have_count(0)
        page.evaluate("""() => {
            delete navigator.connection.saveData;
            navigator.connection.dispatchEvent(new Event('change'));
        }""")
        playing(page, 'workspace', 0, scene='hero', project='assenttag')
        verify_scroll(page, test)

    with browser.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=2) as context:
        page = test.page(context)
        test.visit(page)
        playing(page, 'workspace', 0, scene='hero', project='assenttag', quality='url')
        hero = page.locator('.portfolio-backdrop video[data-current]')
        test.check(hero.evaluate('v => v.videoWidth === 3840 && v.videoHeight === 2160'),
                   'High-density desktop decodes a UHD stream')
        hero.evaluate('v => { v.currentTime = v.duration - .8 }')
        playing(page, 'workspace', 1, scene='hero', project='epigraphix-ai', quality='url')
        # The player should retry in HD, then skip a fully unavailable shot
        # without requesting the old background or jumping to another project page.
        attempts = []
        page.on('request', lambda req: attempts.append(req.url) if req.url.endswith('.mp4') else None)
        first = demos['assenttag'][0]
        page.route(test.base + first['url'], lambda r: r.abort())
        test.visit(page)
        playing(page, 'workspace', 0, scene='hero', project='assenttag')
        test.check(set(attempts) == {test.base + first[k] for k in ('url', 'hd')},
                   'HD takes over for the same demonstration if UHD playback fails')
        page.route(test.base + first['hd'], lambda r: r.abort())
        for path, scene, topic, slug, demo in (('', 'hero', 'workspace', 'epigraphix-ai', 0),
                                             ('projects/assenttag.html', 'projects/assenttag.html', 'ai', 'assenttag', 1)):
            attempts.clear()
            test.visit(page, path)
            playing(page, topic, 1, scene=scene, project=slug)
            expected = {test.base + first['url'], test.base + first['hd'], test.base + demos[slug][demo]['hd']}
            test.check(set(attempts) == expected, f'{scene} skips a failed demonstration without stock footage')

        # Non-project sections still support their original fallback stream.
        stock = page.evaluate('portfolioClips.security[0]')
        for key in ('url', 'hd'):
            page.route(test.base + stock[key], lambda r: r.abort())
        test.visit(page, 'lab.html')
        playing(page, 'security', 'fallback', scene='lab.html')
