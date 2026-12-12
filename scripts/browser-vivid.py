"""Check theme changes under the Pages subpath, including accessibility fallbacks."""
from playwright.sync_api import expect
from browser_fixture import run_suite


def watch_changes(page):
    page.add_init_script("""
        window.sweeps = [];
        window.addEventListener('animationstart', e => {
            if (['sky-sweep','sky-light'].includes(e.animationName)) {
                window.sweeps.push(document.documentElement.dataset.theme);
            }
        });
    """)


def change(page, button, target, *, keyboard=False, motion=True):
    count = page.evaluate('sweeps.length')
    if keyboard:
        button.press('Space')
    else:
        button.click()
    expect(page.locator('html')).to_have_attribute('data-theme',target)
    page.wait_for_function("!document.documentElement.classList.contains('changing-theme')")
    animated = motion and page.evaluate("!!document.startViewTransition")
    events = page.evaluate('sweeps')
    test.check(events[count:] == ([target] if animated else []),
               f'{target} via {button.get_attribute("id")} uses the expected transition')
    test.check(page.evaluate('localStorage.getItem("adarsh-theme-v2")') == target,
               f'Theme preference is saved as {target}')


def check_switch_layout(page, button, label, width, min_width):
    page.set_viewport_size({'width': width, 'height': 850})
    page.evaluate('document.fonts.ready')
    expect(button).to_be_visible()
    test.layout(page, f'{label} at {width}px')
    test.check(button.evaluate("""(button, minimum) => {
        const r = button.getBoundingClientRect();
        return r.width >= minimum && r.left >= 0 && r.right <= innerWidth
            && r.top >= 0 && r.bottom <= innerHeight;
    }""", min_width), f'{label} switch fits and is at least {min_width}px wide at {width}px')


def check_rotation(page, test, selector, total):
    # Read the active text and layout in the same frame, without assuming a
    # fixed typing speed or that the first message is still on screen.
    def sample(phase, shorter_than=None):
        return page.wait_for_function("""([selector, phase, limit]) => {
            const field = document.querySelector(selector);
            const line = field?.querySelector('.type-line.is-current');
            const text = line?.textContent;
            if (field?.dataset.phase !== phase || !text || (limit && text.length >= limit)) return false;
            const cursor = line.querySelector('.type-pen');
            const last = document.createRange();
            last.selectNodeContents(cursor.previousSibling);
            last.collapse(false);
            const end = last.getBoundingClientRect();
            const caret = cursor.getBoundingClientRect();
            return {
                message: Number(field.dataset.message), text, origin: performance.timeOrigin,
                cursor: Math.abs(caret.x - end.right) < 2 && Math.abs(caret.y - end.y) < 2,
                layout: [field.offsetHeight, field.nextElementSibling.offsetTop]
            };
        }""", arg=[selector, phase, shorter_than], timeout=10500).json_value()

    first = sample('reading')
    erasing = sample('erasing', len(first['text']))
    typing = sample('typing')
    second = sample('reading')
    test.check(second['message'] == (first['message'] + 1) % total and first['text'] != second['text']
               and first['origin'] == second['origin'],
               f'{selector} advances to a different sentence without a page reload')
    test.check(first['cursor'] and second['cursor'] and first['text'].startswith(erasing['text'])
               and second['text'].startswith(typing['text'])
               and len(typing['text']) < len(second['text']),
               f'{selector} erases the previous line and types the next one with a cursor')
    test.check(all(state['layout'] == first['layout'] for state in (erasing, typing, second)),
               f'{selector} keeps the field height and action positions stable')


def check_typing(page, test):
    sentence = ("I build full-stack applications and computer vision tools for "
                "photo privacy and Malayalam handwriting recognition.")
    intro = page.locator('.intro-line')
    page.evaluate('document.fonts.ready')
    expect(page.locator('[data-type-cycle] > .type-source')).to_have_count(12)
    expect(page.locator('[data-type-cycle] > .type-line[aria-hidden=true]')).to_have_count(42)
    expect(intro.locator('.type-source')).to_have_text(sentence)
    test.check(intro.evaluate("""p => new Set([...p.querySelectorAll('.type-source > span')]
        .map(chunk => getComputedStyle(chunk).color)).size === 4
    """), 'The introduction has four distinct text accents')
    check_rotation(page, test, '.intro-line', 7)
    expect(intro.locator('.type-source')).to_have_text(sentence)

    page.locator('#project-gallery').evaluate("el => el.scrollIntoView({behavior:'instant'})")
    page.wait_for_function("""document.getAnimations().some(a => a.id === 'copy-in'
        && a.effect.target.closest('#project-gallery'))""")
    project = '#project-assenttag .card-description'
    page.locator(project).evaluate("el => el.scrollIntoView({behavior:'instant', block:'center'})")
    check_rotation(page, test, project, 3)

    page.evaluate("scrollTo({top:0,behavior:'instant'})")
    expect(intro).to_have_attribute('data-phase', 'typing', timeout=9000)
    page.emulate_media(reduced_motion='reduce')
    expect(intro.locator('.type-line')).to_have_count(0)
    expect(intro).to_have_text(sentence)
    test.check(intro.get_attribute('data-phase') is None,
               'Returning resumes typing and reduced motion restores the original sentence')


with run_suite('vivid') as (browser, test):
    with browser.new_context(viewport={'width':1366,'height':850},color_scheme='light') as ctx:
        page = test.page(ctx)
        watch_changes(page)
        test.visit(page)
        button = page.locator('#themeToggle')
        expect(button.locator('.day-night-scene')).to_be_visible()
        for location, selector in [('Header', '.signature img'), ('Footer', '.lo-sign img')]:
            monogram = page.locator(selector)
            expect(monogram).to_be_visible()
            test.check(monogram.evaluate("""async image => {
                await image.decode();
                return image.naturalWidth >= 1200 && image.naturalHeight >= 600;
            }"""), f'{location} monogram decodes at 1200 × 600 or larger')
        artwork = page.locator('.work-index .miniature')
        expect(artwork).to_have_count(4)
        test.check(artwork.evaluate_all("""async nodes => {
            await Promise.all(nodes.map(n=>n.decode()));
            return nodes.every(n=>n.naturalWidth>=512);
        }"""), 'All four 3D chapter icons decode')
        player = page.locator('.portfolio-backdrop video[data-current]')
        expect(player).to_have_count(1)
        change(page,button,'dark')
        change(page,button,'light',keyboard=True)
        expect(page.locator('.hero-role .role-label')).to_have_text('Software Engineer')
        page.wait_for_function("""() => document.querySelector('.role-text').textContent !== 'Software Engineer' """,timeout=10500)
        test.check(player.evaluate('v=>!v.paused && !v.controls && v.muted'), 'Background rotates while both themes change')
        for width in [320,390,768,851,1024,1440]:
            minimum = 108 if width >= 1024 else 85 if width >= 390 else 76
            check_switch_layout(page, button, 'Animated heading', width, minimum)
        page.emulate_media(reduced_motion='reduce')
        expect(page.locator('.role-text')).to_have_text('Software Engineer')
        expect(player).to_have_count(0)
        change(page,button,'dark',motion=False)
        page.emulate_media(reduced_motion='no-preference')
        for url,selector in [('projects/assenttag.html','#themeButton'),('audio-studio.html','#theme')]:
            test.visit(page,url)
            expect(page.locator('html')).to_have_attribute('data-theme','dark')
            button=page.locator(selector)
            expect(button.locator('.day-night-scene')).to_be_visible()
            change(page,button,'light')
            change(page,button,'dark',keyboard=True)
            for width in (320, 390):
                check_switch_layout(page, button, url, width, 60)
            page.set_viewport_size({'width': 1440, 'height': 850})
        page.emulate_media(forced_colors='active')
        expect(button.locator('.day-night-scene')).to_be_hidden()
        change(page,button,'light',keyboard=True,motion=False)
    with browser.new_context(viewport={'width':390,'height':844},color_scheme='light') as ctx:
        page=test.page(ctx)
        watch_changes(page)
        page.add_init_script('document.startViewTransition=undefined')
        test.visit(page)
        change(page,page.locator('#themeToggle'),'dark',motion=False)
        page.reload()
        expect(page.locator('html')).to_have_attribute('data-theme','dark')

    for width, scheme in [(390,'light'), (1440,'dark')]:
        with browser.new_context(viewport={'width':width,'height':900}, color_scheme=scheme) as ctx:
            page=test.page(ctx)
            test.visit(page)
            check_typing(page,test)
