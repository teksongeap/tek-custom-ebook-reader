/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { JSDOM } from 'jsdom';
import { findReaderTargetElement } from '../../src/lib/functions/reader-reference-layer/epub-reference.ts';
import {
  highlightReaderTargetElementAfterPaint,
  referenceTargetHoverFocusEvent
} from '../../src/lib/functions/reader-reference-layer/highlight.ts';

function reader(t: TestContext, html: string) {
  const { window } = new JSDOM(`<div class="book-content">${html}</div>`);
  t.after(() => window.close());
  for (const key of ['Element', 'HTMLElement', 'Document', 'CustomEvent'] as const) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return window.document.querySelector<HTMLElement>('.book-content')!;
}

test('jumping to a footnote and back tints only the current marker and keeps paragraph focus', (t) => {
  const root = reader(
    t,
    `
    <p id="body">Text <a href="#other">[1]</a> and <sup id="ref"><a href="#note">2</a></sup>.</p>
    <aside id="note"><p id="note-text"><a href="#ref" data-ttu-link-kind="backlink">2</a> Note with a <a href="#source">source</a>.</p></aside>`
  );
  let focused: EventTarget | null = null;
  root.addEventListener(referenceTargetHoverFocusEvent, (event) => {
    focused = event.target;
  });
  for (const [fragment, block] of [
    ['note', 'note-text'],
    ['ref', 'body']
  ]) {
    const target = findReaderTargetElement(root, { fragment });
    highlightReaderTargetElementAfterPaint(target, 'footnote');
    assert.equal(focused, root.querySelector('#' + block));
    const arrivals = root.querySelectorAll('.book-content__footnote-arrival');
    assert.equal(arrivals.length, 1);
    assert.equal(arrivals[0].textContent, '2');
    assert.ok(target?.contains(arrivals[0]));
    assert.ok(arrivals[0].classList.contains('book-content__footnote-marker'));
    assert.equal(root.querySelector('.book-content__reference-target-active'), null);
  }
  t.mock.timers.tick(2400);
  assert.equal(
    root.querySelector('.book-content__footnote-arrival, .book-content__footnote-marker'),
    null
  );
  assert.equal(root.className, 'book-content');
});

test('an empty EPUB anchor resolves to the following inline marker', (t) => {
  const root = reader(t, '<p>Text <a name="ref"></a><span>[3]</span> and more.</p>');
  highlightReaderTargetElementAfterPaint(
    findReaderTargetElement(root, { fragment: 'ref' }),
    'footnote'
  );
  assert.equal(root.querySelector('.book-content__footnote-marker')?.textContent, '[3]');
});

test('a note without a distinct marker gets only the underline and unrelated jumps keep their treatment', (t) => {
  const root = reader(t, '<p id="note">Text with a <a href="https://example.org">source</a>.</p>');
  const note = root.querySelector('p')!;
  highlightReaderTargetElementAfterPaint(note, 'footnote');
  assert.ok(note.classList.contains('book-content__footnote-arrival'));
  assert.equal(
    root.querySelector('.book-content__footnote-marker, .book-content__reference-target-active'),
    null
  );
  highlightReaderTargetElementAfterPaint(note);
  assert.ok(note.classList.contains('book-content__reference-target-active'));
  assert.ok(!note.classList.contains('book-content__footnote-arrival'));
});
