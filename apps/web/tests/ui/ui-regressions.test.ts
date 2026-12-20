/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { getControlSound } from '../../src/lib/functions/control-sound.ts';
import postcss from 'postcss';
import * as sass from 'sass';
import tailwind from 'tailwindcss';
import { createServer, type ViteDevServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
let server: ViteDevServer;
let render: (props: Record<string, unknown>) => { html: string };
let renderLibraryHeader: typeof render;
let renderLoading: typeof render;
let renderReaderLoading: typeof render;
let renderFooter: typeof render;
let renderReaderHeader: typeof render;
const readerPanelRenderers: { label: string; render: typeof render }[] = [];
let getChapterMarkers: typeof import('../../src/lib/components/book-reader/reader-footer.ts').getReaderChapterMarkers;

const book = {
  id: 1,
  title: 'A book to read',
  imagePath: '',
  characters: 100,
  lastBookModified: 0,
  lastBookOpen: 0,
  progress: 0.5,
  lastBookmarkModified: 0,
  annotationCount: 2,
  isPlaceholder: false
};

before(async () => {
  server = await createServer({
    root,
    server: { middlewareMode: true, watch: null, hmr: false },
    appType: 'custom',
    logLevel: 'error'
  });
  const module = await server.ssrLoadModule('/src/lib/components/book-card/book-card-list.svelte');
  render = (props) => module.default.render(props);
  const libraryHeader = await server.ssrLoadModule(
    '/src/lib/components/book-card/book-manager-header.svelte'
  );
  renderLibraryHeader = (props) => libraryHeader.default.render(props);
  const loading = await server.ssrLoadModule('/src/lib/components/loading-dialog.svelte');
  renderLoading = (props) => loading.default.render(props);
  const readerLoading = await server.ssrLoadModule(
    '/src/lib/components/book-reader/reader-loading-screen.svelte'
  );
  renderReaderLoading = (props) => readerLoading.default.render(props);
  const footer = await server.ssrLoadModule('/src/lib/components/book-reader/reader-footer.svelte');
  renderFooter = (props) => footer.default.render(props);
  const readerHeader = await server.ssrLoadModule(
    '/src/lib/components/book-reader/book-reader-header.svelte'
  );
  renderReaderHeader = (props) => readerHeader.default.render(props);
  for (const [label, path] of [
    ['Close contents', 'book-toc/book-toc.svelte'],
    ['Close search', 'book-search/book-search-panel.svelte'],
    ['Close annotations', 'book-annotations/book-annotations-panel.svelte']
  ]) {
    const panel = await server.ssrLoadModule(`/src/lib/components/book-reader/${path}`);
    readerPanelRenderers.push({ label, render: (props) => panel.default.render(props) });
  }
  ({ getReaderChapterMarkers: getChapterMarkers } = await server.ssrLoadModule(
    '/src/lib/components/book-reader/reader-footer.ts'
  ));
});

after(async () => {
  await server?.close();
});

test('cards retain a 2:3 size without depending on button padding for height', async () => {
  const stylesheet = `${root}/src/app.scss`;
  const compiled = sass.compile(stylesheet);
  const result = await postcss([tailwind(require(`${root}/tailwind.config.cjs`))]).process(
    compiled.css,
    { from: stylesheet }
  );
  const cardStyle: Record<string, string> = {};
  const mediaStyle: Record<string, string> = {};
  result.root.walkRules((rule) => {
    const target =
      rule.selector === '.book-card-button'
        ? cardStyle
        : rule.selector === '.book-card-media'
          ? mediaStyle
          : undefined;
    if (target)
      rule.walkDecls((declaration) => {
        target[declaration.prop] = declaration.value;
      });
  });

  // The former padding-based aspect ratio collapsed after a button padding reset.
  // Native aspect-ratio supplies the height independently of padding.
  assert.equal(cardStyle['aspect-ratio'], '2/3');
  assert.equal(cardStyle.display, 'block');
  assert.equal(mediaStyle.position, 'absolute');
  assert.equal(mediaStyle.inset, '0');
  const { html } = render({ bookCards: [book], selectedBookIds: new Set() });
  assert.doesNotMatch(html, /aspect-[wh]-/);
  assert.match(html, /class="book-card-button [^"]*w-full/);
});

test('book cards offer separate reading and metadata buttons without a delete action', () => {
  const { html } = render({ bookCards: [book], selectedBookIds: new Set() });
  const buttons = html.match(/<button\b[^>]*>/g) || [];
  assert.equal(buttons.length, 2);
  assert.match(buttons[0], /type="button"/);
  assert.match(buttons[0], /aria-label="A book to read"/);
  assert.doesNotMatch(buttons[0], /aria-pressed/);
  assert.match(buttons[0], /data-sound="none"/, 'opening waits for the book navigation cue');
  assert.match(buttons[1], /type="button"/);
  assert.match(buttons[1], /aria-label="Details for A book to read"/);
  assert.doesNotMatch(html, /Delete book|Delete A book to read/);
  assert.ok(html.indexOf('</button>') < html.indexOf(buttons[1]));
});

test('library tabs stay on the originating view until selection mode ends', () => {
  for (const showAll of [false, true]) {
    for (const selectMode of [false, true]) {
      const { html } = renderLibraryHeader({
        hasBooks: true,
        bookCount: 2,
        selectMode,
        showAll,
        selectedCount: 0
      });
      const document = new JSDOM(html).window.document;
      const tabs = [...document.querySelectorAll<HTMLButtonElement>('.library-view-switch button')];
      assert.equal(tabs.length, 2);
      assert.deepEqual(
        tabs.map((tab) => tab.disabled),
        [selectMode, selectMode]
      );
      assert.deepEqual(
        tabs.map((tab) => tab.getAttribute('aria-pressed')),
        [String(!showAll), String(showAll)]
      );
      assert.ok(tabs[Number(showAll)].classList.contains('settings-tab-button--active'));
    }
  }
});

test('selection mode exposes both selected and unselected toggle states', () => {
  for (const selected of [false, true]) {
    const { html } = render({
      bookCards: [book],
      selectedBookIds: new Set(selected ? [book.id] : []),
      selectMode: true
    });
    assert.match(html, new RegExp(`aria-pressed="${selected}"`));
    assert.doesNotMatch(html, /data-sound="none"/, 'selecting still gets its toggle cue');
    // The visual selection overlay must not add a second keyboard stop.
    assert.doesNotMatch(html, /role="button"|tabindex="0"/);
    assert.equal(html.includes('book-card-shell--selected'), selected);
    assert.doesNotMatch(html, /Details for|Book details|Delete book/);
    assert.equal((html.match(/<button\b/g) || []).length, 1);
  }
});

test('loading dialogs show the action as visible, announced text without pretending to know progress', () => {
  const { html } = renderLoading({ label: 'Opening book' });
  assert.match(html, /<p[^>]*>Opening book<\/p>/);
  assert.equal((html.match(/role="status"/g) || []).length, 1);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /app-loading-dialog--framed/);
  assert.doesNotMatch(html, /aria-valuenow|role="progressbar"|fa-spin/);
});

test('reader preparation uses the same indicator with the selected reader colors and no dialog frame', () => {
  const { html } = renderReaderLoading({ fontColor: '#eeeeee', backgroundColor: '#002a27' });
  assert.match(html, /Restoring your reading position/);
  assert.match(html, /--reader-page-text: #eeeeee/);
  assert.match(html, /--reader-page-bg: #002a27/);
  assert.equal((html.match(/role="status"/g) || []).length, 1);
  assert.doesNotMatch(html, /app-loading-dialog--framed|fa-spin/);
});

test('footer defaults to percentage and offers a toggle only when the counter is enabled', () => {
  const { html } = renderFooter({
    chapterLabel: 'Chapter -∞ 수와 공간에 대한 강의',
    exploredCharCount: 6778,
    bookCharCount: 94282,
    showCharacterCounter: true
  });
  assert.match(html, /Current chapter:/);
  assert.match(html, /Chapter -∞ 수와 공간에 대한 강의/);
  assert.match(html, /role="progressbar" aria-label="Book progress"/);
  assert.match(html, /aria-valuetext="7\.19% of book, 6,778 of 94,282 characters"/);
  assert.equal((html.match(/<button\b/g) || []).length, 2);
  assert.doesNotMatch(html, /Copy reading progress|Open contents|reader-footer-contents-icon/);
  assert.match(html, /class="reader-chrome-toggle reader-footer-toggle"/);
  assert.match(html, /aria-label="Hide reading progress"/);
  const footer = new JSDOM(html).window.document;
  const progress = footer.querySelector('.reader-footer-end .reader-footer-progress')!;
  assert.equal(progress.tagName, 'BUTTON');
  assert.equal(progress.getAttribute('aria-label'), '7.19% of book. Show character count');
  assert.equal(progress.textContent?.trim(), '7.19%');
  assert.ok(footer.querySelector('.reader-footer-start'));
  footer.defaultView?.close();
  assert.doesNotMatch(html, /class="reader-footer-count"/);
  assert.doesNotMatch(html, /reader-footer-book-label|>Book<| chars<|·/);
  const ratio = renderFooter({
    exploredCharCount: 6778,
    bookCharCount: 94282,
    showRatio: true
  }).html;
  assert.match(ratio, /aria-label="6,778 of 94,282 characters. Show percentage"/);
  assert.match(ratio, /6,778 \/ 94,282/);
  assert.doesNotMatch(ratio, /class="reader-footer-book-percent"/);
  const withoutCounter = renderFooter({
    showRatio: true,
    exploredCharCount: 6778,
    bookCharCount: 94282,
    showCharacterCounter: false
  }).html;
  assert.match(withoutCounter, /7\.19%/);
  assert.match(withoutCounter, /aria-valuetext="7\.19% of book"/);
  assert.equal((withoutCounter.match(/<button\b/g) || []).length, 1);
  assert.doesNotMatch(withoutCounter, /Show character count|class="reader-footer-count"/);
  const collapsed = renderFooter({ expanded: false, bookCharCount: 94282 }).html;
  assert.equal((collapsed.match(/<button\b/g) || []).length, 1);
  assert.match(collapsed, /class="reader-chrome-toggle reader-footer-reveal"/);
  assert.match(collapsed, /aria-label="Show reading progress"/);
  assert.match(collapsed, /aria-expanded="false"/);
  assert.doesNotMatch(collapsed, /<footer\b|role="progressbar"|reader-footer-controls/);
});

test('the tracker separates playback from session details in every state', async () => {
  const controls = await server.ssrLoadModule(
    '/src/lib/components/book-reader/book-reading-tracker/tracker-controls.svelte'
  );
  for (const [paused, seconds, label, text] of [
    [true, 0, 'Start tracking', 'Track'],
    [false, 63, 'Pause tracking', '01:03'],
    [false, 3599, 'Pause tracking', '59:59'],
    [false, 3600, 'Pause tracking', '01:00:00'],
    [true, 3601, 'Resume tracking', '01:00:01'],
    [false, 90061, 'Pause tracking', '25:01:01']
  ] as const) {
    const { html } = controls.default.render({ paused, seconds, frozen: false });
    const dom = new JSDOM(html);
    const buttons = dom.window.document.querySelectorAll('button');
    assert.equal(buttons.length, 2);
    assert.equal(buttons[0].getAttribute('aria-label'), label);
    assert.equal(buttons[0].textContent?.trim(), text);
    assert.equal(buttons[1].getAttribute('aria-label'), 'Open reading tracker');
    assert.equal(buttons[1].getAttribute('aria-haspopup'), 'dialog');
    dom.window.close();
  }
});

test('dictionary pauses require detection and auto pause, and last until all popups close', async () => {
  const { dictionaryVisibility, TrackerAutoPause } = await server.ssrLoadModule(
    '/src/lib/components/book-reader/book-reading-tracker/book-reading-tracker.ts'
  );
  const dom = new JSDOM('<body><iframe class="yomitan-popup" hidden></iframe></body>');
  const { document, DOMRect } = dom.window;
  const popup = document.querySelector('iframe')!;
  const jpdb = document.createElement('div');
  jpdb.id = 'jpdb-popup';
  for (const element of [popup, jpdb]) {
    element.getBoundingClientRect = () => new DOMRect(10, 20, 200, 100);
  }
  const states: boolean[] = [];
  const subscriptions = [
    [TrackerAutoPause.OFF, true],
    [TrackerAutoPause.MODERATE, false],
    [TrackerAutoPause.STRICT, false],
    [TrackerAutoPause.MODERATE, true],
    [TrackerAutoPause.STRICT, true]
  ].map(([mode, enabled], index) =>
    dictionaryVisibility(document, mode, enabled).subscribe((visible: boolean) => {
      states[index] = visible;
    })
  );
  const check = async (visible: boolean) => {
    await Promise.resolve();
    assert.deepEqual(states, [false, false, false, visible, visible]);
  };
  try {
    await check(false);
    popup.hidden = false;
    await check(true);
    popup.style.visibility = 'hidden';
    await check(false);
    const container = document.createElement('div');
    container.append(jpdb);
    document.body.append(container);
    await check(true);
    jpdb.style.opacity = '0';
    await check(false);
    jpdb.style.opacity = '1';
    popup.style.visibility = 'visible';
    await check(true);
    popup.remove();
    await check(true);
    container.remove();
    await check(false);
    subscriptions.forEach((stop) => stop());
    document.body.append(popup);
    await check(false);
  } finally {
    dom.window.close();
  }
});

test('tracker distinguishes tab visibility, focus, popup and skip limits', async () => {
  const { TrackerAutoPause, shouldPauseTracker, reachedSkipThreshold } = await server.ssrLoadModule(
    '/src/lib/components/book-reader/book-reading-tracker/book-reading-tracker.ts'
  );
  const { OFF, MODERATE, STRICT } = TrackerAutoPause;
  assert.equal(shouldPauseTracker(OFF, true, false, true), false);
  assert.equal(shouldPauseTracker(MODERATE, false, false, false), false);
  assert.equal(shouldPauseTracker(STRICT, false, false, false), true);
  for (const mode of [MODERATE, STRICT]) {
    assert.equal(shouldPauseTracker(mode, true, true, false), true);
    assert.equal(shouldPauseTracker(mode, false, true, true), true);
    assert.equal(shouldPauseTracker(mode, false, true, false), false);
  }
  assert.equal(reachedSkipThreshold(-50, 100, 50), true);
  assert.equal(reachedSkipThreshold(-49, 100, 50), false);
  assert.equal(reachedSkipThreshold(100, 100, 50), true);
  assert.equal(reachedSkipThreshold(99, 100, 50), false);
  assert.equal(reachedSkipThreshold(-5000, 100, 0), false);
  assert.equal(reachedSkipThreshold(5000, 0, 100), false);
});

test('tracker distinguishes temporary pauses and avoids instant finish estimates', async () => {
  const menu = await server.ssrLoadModule(
    '/src/lib/components/book-reader/book-reading-tracker/book-reading-tracker-menu.svelte'
  );
  const stats = { readingTime: 1, charactersRead: 1200, lastReadingSpeed: 4320000 };
  const props = {
    wasTrackerPaused: false,
    sessionStatistics: stats,
    todaysStatistics: stats,
    allTimeStatistics: stats,
    timeToFinishBook: '00:00:14',
    trackingHistory: [],
    sectionData: [],
    frozenPosition: -1,
    lastExploredCharCount: 1200,
    previousLastExploredCharCount: 0
  };
  const early = menu.default.render(props).html;
  assert.match(early, /Keep paused/);
  assert.doesNotMatch(early, /00:00:14/);
  const later = menu.default.render({
    ...props,
    wasTrackerPaused: true,
    sessionStatistics: { ...stats, readingTime: 60, lastReadingSpeed: 72000 },
    timeToFinishBook: '00:14:00'
  }).html;
  assert.doesNotMatch(later, /Keep paused/);
  assert.match(later, /Resume tracking/);
  assert.match(later, /00:14:00/);
});

test('the header uses an icon-only collapse control with the same caret styling as the footer', () => {
  const { html } = renderReaderHeader({
    bookTitle: 'A book to read',
    hasChapterData: true,
    hasText: true,
    showFullscreenButton: true,
    hasBookmarkData: false,
    isBookmarkScreen: false,
    hasCustomReadingPoint: false,
    autoScrollMultiplier: 1
  });
  assert.match(html, /id="reader-header-toggle"[^>]*class="reader-chrome-toggle"/);
  assert.match(
    html,
    /aria-label="Hide reader controls" aria-expanded="true" aria-controls="reader-controls"/
  );
  assert.doesNotMatch(html, />Hide<\/span>/);
  const dom = new JSDOM(html);
  try {
    for (const label of [
      'Back to library',
      'Reader settings',
      'Open table of contents',
      'Search book',
      'Annotations'
    ]) {
      const control = dom.window.document.querySelector(`[aria-label="${label}"]`)!;
      assert.equal(getControlSound(control.querySelector('svg')!), undefined);
    }
    for (const label of ['Toggle fullscreen', 'Hide reader controls']) {
      const control = dom.window.document.querySelector(`[aria-label="${label}"]`)!;
      assert.equal(getControlSound(control.querySelector('svg')!), 'click');
    }
  } finally {
    dom.window.close();
  }
});

test('all reader panel close buttons leave sound to the shared panel state', () => {
  for (const { label, render: renderPanel } of readerPanelRenderers) {
    const { html } = renderPanel({ verticalMode: false, wasTrackerPaused: true });
    const dom = new JSDOM(html);
    try {
      const control = dom.window.document.querySelector(`[aria-label="${label}"]`)!;
      assert.ok(control, label);
      assert.equal(getControlSound(control.querySelector('svg')!), undefined, label);
    } finally {
      dom.window.close();
    }
  }
});

test('chapter landmarks retain real positions and thin out as the track narrows', () => {
  const sections = Array.from({ length: 100 }, (_, index) => ({
    reference: `chapter-${index}`,
    label: `Chapter ${index + 1}`,
    startCharacter: index * 100,
    charactersWeight: 100,
    progress: 0
  }));
  const narrow = getChapterMarkers(sections, 10000, 160);
  const wide = getChapterMarkers(sections, 10000, 800);
  assert.ok(narrow.length > 0 && narrow.length < wide.length);
  for (let i = 0; i < narrow.length; i += 1) {
    assert.ok(narrow[i].position > 0 && narrow[i].position < 100);
    assert.equal(narrow[i].position, Number(narrow[i].key.replace('chapter-', '')));
    if (i) assert.ok(((narrow[i].position - narrow[i - 1].position) / 100) * 160 >= 8 - 0.001);
  }
  assert.deepEqual(getChapterMarkers(sections, 0, 160), []);
  assert.deepEqual(getChapterMarkers(sections, 10000, 0), []);
});
