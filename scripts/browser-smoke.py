"""End-to-end checks for the public portfolio, its links, and saved preferences."""
import re

from playwright.sync_api import expect
from browser_fixture import ROOT, run_suite


def check_theme(page, test, expected):
    expect(page.locator('html')).to_have_attribute('data-theme', expected)
    button = page.locator('#themeToggle')
    expect(button).to_have_attribute('aria-pressed', str(expected == 'dark').lower())
    expect(button).to_be_visible()
    test.check(page.evaluate('''light => {
        const value = (selector, property) => {
            const rgb = getComputedStyle(document.querySelector(selector))[property].match(/[0-9]+/g);
            return (+rgb[0] + +rgb[1] + +rgb[2]) / 3;
        };
        const title = value('#hero-title', 'color');
        const header = value('.site-bar', 'backgroundColor');
        return light ? title < 70 && header > 210 : title > 210 && header < 70;
    }''', expected == 'light'), f'The {expected} theme paints distinct title and header colors')
    test.check(bool(button.get_attribute('aria-label') or button.inner_text().strip()),
               'Theme control has an accessible name')


with run_suite('portfolio') as (browser, test):
    with browser.new_context(viewport={'width': 1440, 'height': 950}, color_scheme='light') as context:
        context.add_init_script("localStorage.setItem('adarsh-motion','paused')")
        page = test.page(context)
        test.visit(page)
        expect(page.locator('#motionToggle')).to_have_count(0)
        expect(page.locator('.chapter-rail, .chapter-position, .chapter-line')).to_have_count(0)
        test.check(page.locator('body').evaluate(
            "e => ['none', 'normal'].includes(getComputedStyle(e, '::before').content)"
        ), 'Vertical reading has no fixed progress stripe')
        contents = page.locator('.section-directory')
        contents.locator('summary').click()
        test.check(contents.locator('nav a').evaluate_all("""links => links.length === 14 && links.some(a => a.hash === '#development-in-focus') &&
             links.every(a => a.hash && document.getElementById(a.hash.slice(1)))"""),
             'The in-page contents names and links every section')
        contents.locator('summary').click()
        shortcuts = page.locator('.work-index a')
        expect(shortcuts).to_have_count(4)
        test.check(set(shortcuts.evaluate_all('links=>links.map(a=>a.hash)')) ==
                   {'#projects','#education','#experience','#skills'},
                   'The four photo shortcuts lead to the project, education, internship and skills sections')
        test.check(shortcuts.evaluate_all("""async links=>{for(const link of links){
            const photo=link.querySelector('img');if(!photo || !link.textContent.trim())return false;
            await photo.decode();if(photo.naturalWidth<150)return false;
        }return true;}"""), 'All four shortcuts have a visible name and a decoded photograph')
        check_theme(page, test, 'light')
        light_background = page.evaluate('getComputedStyle(document.body).backgroundColor')
        portrait = page.locator('#about img[src$="adarsh-s.jpeg"]')
        portrait.scroll_into_view_if_needed()
        portrait.evaluate('i => i.decode()')
        test.check(portrait.evaluate('''i => {
            const frame = i.closest('figure');
            const style = getComputedStyle(frame);
            return i.naturalWidth > 0 && parseFloat(style.borderTopLeftRadius) < 16
                && style.clipPath === 'none';
        }'''), 'Original portrait decodes inside a rectangular frame')
        page.locator('.signature').click()
        page.wait_for_function('scrollY < 2')
        test.check(True, 'The sticky logo returns to the top from About')
        page.locator('#themeToggle').focus()
        page.keyboard.press('Space')
        check_theme(page, test, 'dark')
        test.check(page.evaluate('getComputedStyle(document.body).backgroundColor') != light_background,
                   'The theme switch changes the painted page background')
        page.reload()
        check_theme(page, test, 'dark')
        test.capture(page, 'portfolio-dark')
        test.visit(page, 'projects/assenttag.html')
        expect(page.locator('html')).to_have_attribute('data-theme', 'dark')
        page.locator('#themeButton').click()
        expect(page.locator('html')).to_have_attribute('data-theme', 'light')
        test.visit(page)
        check_theme(page, test, 'light')

        cards = page.locator('[data-project-tags]:visible')
        expect(cards).to_have_count(5)
        page.locator('[data-project-filter="web"]').click()
        expect(cards).to_have_count(2)
        page.locator('#projectSearch').fill('postgresql')
        expect(cards).to_have_count(1)
        expect(cards).to_contain_text('QuietNote')
        page.locator('#projectSearch').fill('zzzz no such project')
        expect(page.locator('#projectEmpty')).to_be_visible()
        expect(cards).to_have_count(0)
        page.locator('#projectSearch').fill('')
        page.locator('[data-project-filter="all"]').click()
        expect(cards).to_have_count(5)
        expect(page.locator('#projectResults')).to_contain_text('5')
        test.check(True, 'Project filters, search, empty state and reset work')
        for query, expected_id in [('focus=vision&q=epigraph', 'project-epigraphix-ai'),
                                   ('focus=security&q=quietnote', 'project-quietnote')]:
            test.visit(page, 'index.html?' + query + '#projects')
            expect(cards).to_have_count(1)
            expect(cards).to_have_id(expected_id)
        test.visit(page)
        page.locator('[data-lo-filter="intelligence"]').click()
        expect(page.locator('[data-lo-category]:visible')).to_have_count(2)
        expect(page.locator('#skills')).to_contain_text('OpenCV')
        page.locator('[data-lo-filter="all"]').click()
        expect(page.locator('[data-lo-category]:visible')).to_have_count(6)
        test.check(True, 'All disciplines restore after filtering the toolkit')

        for width in (1440, 900, 768, 390, 320):
            page.set_viewport_size({'width': width, 'height': 900})
            test.layout(page, f'home / {width}')
            hero_portrait = page.locator('.portrait-mat img')
            hero_portrait.scroll_into_view_if_needed()
            hero_portrait.evaluate('i => i.decode()')
            picture = hero_portrait.bounding_box()
            if width <= 700:
                gap = page.locator('.hero-role').evaluate('role => role.getBoundingClientRect().top - document.querySelector(".studio-portrait").getBoundingClientRect().bottom')
                test.check(gap >= 4, f'Portrait and role have separate rows at {width}px')
            test.check(picture is not None and picture['width'] >= (295 if width >= 1200 else 160)
                       and picture['height'] >= 145 and picture['x'] >= -1
                       and picture['x'] + picture['width'] <= width + 1,
                       f'Color portrait fits and remains legible at {width}px')
            test.check(hero_portrait.evaluate('i => !!i.alt.trim() && !getComputedStyle(i).filter.includes("grayscale")'),
                       'The profile photo retains its color and accessible name')
            about_image = page.locator('.lo-portrait-print > img')
            about_image.scroll_into_view_if_needed()
            about_image.evaluate('i => i.decode()')
            about_box = about_image.bounding_box()
            min_width = 290 if width >= 1200 else 180 if width >= 390 else 145
            test.check(about_box is not None and about_box['width'] >= min_width,
                       f'About page portrait is legible at {width}px')
            paper = page.locator('#publication .lo-paper-image img')
            paper.scroll_into_view_if_needed()
            paper.evaluate('img=>img.decode()')
            paper_image = 'paper-pages-mobile-v8.webp' if width <= 640 else 'paper-pages-v8.webp'
            test.check(paper.evaluate('(img,file)=>img.currentSrc.endsWith(file) && img.naturalWidth>=640', paper_image),
                       f'The journal pages use their readable image at {width}px')
        for selector in ('.work-cover .window-photo', '#experience .lo-scene-photo', '#education .lo-scene-photo'):
            photo = page.locator(selector)
            photo.scroll_into_view_if_needed()
            photo.evaluate('i => i.decode()')
            test.check(photo.evaluate('i => i.naturalWidth >= 640 && i.getBoundingClientRect().height >= 120'),
                       f'Visible photographic background: {selector}')
        atlas = page.get_by_role('navigation', name='Explore the four education records')
        tiles = atlas.get_by_role('link')
        expect(tiles).to_have_count(4)
        destinations = ['#education-mgm', '#education-gvhss', '#education-cas', '#education-gec']
        for link, target in zip(tiles.all(), destinations):
            expect(link).to_have_attribute('href', target)
            expect(page.locator(target + ' video[controls]')).to_have_count(1)
        tiles.first.click()
        expect(page.locator(destinations[0] + ' .lo-school-hero')).to_be_in_viewport()
        employers = page.locator('#experience .lo-employer')
        expect(employers).to_have_count(3)
        for card in employers.all():
            image = card.locator('.employer-cover-image')
            image.scroll_into_view_if_needed()
            image.evaluate('img=>img.decode()')
            test.check(image.evaluate('img=>img.naturalWidth>=400 && img.clientHeight>=100'),
                       'Employer cover displays a decoded image alongside its film')
            expect(card.locator('a.employer-source-credit')).to_have_attribute('href', re.compile('^https://'))
            thumbs = card.locator('.industry-proof-grid button')
            expect(thumbs).to_have_count(4)
            thumbs.last.click()
            expect(thumbs.last).to_have_attribute('aria-pressed', 'true')
            expect(card.locator('.industry-plate[data-active] a')).to_have_attribute('href', re.compile('^https://'))
            thumbs.last.press('Home')
            expect(thumbs.first).to_be_focused()
            expect(thumbs.first).to_have_attribute('aria-pressed', 'true')
            expect(card.locator('video[controls]')).to_have_count(1)
        handles = [('gmail','mailto:oyadarsh@gmail.com'), ('phone','tel:+919061448229'),
                   ('github','https://github.com/oyadarsh-hue'), ('linkedin','https://www.linkedin.com/in/')]
        for icon, destination in handles:
            link = page.locator(f'#contact a[href^="{destination}"]').first
            image = link.locator(f'img[src$="/{icon}.svg"]')
            image.scroll_into_view_if_needed()
            image.evaluate('i=>i.decode()')
            test.check(image.evaluate('i=>i.naturalWidth>0 && i.getBoundingClientRect().width>=16')
                       and bool(link.get_attribute('aria-label') or link.inner_text().strip()),
                       f'Contact {icon} icon loads and has an accessible link')
        page.locator('#menuButton').click()
        expect(page.locator('#menuButton')).to_have_attribute('aria-expanded', 'true')
        page.keyboard.press('Escape')
        expect(page.locator('#menuButton')).to_have_attribute('aria-expanded', 'false')
        page.locator('#menuButton').click()
        page.locator('#nav a[href="#skills"]').click()
        expect(page.locator('#menuButton')).to_have_attribute('aria-expanded', 'false')
        test.check(page.url.endswith('#skills'), 'Mobile navigation reaches the selected section')
        page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
        test.capture(page, 'portfolio-mobile')

        page.locator('#menuButton').click()
        page.locator('#more-links summary').click()
        studio = page.get_by_role('link', name=re.compile(r'^Audio studio\b', re.IGNORECASE)).first
        studio.click()
        expect(page).to_have_url(re.compile('^' + re.escape(test.base + 'audio-studio.html') + r'(?:[?#].*)?$'))
        expect(page.locator('#sourceText')).to_be_visible()
        expect(page.locator('#output')).to_be_visible()
        test.layout(page, 'audio studio / mobile')
        expect(page.locator('#studioMotion')).to_have_count(0)
        expect(page.locator('html')).to_have_attribute('data-studio-fx','on')
        page.wait_for_function("document.querySelector('.studio-monitor')?.classList.contains('in-sight')")
        test.check(page.locator('.sweep-head').evaluate("e=>getComputedStyle(e).animationName==='studio-scan'"),
                   'The visible Studio reference sweep runs despite the old saved pause')
        page.emulate_media(reduced_motion='reduce')
        expect(page.locator('html')).to_have_attribute('data-studio-fx','off')
        test.check(page.locator('.sweep-head').evaluate("e=>getComputedStyle(e).animationName==='none'"),
                   'The Studio reference sweep stops for system reduced motion')
        page.emulate_media(reduced_motion='no-preference')
        test.visit(page)

        palettes = set()
        for case in sorted((ROOT / 'projects').glob('*.html')):
            test.visit(page, f'projects/{case.name}')
            expect(page.locator('.case-evidence')).to_be_visible()
            expect(page.locator('#motionButton')).to_have_count(0)
            expect(page.locator('body')).to_have_class(re.compile(r'\bim-running\b'))
            cover = page.locator('.case-splash .cover-image img')
            cover.evaluate('img=>img.decode()')
            test.check(cover.evaluate('img=>img.naturalWidth>=640 && img.clientHeight>=250'),
                       case.stem + ' has a large photographic cover')
            title = page.locator('.case-splash .ed-title')
            expect(page.locator('h1[data-motion-title]')).to_be_visible()
            expect(page.locator('.cover-image[data-motion-frame]')).to_be_visible()
            plate = page.locator('[data-case-plate]')
            workflow = plate.get_by_role('button', name='Workflow', exact=True)
            workflow.focus()
            page.keyboard.press('Enter')
            expect(workflow).to_have_attribute('aria-pressed', 'true')
            expect(plate.locator('#plate-artwork')).to_be_hidden()
            steps = plate.locator('#plate-workflow li').all_text_contents()
            test.check(steps == page.locator('#workflow .flow-steps li h3').all_text_contents(),
                       case.stem + ' shows its own documented workflow in the project frame')
            plate.get_by_role('button', name='Artwork', exact=True).click()
            expect(plate.locator('#plate-artwork')).to_be_visible()
            expect(page.locator('.v8-cover-actions a[href="#workflow"]')).to_be_visible()
            expect(page.locator('.v8-cover-actions a[href="#film"]')).to_be_visible()
            palettes.add(page.locator('body').evaluate('b=>getComputedStyle(b).getPropertyValue("--tone").trim()'))
            kicker = page.locator('.case-splash .v8-hinge')
            splash = page.locator('.case-splash')
            top = splash.evaluate('e => e.getBoundingClientRect().top + scrollY')
            page.evaluate("y => scrollTo({top:y, behavior:'instant'})", top)
            page.wait_for_timeout(100)
            initial = title.evaluate('t=>getComputedStyle(t).transform')
            rotation = kicker.evaluate('e=>getComputedStyle(e).rotate')
            page.evaluate("y => scrollTo({top:y, behavior:'instant'})", top + 180)
            page.wait_for_function('initial=>getComputedStyle(document.querySelector(".case-splash .ed-title")).transform!==initial',
                                   arg=initial)
            test.check(kicker.evaluate('e=>getComputedStyle(e).rotate') != rotation,
                       case.stem + ' section label rotates with the actual scroll position')
            expect(page.locator('.case-jump a[href="#workflow"]')).to_be_visible()
            expect(page.locator(f'.screen-card[data-clip="{case.stem}"] video')).to_have_count(1)
            test.layout(page, case.stem + ' mobile')
        test.check(len(palettes) == 5 and '' not in palettes, 'Every case has its own palette')
        page.emulate_media(reduced_motion='reduce')
        expect(page.locator('body')).not_to_have_class(re.compile(r'\bim-running\b'))
        test.check(kicker.evaluate('e=>getComputedStyle(e).rotate') == 'none', 'System reduced motion freezes case rotation')
        page.emulate_media(reduced_motion='no-preference')
        expect(page.locator('body')).to_have_class(re.compile(r'\bim-running\b'))
        test.visit(page)
        gallery = page.locator(".plate-grid")
        expect(gallery.locator("a")).to_have_count(5)
        for edition, opacity in (("workflow","1"),("stills","0")):
            choice = page.locator(f'[data-gallery-view="{edition}"]')
            choice.click()
            expect(choice).to_have_attribute("aria-pressed", "true")
            expect(gallery.locator(".folio-plate-art").first).to_have_css("opacity", opacity)
            image_class = ".folio-plate-still" if edition == "stills" else ".folio-plate-art"
            test.check(gallery.locator(image_class).evaluate_all("""async images => {
                await Promise.all(images.map(image => image.decode()));
                return images.length === 5 && new Set(images.map(image => image.currentSrc)).size === 5 &&
                    images.every(image => image.naturalWidth >= image.clientWidth && image.naturalHeight > 0);
            }"""), f"Switching to {edition} shows the chosen edition's decoded project imagery")
        for width in (320,390,768,1440):
            page.set_viewport_size({"width":width,"height":900})
            test.check(gallery.evaluate("""nav => nav.scrollWidth <= nav.clientWidth + 1 &&
                [...nav.querySelectorAll('a')].every(a => {
                    const box = a.getBoundingClientRect();
                    return box.left >= -1 && box.right <= innerWidth + 1 && box.height > 20;
                })"""), f"All five project links fit the {width}px index without sideways scrolling")
        for link in gallery.locator("a").all():
            destination = link.get_attribute("href")
            link.click()
            expect(page.locator(destination)).to_be_in_viewport()
            test.check(page.url.endswith(destination), f"Portfolio index opens {destination}")
        page.locator("#projectSearch").fill("quietnote")
        shown = page.locator("#project-assenttag")
        expect(shown).to_be_hidden()
        gallery.locator('a[href="#project-assenttag"]').click()
        expect(shown).to_be_in_viewport()
        test.check(page.url.endswith("#project-assenttag"),"Gallery navigation reaches a project previously hidden by search")
        test.visit(page, 'recruiter.html')
        test.check(page.locator('a[href="index.html#skills"]').count() > 0, 'Recruiter view links to skills')
        page.emulate_media(media='print')
        expect(page.locator('#contact')).to_be_visible()
    with browser.new_context(java_script_enabled=False, viewport={'width': 390, 'height': 844}) as context:
        page = test.page(context)
        test.visit(page)
        first_photo = page.locator('.scene-strip img[data-desk-image="workspace"][data-active="true"]')
        page.locator('.scene-strip').scroll_into_view_if_needed()
        expect(first_photo).to_be_visible()
        test.check(first_photo.evaluate("async img=>{await img.decode();return img.naturalWidth >= 640}") and
                   page.locator('#sceneName').inner_text().strip() and page.locator('#deskDescription').inner_text().strip(),
                   'The opening development photograph and its caption are readable without JavaScript')
        expect(page.locator('[data-project-tags]:visible')).to_have_count(5)
        expect(page.locator('[data-lo-category]:visible')).to_have_count(6)
        test.check(page.locator('a[href$=".pdf"]:visible').count() > 0, 'CV is reachable without JavaScript')
        gallery = page.locator('.plate-grid a')
        test.check(gallery.count()==5 and gallery.evaluate_all("links=>links.every(a=>document.querySelector(a.hash)?.matches('.project-card'))"),
                   'All five static gallery links identify their project card without JavaScript')
        videos = page.locator('.screen-card video')
        test.check(videos.count() == 21 and videos.evaluate_all("""vs=>vs.every(v=>
            v.playsInline && v.controls && (v.getAttribute('src') || v.querySelector('source[src]'))
        )"""), 'All twenty-one native videos work without JavaScript')
        expect(page.locator('#journey-film a[href="assets/field/journey-v8.mp4"]')).to_be_visible()
        test.check(True, 'Journey film has its own native UHD link without JavaScript')
        test.layout(page, 'no JavaScript')
    with browser.new_context(color_scheme='dark', reduced_motion='reduce') as context:
        context.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})")
        page = test.page(context)
        test.visit(page)
        check_theme(page, test, 'dark')
        page.locator('#themeToggle').click()
        check_theme(page, test, 'light')
        test.check(True, 'Theme still switches with storage disabled')
        test.visit(page, 'projects/quietnote.html')
        page.locator('#features').scroll_into_view_if_needed()
        expect(page.locator('#motionButton')).to_have_count(0)
        test.check(page.locator('[data-motion-title], [data-motion-frame]').evaluate_all(
            'nodes=>nodes.every(e=>e.getAnimations().length===0)'), 'Case text and frames respect system reduced motion')

    with browser.new_context(viewport={'width': 390, 'height': 844}) as context:
        page = test.page(context)
        test.visit(page)
        card = page.locator('figure[data-clip="sslc"]')
        panel = card.locator('.film-language')
        panel.locator('summary').first.click()
        panel.locator('select').first.select_option('description')
        summary = panel.locator('.film-text-pair p').first
        expect(summary).to_contain_text('school courtyard', ignore_case=True)
        expect(summary).to_contain_text('Thamarassery Churam')
        studio = panel.get_by_role('link', name='Open in Audio Studio', exact=False)
        expect(studio).to_have_attribute('href', re.compile('edition=documentary'))
        card.locator('.screen-quality select').select_option('photo')
        expect(summary).to_contain_text('A panorama of Thamarassery Churam')
        expect(studio).to_have_attribute('href', re.compile('edition=photo'))
        card.locator('.screen-quality select').select_option('uhd')
        expect(summary).to_contain_text('school courtyard', ignore_case=True)
        expect(studio).to_have_attribute('href', re.compile('edition=documentary'))
        test.visit(page, 'audio-studio.html?film=bsc&mode=description&lang=ml')
        expect(page.locator('#sourceText')).to_have_value(re.compile('Thamarassery street', re.I))
        expect(page.locator('#sourceText')).to_have_value(re.compile('motherboard'))
        expect(page.locator('#output')).to_have_attribute('lang','ml')
        expect(page.locator('#output')).to_have_value(re.compile(r'[\u0d00-\u0d7f]'))
        expect(page.locator('#filmNotice')).to_contain_text('Documentary edition')
        test.visit(page, 'audio-studio.html?film=bsc&mode=description&lang=en&edition=photo')
        expect(page.locator('#sourceText')).to_have_value(re.compile('close-up of a green computer motherboard', re.I))
        test.visit(page, 'audio-studio.html?film=bsc&mode=description&lang=hi')
        expect(page.locator('#output')).to_have_value(re.compile('मदरबोर्ड'))
        expect(page.locator('#output')).to_have_attribute('lang','hi')
        expect(page.locator('#outputOrigin')).to_contain_text('bundled description')
        test.visit(page, 'audio-studio.html?film=bsc&mode=description&lang=ar-KW')
        expect(page.locator('#output')).to_have_attribute('lang','ar-KW')
        expect(page.locator('#output')).to_have_value(re.compile(r'[\u0600-\u06ff]'))
        expect(page.locator('#voiceCap')).not_to_contain_text('Kuwaiti accent')
        test.visit(page, 'audio-studio.html?film=bsc&mode=description&lang=en&edition=original')
        expect(page.locator('#sourceText')).to_have_value(re.compile('lamp', re.I))
        test.visit(page, 'audio-studio.html?film=bsc&mode=narration&lang=en&edition=photo')
        expect(page.locator('#resultAudio')).to_have_attribute('src', re.compile(r'/photo-editions/bsc\.mp4'))
        test.check(True, 'Documentary, low-data photo and original archive descriptions match the selected edition')
