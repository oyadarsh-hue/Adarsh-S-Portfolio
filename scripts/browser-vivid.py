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


with run_suite('vivid') as (browser, test):
    with browser.new_context(viewport={'width':1366,'height':850},color_scheme='light') as ctx:
        page = test.page(ctx)
        watch_changes(page)
        test.visit(page)
        button = page.locator('#themeToggle')
        expect(button.locator('.day-night-scene')).to_be_visible()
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
            page.set_viewport_size({'width':width,'height':850})
            test.layout(page,f'Animated heading at {width}px')
            test.check(button.evaluate("""b=> {
                const r=b.getBoundingClientRect();
                return r.width>=60 && r.left>=0 && r.right<=innerWidth;
            }"""), f'Switch fits at {width}px')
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
