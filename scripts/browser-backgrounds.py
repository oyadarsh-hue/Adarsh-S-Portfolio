"""Verify independent films, their actual media streams, photography and scroll effects."""

import base64
import hashlib
import re
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect
from browser_fixture import ROOT, run_suite

PROJECTS = ("assenttag", "epigraphix-ai", "aegisforge-x", "deciphera", "quietnote")
DESK_SCENES = ("workspace", "pair-review", "source-code", "server-operations", "device-bench")
SCHOOLS = {"mca": "Thrissur", "bsc": "Thamarassery", "hse": "Thamarassery", "sslc": "Engapuzha"}
COMPANIES = {"bluegen": "Bluegen", "skybrisk": "Skybrisk", "codtech": "CODTECH"}
DOCUMENTARY = set(SCHOOLS) | set(COMPANIES)
CLIPS = (*PROJECTS, *SCHOOLS, *COMPANIES, "publication")
LONG = {"projects": "project-film", "journey": "journey-film"}
LONG_VERSION = {"projects": "v2", "journey": "v8"}
PREMIERES = {"premiere-teaser": ("project-premiere","trailer"), "premiere-loop": ("dimension-premiere","kinetic")}
# Each independent frame pairs a scored remaster with the original download.
ARCHIVE = {
    "orbit": ("orbit-reel", "orbit-score", "assets/field/film.mp4", 15),
    "landscape": ("landscape-reel", "landscape-score", "assets/field/landscape.mp4", 9),
    "original-project": ("original-project-reel", "teaser-remaster", "assets/video/adarsh-project-reel.mp4", 16),
    "original-loop": ("original-loop-reel", "loop-remaster", "assets/video/dimensional-loop.mp4", 8),
}


def frame_for(page, slug):
    return page.locator(f'.screen-card[data-clip="{slug}"]')


def quality(frame):
    return frame.locator(".screen-quality select")


def until_video(frame, expression, argument=None):
    slug = frame.get_attribute("data-clip")
    frame.page.wait_for_function(
        f"""([slug, arg]) => {{
        const v = document.querySelector('.screen-card[data-clip="' + slug + '"] video');
        return v && ({expression});
    }}""",
        arg=[slug, argument],
        timeout=25000,
    )


def scroll(page, y):
    page.evaluate("y => window.scrollTo({top:y,behavior:'instant'})", y)
    page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")


def wait_for_ambient(page, name, topic):
    # These desktop and mobile contexts both request the lightweight HD rendition.
    page.wait_for_function("""([name, topic]) => {
        const backdrop = document.querySelector('body > .portfolio-backdrop');
        const video = backdrop?.shadowRoot?.querySelector('video[data-current]');
        const data = video?.dataset;
        if (!data || data.scene !== name || data.topic !== topic ||
            ['scene','topic','clip','title','project','demo','realistic','total']
                .some(k => backdrop.dataset[k] !== data[k])) return false;
        const clip = name === 'hero' ? window.portfolioDemos?.[data.project]?.[data.demo]
                                     : window.portfolioClips?.[topic]?.[data.clip];
        return clip && data.title === clip.title && video.currentSrc.endsWith('/' + clip.hd)
            && video.videoWidth === 1280 && video.videoHeight === 720
            && video.muted && video.playsInline && !video.controls && !video.paused
            && video.currentTime > 0 && getComputedStyle(video).opacity === '1';
    }""", arg=[name, topic])


def verify_backdrop_pixels(page, test):
    # Sample the actual page behind the copy, away from the separate canvas.
    # Three different shots keep a similar patch of sky or wall in a single
    # crop from dominating the result. Leave the light overlay in place.
    expect(page.locator('html')).to_have_attribute('data-theme', 'light')
    page.evaluate('document.fonts.ready')
    host = page.locator('.portfolio-backdrop')
    video = host.locator('video[data-current]')
    freeze = page.add_style_tag(content='*, *::before, *::after { animation-play-state: paused !important; transition: none !important; }')
    captures = {'#hero-title': [], '.intro-line': []}
    for index, slug in enumerate(('assenttag', 'epigraphix-ai', 'quietnote')):
        if index:
            video.evaluate('v => { v.currentTime = v.duration - .2 }')
            expect(host).to_have_attribute('data-clip', str(index))
            wait_for_ambient(page, 'hero', 'workspace')
        expect(host).to_have_attribute('data-project', slug)
        expect(host).to_have_attribute('data-realistic', 'true')
        for selector, frames in captures.items():
            frames.append(base64.b64encode(page.locator(selector).screenshot(type='png')).decode('ascii'))
    for selector, frames in captures.items():
        changed = page.evaluate('''async encoded => {
            const frames = await Promise.all(encoded.map(async value => {
                const image = new Image();
                image.src = 'data:image/png;base64,' + value;
                await image.decode();
                const canvas = document.createElement('canvas');
                canvas.width = 96; canvas.height = 36;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
                return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            }));
            let count = 0;
            for (let p = 0; p < frames[0].length; p += 4) {
                for (let c = 0; c < 3; c++) {
                    const values = frames.map(f => f[p+c]);
                    if (Math.max(...values) - Math.min(...values) >= 12) {
                        count++;
                        break;
                    }
                }
            }
            return count / (frames[0].length / 4);
        }''', frames)
        width = page.viewport_size['width']
        test.check(changed >= .10, f'Light mode at {width}px shows moving footage behind {selector} '
                   f'({changed:.0%} of sampled pixels change)')
    freeze.evaluate('s=>s.remove()')


def verify_development_photos(page, test):
    desk_photos = page.locator(".scene-strip img[data-desk-image]")
    scene_paths = [f"assets/field/development-v13/{key}.webp" for key in DESK_SCENES]
    expect(desk_photos).to_have_count(5)
    test.check(desk_photos.evaluate_all("photos=>photos.map(p=>p.dataset.deskImage)") == list(DESK_SCENES),
               "All five development photos have matching desk keys")
    test.check(desk_photos.evaluate_all("photos=>photos.map(p=>p.getAttribute('src') || p.dataset.src)") == scene_paths,
               "The desk uses the five local development photographs in order")
    expect(page.locator("[data-scene-index], [data-scene-step], .landscape-tabs, .scene-strip button")).to_have_count(0)
    page.evaluate("document.fonts.ready")

    def read_frame(key):
        # The exposed photograph and its caption must agree after decoding.
        handle = page.wait_for_function("""expected => {
            const strips = document.querySelectorAll('.scene-strip [data-desk-image][data-active="true"]');
            const exposed = document.querySelectorAll('.scene-strip [data-desk-image]:not([aria-hidden="true"])');
            if (strips.length !== 1 || exposed.length !== 1 || exposed[0] !== strips[0])
                return false;
            const strip = strips[0], caption = document.querySelector('#sceneName');
            const copy = document.querySelector('#deskDescription').textContent.trim();
            if ((expected && strip.dataset.deskImage !== expected) ||
                !strip.complete || !strip.naturalWidth || !strip.alt.trim() || !caption.textContent.trim() ||
                !copy || copy !== strip.dataset.note ||
                caption.textContent.trim() !== strip.dataset.label || Number(getComputedStyle(strip).opacity) < .5)
                return false;
            const panel = strip.closest('.scene-strip').getBoundingClientRect();
            return {key: strip.dataset.deskImage, title: caption.textContent.trim(), copy,
                size: [panel.width, panel.height]};
        }""", arg=key, timeout=15000)
        try:
            return handle.json_value()
        finally:
            handle.dispose()

    top = page.locator(".scene-strip").evaluate("e => e.getBoundingClientRect().top + scrollY")
    scroll(page, round(top) + 1)
    test.check(page.evaluate("""() => {
        const hero = document.querySelector('.hero').getBoundingClientRect();
        const strip = document.querySelector('.scene-strip [data-desk-image][data-active="true"]').getBoundingClientRect();
        return hero.bottom <= 1 && strip.top < innerHeight && strip.bottom > 0 && strip.height > 60;
    }"""), "The strip remains on screen after the entire hero leaves the viewport")
    first = read_frame(None)
    start = DESK_SCENES.index(first["key"])
    titles = {first["title"]}
    captions = {first["copy"]}
    for step in range(1, len(DESK_SCENES) + 1):
        frame = read_frame(DESK_SCENES[(start + step) % len(DESK_SCENES)])
        titles.add(frame["title"])
        captions.add(frame["copy"])
        test.check(all(abs(a-b) <= 1 for a,b in zip(first["size"], frame["size"])),
                   f"{frame['key']}: photo and caption advance together without changing the strip size")
    test.check(len(titles) == len(captions) == len(DESK_SCENES), "Each photograph has its own title and description")
    page.emulate_media(reduced_motion="reduce")
    frozen = read_frame(None)
    page.wait_for_timeout(5700)  # Longer than the photo's 4.8-second dwell.
    test.check(read_frame(None) == frozen, "The operating system's reduced-motion preference freezes the desk")
    page.emulate_media(reduced_motion="no-preference")
    resumed = DESK_SCENES[(DESK_SCENES.index(frozen["key"]) + 1) % len(DESK_SCENES)]
    read_frame(resumed)
    test.check(True, "The visible strip resumes automatically when reduced motion is turned off")
    scroll(page, 0)


def verify_scroll_text(page, test, reduced=False):
    anchor = page.locator(".archive-head .type-anchor.scroll-type")
    anchor.scroll_into_view_if_needed()
    page.evaluate("document.fonts.ready")
    top = anchor.evaluate("e => e.getBoundingClientRect().top + scrollY")
    height = page.viewport_size["height"]
    start, finish = max(0, round(top - height * 0.72)), max(0, round(top - height * 0.32))
    states = []
    for y in (start, finish, start):
        scroll(page, y)
        if not reduced:
            # The visibility observer schedules the first paint of the heading.
            page.wait_for_function("""() => {
                const title = document.querySelector('.archive-head .type-anchor.scroll-type');
                const box = title.getBoundingClientRect();
                const expected = (innerHeight - box.top) / (innerHeight + box.height);
                return Math.abs(parseFloat(title.style.getPropertyValue('--type-progress')) - expected) < .0001;
            }""")
        states.append(
            anchor.evaluate("""e => {
            const nodes = [...e.querySelectorAll('.word-unit')];
            const paint = nodes.map(n => {
                const css = getComputedStyle(n);
                return [css.transform,css.translate,css.rotate,css.scale];
            });
            return {top: e.getBoundingClientRect().top+window.scrollY, height:e.offsetHeight,
                progress:getComputedStyle(e).getPropertyValue('--type-progress').trim(), paint};
        }""")
        )
    test.check(
        abs(states[0]["top"] - states[1]["top"]) < 1
        and states[0]["height"] == states[1]["height"]
        and abs(states[0]["top"] - states[2]["top"]) < 1,
        "Text animation leaves its layout anchor stable and jitter-free",
    )
    if reduced:
        test.check(
            states[0]["paint"] == states[1]["paint"],
            "Reduced motion freezes scroll-driven text transforms",
        )
    else:
        test.check(
            states[0]["progress"] != states[1]["progress"] and states[0]["paint"] != states[1]["paint"],
            "Actual word transforms change with scrolling",
        )
        test.check(
            states[0]["progress"] == states[2]["progress"] and states[0]["paint"] == states[2]["paint"],
            "Reversing scroll restores the same word position and angle",
        )


def verify_field_index(page, test, reduced=False):
    fields = page.get_by_role("list", name="Fields of work")
    expect(fields.get_by_role("listitem")).to_have_text(
        ["Full-stack engineering", "Computer vision", "Privacy & research", "DevOps"]
    )
    page.evaluate("document.fonts.ready")
    fields.scroll_into_view_if_needed()
    top = fields.evaluate("e => e.getBoundingClientRect().top + scrollY")
    for offset in (0.18, 0.54, 0.3):
        scroll(page, max(0, round(top - page.viewport_size["height"] * offset)))
        boxes = fields.evaluate("""list => {
            const within = (r, parent) => r.left >= parent.left - 1 && r.right <= parent.right + 1
                && r.top >= parent.top - 1 && r.bottom <= parent.bottom + 1;
            return [...list.children].map(item => {
                const range = document.createRange();
                range.selectNodeContents(item);
                const rect = item.getBoundingClientRect();
                const lines = [...range.getClientRects()];
                return {x: rect.x, width: rect.width, safe: lines.length > 0 && lines.every(
                    line => within(line, rect) && line.left >= 0 && line.right <= innerWidth + 1)
                    && list.scrollWidth <= list.clientWidth + 1 && getComputedStyle(list).transform === 'none'};
            });
        }""")
        test.check(all(cell["safe"] for cell in boxes),
                   f"All four fields are simultaneously readable at {page.viewport_size['width']}px while scrolling")
        layout = [(cell["x"], cell["width"]) for cell in boxes]
        if offset == 0.18:
            original = layout
        else:
            test.check(layout == original, "Vertical scroll never moves the field names sideways")
    if not reduced:
        expect(fields).to_have_class(re.compile(r'\bis-entered\b'))
    ink = fields.locator("li").first.evaluate("""e => {
        const s = getComputedStyle(e, '::before');
        return [s.animationName, s.animationDuration, s.animationIterationCount];
    }""")
    test.check(ink[0] == "none" if reduced else ink[0] == "field-ink" and ink[2] == "1" and float(ink[1][:-1]) < 1,
               "System reduce disables the accent" if reduced else "Only the short, single-pass ink mark animates")


def verify_story(page, test, static=False):
    story = page.locator("#photo-story")
    slides = story.locator(".story-slide")
    expect(slides).to_have_count(3)
    if static:
        expect(story).not_to_have_class(re.compile(r"story-running"))
        for slide in slides.all():
            slide.scroll_into_view_if_needed()
            test.check(slide.evaluate("s=>!s.inert && getComputedStyle(s).opacity==='1' && s.offsetHeight>=200"),
                       "Reduced-motion photo chapter stays readable")
        return
    region = story.locator(".story-scroll")
    top, distance, height = region.evaluate("""e=>[Math.round(e.getBoundingClientRect().top + scrollY),
        e.offsetHeight-e.querySelector('.story-stage').offsetHeight,e.offsetHeight]""")
    test.check(distance > 0, "Three-chapter photographic story has native scroll space")
    for index in (0, 1, 2, 1, 0):
        scroll(page, top + round(distance * (index + .45) / 3))
        active = story.locator(".story-slide.current")
        expect(active).to_have_attribute("data-step", str(index))
        image = active.locator(":scope > img")
        image.evaluate("i=>i.decode()")
        evidence = active.locator(".folio-journal-print img")
        evidence.evaluate("i=>i.decode()")
        test.check(evidence.evaluate("i=>i.naturalWidth>0"), "The active story's evidence print decodes")
        test.check(active.evaluate("""s=>!s.inert && s.querySelector('img').naturalWidth>=640 &&
            s.getBoundingClientRect().height>=220 && s.getBoundingClientRect().top<innerHeight"""),
                   f"Photo chapter {index + 1} is visible with loaded artwork")
        test.check(region.evaluate("e=>e.offsetHeight")==height
                   and abs(region.evaluate("e=>e.getBoundingClientRect().top+scrollY")-top) <= 1,
                   "Photo story retains its anchor and height during forward and reverse scrolling")
    button = story.locator('[data-story-to="2"]')
    button.focus()
    page.keyboard.press("Enter")
    expect(story.locator(".story-slide.current")).to_have_attribute("data-step","2")
    expect(button).to_have_attribute("aria-current","true")


def verify_stream(frame, hd, source, test):
    width, height = (1280, 720) if hd else (3840, 2160)
    until_video(
        frame,
        """v.readyState >= 2 && v.videoWidth === arg.width && v.videoHeight === arg.height &&
        (arg.source === 'blob:' ? v.currentSrc.startsWith('blob:') : v.currentSrc.endsWith('/' + arg.source))""",
        {"width": width, "height": height, "source": source},
    )
    test.check(
        frame.locator("video").evaluate("v => v.playsInline && v.controls && v.duration > 0"),
        f"{frame.get_attribute('data-clip')}: native inline {width}×{height} playback",
    )


def play(frame):
    frame.locator("video").evaluate("v => v.play()")


def verify_audible(video, start, label, test):
    # Measure actual decoded PCM; an audio track can contain silence.
    stats = video.evaluate("""async (v, start) => {
        v.currentTime = start;
        const ctx = window.portfolioAudioTest ||= new AudioContext();
        if (!v._testAnalyser) {
            v._testAnalyser = ctx.createAnalyser();
            v._testAnalyser.fftSize = 2048;
            ctx.createMediaElementSource(v).connect(v._testAnalyser);
            v._testAnalyser.connect(ctx.destination);
        }
        await ctx.resume(); await v.play();
        const data = new Float32Array(v._testAnalyser.fftSize);
        let rms = 0;
        for (let i=0; i<50 && rms<.009; i++) {
            await new Promise(r => setTimeout(r, 65));
            v._testAnalyser.getFloatTimeDomainData(data);
            rms = Math.max(rms, Math.sqrt(data.reduce((sum,x) => sum+x*x,0) / data.length));
        }
        v.pause();
        return {rms, muted:v.muted, volume:v.volume};
    }""", start)
    test.check(
        stats["rms"] > 0.003 and not stats["muted"] and stats["volume"] > 0,
        f"{label}: decoded audio is audible (sample RMS {stats['rms']:.4f})",
    )


def verify_audio_and_captions(frame, slug, test):
    video = frame.locator("video")
    track = video.locator('track[kind="captions"]')
    expected = f"assets/field/{slug}-v2.vtt" if slug in LONG else f"assets/clips/{slug}.vtt"
    expect(track).to_have_attribute("src", expected)
    expect(track).to_have_attribute("srclang", "en")
    track.evaluate("t => t.track.mode = 'showing'")
    until_video(
        frame,
        "v.querySelector('track[kind=\"captions\"]').readyState === 2 && v.textTracks[0].cues?.length > 0",
    )
    timeline = track.evaluate("""t => [...t.track.cues].map(c => [c.startTime,c.endTime,c.text])""")
    duration = video.evaluate("v => v.duration")
    test.check(
        0 <= timeline[0][0] < 1.5
        and all(
            cue[2].strip()
            and 0 <= cue[0] < cue[1] <= duration + 0.25
            and (not i or cue[0] >= timeline[i - 1][0])
            for i, cue in enumerate(timeline)
        ),
        f"{slug}: captions are local to this film’s timeline",
    )

    verify_audible(video, timeline[0][0] + .12, slug, test)
    cue = timeline[len(timeline) // 2]
    video.evaluate("(v, n) => {v.currentTime = n}", (cue[0] + cue[1]) / 2)
    until_video(frame, "Array.from(v.textTracks[0].activeCues || []).some(c => c.text === arg)", cue[2])
    test.check(True, f"{slug}: seeking displays the matching spoken caption")


def verify_master(frame, slug, test):
    video = frame.locator("video")
    download = frame.locator("[data-uhd]")
    expect(download).to_have_attribute("href", video.evaluate("v => v.currentSrc"))
    name = download.get_attribute("download")
    test.check(
        bool(name and name.lower().endswith(".mp4")), f"{slug}: master has a downloadable MP4 filename"
    )
    digest = video.evaluate("""async v => {
      const bytes = await (await fetch(v.currentSrc)).arrayBuffer();
      const hash = await crypto.subtle.digest('SHA-256',bytes);
      return [...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');
    }""")
    expected = frame.page.locator("#filmInfo").evaluate(
        "(node,name) => JSON.parse(node.textContent)[name].masterSha256", slug
    )
    test.check(digest == expected, f"{slug}: the playing 4K Blob matches the master")
    with frame.page.expect_download() as result:
        download.click()
    saved = result.value
    test.check(saved.suggested_filename == name, f"{slug}: downloaded filename matches")
    with Path(saved.path()).open("rb") as stream:
        test.check(
            hashlib.file_digest(stream, "sha256").hexdigest() == expected,
            f"{slug}: saved UHD download exactly matches the master bytes",
        )


def verify_program(frame, slug, test):
    program = frame.locator("[data-chapters]").locator("xpath=ancestor::details[1]")
    if program.count() and not program.evaluate("e => e.open"):
        program.locator(":scope > summary").click()
    chapters = frame.locator("[data-chapters] button")
    starts = chapters.evaluate_all("buttons => buttons.map(b => Number(b.dataset.start))")
    duration = frame.locator("video").evaluate("v => v.duration")
    test.check(
        len(starts) > 1 and starts == sorted(set(starts)) and all(0 <= n < duration for n in starts),
        f"{slug}: ordered chapters fit within this program",
    )
    for i, start in enumerate(starts):
        btn = chapters.nth(i)
        test.check(bool(btn.inner_text().strip()), f"{slug}: chapter {i + 1} has a name")
        if i == len(starts) - 1:
            btn.focus()
            frame.page.keyboard.press("Enter")
        else:
            btn.click()
        until_video(frame, "!v.seeking && Math.abs(v.currentTime - arg) < 1.75", start)
    test.check(True, f"{slug}: all chapters seek in their own video, including from keyboard")
    transcript = frame.locator("[data-transcript]")
    details = transcript.locator("xpath=ancestor-or-self::details[1]")
    if not details.evaluate("e => e.open"):
        details.locator("summary").click()
    test.check(len(transcript.inner_text().strip()) > 60, f"{slug}: complete transcript is readable")
    details.locator("summary").click()


def verify_still_seek(frame, index, test):
    slug = frame.get_attribute("data-clip")
    button = frame.locator(".still-options button").nth(index)
    expect(button).to_be_visible()
    label = ("Opening", "Middle", "Closing")[index]
    expect(button.locator("span")).to_have_text(label)
    expect(button).to_have_attribute("aria-label", re.compile(label + r".*\d+:\d\d"))
    button.scroll_into_view_if_needed()
    sheet = f"film-v8/{slug}-sheet.webp" if slug in DOCUMENTARY else f"frames-v6/{slug}.webp"
    frame.page.wait_for_function("""([slug, sheet]) =>
        getComputedStyle(document.querySelector('[data-sheet="'+slug+'"] button')).backgroundImage.includes('/'+sheet)
    """, arg=[slug, sheet])
    start = float(button.get_attribute("data-frame-time"))
    button.focus()
    frame.page.keyboard.press("Enter")
    until_video(frame, "!v.paused && !v.seeking && v.currentTime >= arg-.15 && v.currentTime < arg+1.5", start)
    expect(button).to_have_attribute("aria-current","true")
    test.check(True, f"{slug}: thumbnail {index + 1} loads the right sheet and starts its own film at {start}s")


def verify_recording_link(panel, slug, lang, test):
    link = panel.locator(".film-audio-actions a[download]")
    expect(link).to_be_visible()
    url = urlsplit(link.get_attribute("href"))
    # The first set of Malayalam dubs was retained; Hindi and Spanish were rerecorded in v6.
    bundle = {"ml": "dubs-v5", "hi": "dubs-v6", "es": "dubs-v6"}[lang]
    test.check(url.path.endswith(f"/assets/{bundle}/{slug}-{lang}.m4a") and parse_qs(url.query).get("v")==["6"],
               f"{slug}: {lang} download uses the current recorded soundtrack")


def verify_language_panels(page, test):
    expect(page.locator(".screen-card .film-language")).to_have_count(21)
    panels = {}
    for slug in ("assenttag", "journey", "premiere-loop"):
        panel = frame_for(page, slug).locator(".film-language")
        panel.locator(":scope > summary").click()
        modes = panel.get_by_role("combobox",name="Track", exact=True)
        languages = panel.get_by_role("combobox",name="Language",exact=True)
        expect(languages).to_be_visible()
        if slug != "premiere-loop":
            languages.select_option("ml")
            verify_recording_link(panel,slug,"ml",test)
            listen = panel.get_by_role("button", name="Listen", exact=True)
            listen.click()
            expect(panel.get_by_role("status")).to_contain_text("Playing", timeout=15000)
            panel.get_by_role("button", name="Stop audio").click()
        modes.select_option("description")
        languages.select_option("en")
        transcript = panel.locator("details:has(.film-text-pair)")
        transcript.locator("summary").click()
        words = transcript.locator('p[lang="en"]').first
        expect(words).to_be_visible()
        test.check(len(words.inner_text().strip()) > 25, f"{slug}: written visual description")
        expect(words).to_have_attribute("lang","en")
        studio = panel.get_by_role("link", name=re.compile("Open in Audio Studio"))
        expect(studio).to_have_attribute("href",re.compile("film="+slug))
        if slug == "premiere-loop":
            panel.get_by_role("button",name="Listen",exact=True).click()
            expect(panel.get_by_role("status")).to_contain_text("Playing",timeout=15000)
            panel.get_by_role("button",name="Stop audio").click()
            languages.select_option("ml")
            translation = transcript.locator('p[lang="ml"]')
            expect(translation).to_be_visible()
            test.check(len(translation.inner_text().strip()) > 20, "Malayalam wording appears beside the English original")
            panel.get_by_role("button",name="Prepare WAV").click()
            download = panel.locator(".film-audio-actions a[download]")
            expect(download).to_have_attribute("download","premiere-loop-description-ml.wav",timeout=15000)
            header = download.evaluate("""async a=>{
                const bytes=await (await fetch(a.href)).arrayBuffer();
                return [new TextDecoder().decode(bytes.slice(0,4)),new TextDecoder().decode(bytes.slice(8,12)),bytes.byteLength];
            }""")
            test.check(header[:2]==["RIFF","WAVE"] and header[2]>10000,
                       "The selected Malayalam visual description exports as a real WAV")
        panels[slug] = panel
    # Right-to-left text must be announced and painted using the selected language.
    panel = panels["assenttag"]
    panel.get_by_role("combobox",name="Track",exact=True).select_option("narration")
    panel.get_by_role("combobox",name="Language",exact=True).select_option("ur")
    words = panel.locator('.film-text-pair p[lang="ur"]')
    expect(words).to_be_visible()
    expect(words).to_have_attribute("dir","rtl")
    test.check(len(words.inner_text().strip()) > 30,"Urdu narration transcript survives a mode and language change")
    language = panel.get_by_role("combobox", name="Language", exact=True)
    language.select_option("hi")
    verify_recording_link(panel,"assenttag","hi",test)
    panel.get_by_role("button",name="Play with film").click()
    expect(panel.get_by_role("status")).to_contain_text("Playing translated",timeout=15000)
    video = frame_for(page,"assenttag").locator("video")
    test.check(video.evaluate("v=>!v.paused && v.muted"),"Recorded Hindi plays in sync with the muted original")
    language.select_option("es")
    verify_recording_link(panel,"assenttag","es",test)
    test.check(video.evaluate("v=>v.paused && !v.muted"),"Changing to Spanish stops the preceding dub and restores original audio")
    language.select_option("arc")
    expect(panel.get_by_role("button",name="Play with film")).to_be_hidden()
    expect(panel.locator(".film-text-pair p").first).to_have_attribute("lang","en")
    expect(panel.get_by_role("link",name=re.compile("Open in Audio Studio"))).to_have_attribute("href",re.compile(r"lang=arc"))


def check_placement(page, test):
    test.check(
        page.locator(".screen-card[data-clip]").count() == 21,
        "Twenty-one independent frames on the homepage",
    )
    for slug, (identifier, _) in PREMIERES.items():
        frame = frame_for(page, slug)
        expect(frame).to_have_id(identifier)
        test.check(frame.evaluate("e=>!!e.closest('#new-films')"), f"{slug}: dedicated premiere player")
    for slug in CLIPS:
        frame = frame_for(page, slug)
        expect(frame).to_have_count(1)
        expect(frame.locator("video")).to_have_count(1)
        if slug in PROJECTS:
            test.check(
                frame.evaluate('(e,id) => !!e.closest("#project-"+id)', slug),
                f"{slug}: film is in the matching case-study card",
            )
        elif slug == "publication":
            test.check(
                frame.evaluate('e => !!e.closest("#publication")'), "Research film belongs to the paper"
            )
        else:
            parent = ".lo-school" if slug in SCHOOLS else ".lo-employer"
            expected = (SCHOOLS | COMPANIES)[slug]
            test.check(
                expected.lower()
                in frame.locator('xpath=ancestor::*[contains(@class,"' + parent[1:] + '")][1]')
                .inner_text()
                .lower(),
                f"{slug}: film belongs to the correct institution or employer",
            )
    for slug, target in {**LONG, **{s: v[0] for s, v in ARCHIVE.items()}}.items():
        frame = frame_for(page, slug)
        test.check(
            frame.get_attribute("id") == target and frame.evaluate('e => !!e.closest("#showreel")'),
            f"{slug}: own visible frame and direct anchor in the theatre",
        )
    test.check(
        page.locator("#showreel .screen-card").count() == 6,
        "The theatre contains both narrated films and four separate scored archive editions",
    )
    for width in (1440, 768, 390, 320):
        page.set_viewport_size({"width": width, "height": 900})
        sizes = page.locator(".screen-card").evaluate_all("""nodes => nodes.map(n => {
            const b=n.getBoundingClientRect();return [b.left,b.right,b.width];
        })""")
        test.check(
            all(a >= -2 and b <= width + 2 and c > 140 for a, b, c in sizes),
            f"All twenty-one film frames fit at {width}px",
        )
        albums = page.locator('#experience .industry-proof-grid')
        test.check(albums.count() == 3 and albums.evaluate_all("""grids => grids.every(grid => {
            const tiles = [...grid.querySelectorAll('button')].map(button => button.getBoundingClientRect());
            const panel = grid.getBoundingClientRect();
            return tiles.length === 4 && grid.scrollWidth <= grid.clientWidth + 1
                && tiles.every(tile => tile.width >= 72 && tile.height >= 44 &&
                    tile.left >= panel.left - 1 && tile.right <= panel.right + 1)
                && Math.abs(tiles[0].top - tiles[1].top) <= 1 && tiles[2].top > tiles[0].top;
        })"""), f"Four employer photographs fit together in each grid at {width}px")
        test.layout(page, f"theatre and inline players / {width}")
    page.set_viewport_size({"width": 1440, "height": 900})


with run_suite("backgrounds") as (browser, test):
    with browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="light") as context:
        # Returning visitors can still have the former manual motion setting.
        context.add_init_script("""localStorage.setItem('adarsh-motion','paused');
            localStorage.setItem('portfolio-ambient-paused-v1','true');""")
        page = test.page(context)
        requests = []
        page.on(
            "request",
            lambda req: requests.append(req.url) if urlsplit(req.url).path.endswith((".mp4", ".part")) else None,
        )
        test.visit(page)
        wait_for_ambient(page, 'hero', 'workspace')
        opening_clip = page.evaluate('window.portfolioDemos.assenttag[0].hd')
        test.check(set(requests) == {test.base + opening_clip},
                   'Only the visible hero background streams before a foreground film is selected')
        player = page.locator('.portfolio-backdrop video[data-current]')
        expect(page.locator('.portfolio-motion-toggle, .portfolio-backdrop button')).to_have_count(0)
        expect(page.locator('.portfolio-film-viewer, .portfolio-film-dialog')).to_have_count(0)
        test.check(player.evaluate('''video => {
            const host = video.getRootNode().host;
            const box = video.getBoundingClientRect();
            return host === document.body.firstElementChild && getComputedStyle(host).position === 'fixed'
                && getComputedStyle(video).objectFit === 'cover'
                && box.left <= 1 && box.top <= 1 && box.right >= innerWidth - 1 && box.bottom >= innerHeight - 1;
        }'''), 'The section video fills the viewport behind the document')
        verify_backdrop_pixels(page, test)
        desk = page.locator('#development-in-focus')
        scroll(page, desk.evaluate('e => e.getBoundingClientRect().top + scrollY + (e.offsetHeight-innerHeight)/2'))
        wait_for_ambient(page, 'development-in-focus', 'development')
        scroll(page, 0)
        wait_for_ambient(page, 'hero', 'workspace')
        test.check(True, 'Scrolling automatically selects and restores the matching footage without a toggle')
        far_still = frame_for(page,"sslc").locator(".still-options button").first
        expect(far_still).to_be_attached()
        test.check(far_still.evaluate("b=>getComputedStyle(b).backgroundImage==='none'"),
                   "Off-screen thumbnail sheets wait until a film approaches the viewport")
        verify_development_photos(page, test)

        hero = page.locator(".hero")
        bounds = hero.evaluate("e => [e.offsetTop,e.offsetHeight]")
        positions = []
        lettering = []
        role = page.locator(".hero-role")
        name = page.locator("#hero-title")
        backdrop = page.locator('.portfolio-backdrop')
        for pos in (40, 125, 40, 0):
            scroll(page, pos)
            test.check(
                hero.evaluate("e => [e.offsetTop,e.offsetHeight]") == bounds,
                "Reversing scroll preserves hero geometry",
            )
            lettering.append((role.evaluate("e=>getComputedStyle(e).transform"),
                              name.evaluate("e=>getComputedStyle(e).translate")))
            positions.append(backdrop.evaluate("e => e.style.getPropertyValue('--scene-pan')"))
        test.check(
            positions[0] == positions[2] and positions[0] != positions[1],
            "Scrolling moves and restores the video pan",
        )
        test.check(lettering[0] == lettering[2] and lettering[0][0] != lettering[1][0]
                   and lettering[0][1] != lettering[1][1], "Role and name lettering visibly track scroll and reverse")
        expect(page.locator("#motionToggle")).to_have_count(0)
        specialties = page.get_by_role("list", name="Specialties").get_by_role("listitem")
        role_names = ["Computer vision", "Privacy engineering", "Full-stack development"]
        expect(specialties).to_have_text(role_names)
        page.emulate_media(reduced_motion="reduce")
        scroll(page, 180)
        expect(specialties).to_have_text(role_names)
        test.check(specialties.evaluate_all("li=>li.every(e=>e.offsetHeight>0 && !e.closest('[aria-hidden=true]'))"),
                   "All three specialties remain readable and accessible together")
        expect(backdrop.locator('video')).to_have_count(0)
        expect(backdrop).to_have_css('background-image', re.compile(r'/assets/workflows/assenttag-studio\.webp'))
        verify_story(page,test,static=True)
        page.emulate_media(reduced_motion="no-preference")
        scroll(page, 0)
        test.capture(page, "photographic-hero")
        verify_scroll_text(page, test)
        check_placement(page, test)
        expect(page.locator(".screen-card .still-options")).to_have_count(21)
        expect(page.locator(".screen-card .still-options button")).to_have_count(63)
        verify_still_seek(frame_for(page,"premiere-teaser"),1,test)
        verify_still_seek(frame_for(page,"epigraphix-ai"),2,test)
        test.check(frame_for(page,"premiere-teaser").locator("video").evaluate("v=>v.paused"),
                   "Starting a second film from a thumbnail pauses the first film")
        frame_for(page,"epigraphix-ai").locator("video").evaluate("v=>v.pause()")
        for width in (1440,390):
            page.set_viewport_size({"width":width,"height":900})
            verify_story(page,test)
        for width in (320,390,768,1440):
            page.set_viewport_size({"width":width,"height":900})
            verify_field_index(page,test)
        page.set_viewport_size({"width":1440,"height":900})

        # The film link starts the original overview only after this gesture.
        page.locator("[data-play-film]").first.click()
        until_video(frame_for(page, "projects"), "!v.paused && v.currentTime > .05")
        for slug in LONG:
            frame = frame_for(page, slug)
            video = frame.locator("video")
            direct = f"assets/field/{slug}-{LONG_VERSION[slug]}.mp4"
            expect(frame.locator("[data-uhd]")).to_have_attribute("href", direct)
            play(frame)
            verify_stream(frame, True, f"{slug}-hd-{LONG_VERSION[slug]}.mp4", test)
            verify_audio_and_captions(frame, slug, test)
            verify_program(frame, slug, test)
            video.evaluate("async v => { v.currentTime = 4; await v.play() }")
            until_video(frame, "!v.seeking")
            quality(frame).select_option("uhd")
            verify_stream(frame, False, "blob:", test)
            until_video(frame, "!v.paused && v.currentTime >= 3.85 && v.currentTime < 9")
            video.evaluate("v => v.pause()")
            verify_master(frame, slug, test)
            quality(frame).select_option("hd")
            verify_stream(frame, True, f"{slug}-hd-{LONG_VERSION[slug]}.mp4", test)
            test.check(
                video.evaluate("v => v.paused && v.currentTime >= 3.85 && v.currentTime < 9"),
                f"{slug}: returning to HD preserves pause and position",
            )

        for slug, (_, stem) in PREMIERES.items():
            frame = frame_for(page, slug)
            video = frame.locator("video")
            prefix = "assets/premieres/" + stem
            expect(video).to_have_attribute("poster", prefix + ".webp")
            expect(frame.locator("[data-uhd]")).to_have_attribute("href", prefix + ".mp4")
            for mode, suffix in (("hd", "-hd.mp4"), ("uhd", ".mp4")):
                quality(frame).select_option(mode)
                play(frame)
                verify_stream(frame, mode == "hd", prefix + suffix, test)
                verify_audible(video, 2.0, f"{slug} {mode} stereo score", test)

        for slug, (_, stem, original, seconds) in ARCHIVE.items():
            frame = frame_for(page, slug)
            video = frame.locator("video")
            original_link = frame.locator("[data-original]")
            expect(original_link).to_have_attribute("href", original)
            expect(original_link).to_be_visible()
            uri = "assets/archive/" + stem
            expect(video.locator("source")).to_have_attribute("src", uri + "-hd.mp4")
            expect(frame.locator("[data-uhd]")).to_have_attribute("href", uri + ".mp4")
            for mode, suffix in (("hd", "-hd.mp4"), ("uhd", ".mp4")):
                quality(frame).select_option(mode)
                play(frame)
                verify_stream(frame, mode == "hd", uri + suffix, test)
                test.check(abs(video.evaluate("v => v.duration") - seconds) < .2,
                           f"{slug}: {mode} preserves the original running time")
                verify_audible(video, seconds * .35, f"{slug} {mode} soundtrack", test)
            expect(original_link).to_have_attribute("href", original)
            with page.expect_download() as original_download:
                original_link.click()
            with (ROOT / original).open("rb") as expected, Path(original_download.value.path()).open("rb") as saved:
                test.check(hashlib.file_digest(saved, "sha256").digest() == hashlib.file_digest(expected, "sha256").digest(),
                           f"{slug}: original download preserves the approved source bytes")

        for slug in CLIPS:
            frame = frame_for(page, slug)
            video = frame.locator("video")
            folder = "film-v8" if slug in DOCUMENTARY else "clips"
            expect(video.locator("source")).to_have_attribute("src", f"assets/{folder}/{slug}-hd.mp4")
            expect(video).to_have_attribute("poster", f"assets/{folder}/{slug}.webp")
            expect(frame.locator("[data-uhd]")).to_have_attribute("href", f"assets/{folder}/{slug}.mp4")
            if slug in DOCUMENTARY:
                expect(frame).to_have_attribute("data-documentary-sheet", f"assets/film-v8/{slug}-sheet.webp")
                expect(quality(frame)).to_have_value("hd")
                if slug == "mca":
                    verify_still_seek(frame, 1, test)
                quality(frame).select_option("photo")
                play(frame)
                until_video(frame, "v.videoWidth === 960 && v.videoHeight === 540 && v.readyState >= 2 && v.currentSrc.endsWith(arg)",
                            f"/assets/photo-editions/{slug}.mp4")
                verify_audible(video, 2, f"{slug} photo edition retains narration", test)
                expect(frame.locator(".film-stills")).to_be_hidden()
                quality(frame).select_option("hd")
                expect(frame.locator(".film-stills")).to_be_visible()
            play(frame)
            verify_stream(frame, True, f"{slug}-hd.mp4", test)
            verify_audio_and_captions(frame, slug, test)
            quality(frame).select_option("uhd")
            play(frame)
            verify_stream(frame, False, f"{slug}.mp4", test)
            until_video(frame, "!v.paused")
            video.evaluate("v=>v.pause()")

        a, b = frame_for(page, "assenttag"), frame_for(page, "quietnote")
        play(a)
        play(b)
        test.check(
            a.locator("video").evaluate("v=>v.paused")
            and not b.locator("video").evaluate("v=>v.paused"),
            "Starting another clip pauses the first narration",
        )
        b.locator("video").evaluate("v => v.pause()")
        verify_language_panels(page,test)
        test.visit(page,"projects/assenttag.html")
        verify_still_seek(frame_for(page,"assenttag"),2,test)
        test.visit(page,"audio-studio.html?film=assenttag&mode=narration&lang=es-MX")
        expect(page.locator("#output")).to_have_attribute("lang","es")
        expect(page.locator("#outputOrigin")).to_contain_text("regional wording unavailable")
        expect(page.locator("#voiceCap")).to_contain_text(re.compile(r"European Spanish|Spain",re.I))
        test.visit(page,"audio-studio.html?film=assenttag&mode=description&lang=ar-KW")
        expect(page.locator("#output")).to_have_attribute("lang","ar-KW")
        expect(page.locator("#targetName")).to_contain_text("Kuwaiti wording")
        expect(page.locator("#voiceCap")).to_contain_text("Jordanian Arabic")
        test.check(True,"Studio deep links preserve regional wording and identify the recorded voice")

    with browser.new_context(viewport={"width": 430, "height": 932}, color_scheme="light",
                             is_mobile=True, has_touch=True) as context:
        page = test.page(context)
        test.visit(page)
        wait_for_ambient(page, 'hero', 'workspace')
        verify_backdrop_pixels(page, test)

    with browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce") as context:
        page = test.page(context)
        ambient_requests = []
        page.on('request', lambda req: ambient_requests.append(req.url)
                if ('/assets/ambient/' in req.url or '/assets/workflows/' in req.url)
                and urlsplit(req.url).path.endswith('.mp4') else None)
        test.visit(page, "?film=journey#showreel")
        expect(page.locator('.portfolio-backdrop video')).to_have_count(0)
        test.check(not ambient_requests, 'Reduced motion displays the still without downloading a background film')
        journey = frame_for(page, "journey")
        test.check(
            journey.evaluate(
                "e=>{const b=e.getBoundingClientRect();return b.top<innerHeight && b.bottom>0}"
            ),
            "Direct journey link brings its independent frame into view",
        )
        expect(page.locator("#motionToggle")).to_have_count(0)
        test.check(
            page.evaluate("getComputedStyle(document.documentElement).scrollBehavior !== 'smooth'"),
            "System reduced motion disables smooth scrolling",
        )
        expect(page.locator('.portfolio-backdrop')).to_have_css('background-image', re.compile(r'\.webp'))
        verify_scroll_text(page, test, reduced=True)
        verify_field_index(page, test, reduced=True)
        verify_story(page,test,static=True)
        test.check(
            page.locator("video").evaluate_all("videos=>videos.every(v=>v.paused&&v.currentTime===0)"),
            "Scrolling to a film never starts narration automatically",
        )
        missing = []

        def missing_part(route):
            missing.append(route.request.url)
            route.abort("failed")

        page.route("**/*.part", missing_part)
        for slug in LONG:
            frame = frame_for(page, slug)
            direct = f"assets/field/{slug}-{LONG_VERSION[slug]}.mp4"
            quality(frame).select_option("uhd")
            expect(frame.locator("video")).to_have_attribute("src", direct)
            play(frame)
            verify_stream(frame, False, f"{slug}-{LONG_VERSION[slug]}.mp4", test)
            expect(frame.locator("[data-uhd]")).to_have_attribute("href", direct)
            quality(frame).select_option("hd")
            verify_stream(frame, True, f"{slug}-hd-{LONG_VERSION[slug]}.mp4", test)
        test.check(bool(missing), "An unavailable master part falls back to both compact UHD files")

    # Delay one real network request and change the quality before it returns.
    with browser.new_context() as context:
        context.add_init_script("""{
          const fetcher=window.fetch;let go;
          const gate=new Promise(r=>go=r);
          window.releaseParts=go;window.waitingParts=0;
          window.fetch=async(...args)=>{
            const q=args[0];
            if((q instanceof Request?q.url:String(q)).endsWith('.part')){window.waitingParts++;await gate;}
            return fetcher(...args);
          };
        }""")
        page = test.page(context)
        test.visit(page)
        frame = frame_for(page, "projects")
        quality(frame).select_option("uhd")
        page.wait_for_function("window.waitingParts > 0")
        quality(frame).select_option("hd")
        page.evaluate("window.releaseParts()")
        play(frame)
        verify_stream(frame, True, "projects-hd-v2.mp4", test)
        until_video(frame, "v.currentTime>1")
        test.check(
            frame.locator("video").evaluate("v=>v.currentSrc.endsWith('/projects-hd-v2.mp4')"),
            "A late UHD request cannot replace the selected HD source",
        )

    with browser.new_context(reduced_motion="reduce", viewport={"width":320,"height":730}) as context:
        page = test.page(context)
        page.route("**/development-v13/workspace.webp", lambda route: route.abort("failed"))
        test.visit(page, "#development-in-focus")
        fallback = page.locator('.scene-strip img[data-active="true"]')
        expect(fallback).to_have_attribute("data-desk-image", "pair-review")
        test.check(fallback.evaluate("async img=>{await img.decode();return img.naturalWidth>0}"),
                   "An unavailable opening photograph is replaced by the next decodable image")
        page.wait_for_timeout(5700)
        expect(fallback).to_have_attribute("data-desk-image", "pair-review")
        test.check(page.locator('#sceneName').inner_text() == "Code review",
                   "Reduced motion holds the recovery photograph and its caption")
