"""Check decorative video behavior independently of the narrated film players."""
from browser_fixture import run_suite
from playwright.sync_api import expect


def playing(page, topic, index=None):
    page.wait_for_function("""([topic,index]) => {
        const host = document.querySelector('.portfolio-backdrop');
        const v = host?.shadowRoot.querySelector('video[data-current]');
        return host?.dataset.topic === topic && v?.dataset.scene === host.dataset.scene &&
            (index === null || Number(host.dataset.clip) === index) &&
            v.muted && v.playsInline && !v.controls && !v.paused && v.currentTime > 0;
    }""", arg=[topic, index])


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
        page.on('request', lambda r: requests.append(r.url) if '/assets/ambient/' in r.url and r.url.endswith('.mp4') else None)
        page.add_init_script("localStorage.setItem('portfolio-ambient-paused-v1','true')")
        test.visit(page)
        host = page.locator('.portfolio-backdrop')
        current = host.locator('video[data-current]')
        expect(page.locator('.portfolio-motion-toggle')).to_have_count(0)
        playing(page, 'workspace', 0)
        test.check(len(set(requests)) == 1, 'Only the opening background downloads on entry')
        test.check(page.evaluate("""() => {
            const groups = Object.values(portfolioClips);
            const scenes = [...Object.values(portfolioScenes.home), ...Object.values(portfolioScenes.pages)];
            return groups.length === 10 && groups.every(group => group.length === 5)
                && ['url', 'hd', 'source'].every(key => new Set(groups.flat().map(c => c[key])).size === 50)
                && scenes.every(s => portfolioClips[s.topic])
                && new Set(scenes.map(s => s.topic)).size === groups.length;
        }"""), 'Ten topics cover 50 distinct background films in two resolutions')
        verify_scroll(page, test)
        # Seek close to the transition rather than waiting for five full loops.
        for n in (1, 2, 3, 4, 0):
            current.evaluate('v => v.currentTime = v.duration - 1')
            playing(page, 'workspace', n)
        expect(host.locator('video')).to_have_count(1)
        test.check(len(set(requests)) == 5, 'The workspace cycles through its five films, releasing the previous one')
        foreground = page.locator('video[controls]').first
        foreground.evaluate('v => { v.muted = true; return v.play() }')
        expect(current).to_have_js_property('paused', True)
        foreground.evaluate('v => v.pause()')
        playing(page, 'workspace')
        for target, topic in (('project-assenttag', 'ai'), ('project-aegisforge-x', 'security'),
                              ('experience', 'internships'), ('skills', 'skills'), ('education', 'education'),
                              ('publication', 'research'), ('showreel', 'studio')):
            page.locator('#' + target).evaluate("e => e.scrollIntoView({behavior:'instant'})")
            playing(page, topic)
        page.emulate_media(reduced_motion='reduce')
        expect(host.locator('video')).to_have_count(0)
        page.emulate_media(reduced_motion='no-preference')
        playing(page, 'studio')
        test.visit(page, 'projects/quietnote.html')
        playing(page, 'security', 0)
        test.check(current.evaluate('v => v.videoWidth === 1280'), 'Nested project uses its topic and HD rendition')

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
        playing(page, 'workspace', 0)
        verify_scroll(page, test)

    with browser.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=2) as context:
        page = test.page(context)
        test.visit(page)
        playing(page, 'workspace', 0)
        hero = page.locator('.portfolio-backdrop video[data-current]')
        test.check(hero.evaluate('v => v.videoWidth === 3840 && v.videoHeight === 2160'),
                   'High-density desktop decodes a UHD stream')
        # A device unable to play UHD should still get the same shot in HD.
        page.route('**/ambient/uhd/*.mp4', lambda r: r.abort())
        test.visit(page)
        playing(page, 'workspace', 0)
        test.check(hero.evaluate('v => v.videoWidth === 1280'), 'HD takes over if UHD playback fails')
        page.route('**/ambient/workspace.mp4', lambda r: r.abort())
        test.visit(page)
        playing(page, 'workspace')
        expect(page.locator('.portfolio-backdrop')).to_have_attribute('data-clip', 'fallback')
