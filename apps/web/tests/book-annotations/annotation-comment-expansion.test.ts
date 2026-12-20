/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { JSDOM } from 'jsdom';

import {
  getAnnotationCommentScrollEdges,
  hasAnnotationCommentOverflow
} from '../../src/lib/components/book-reader/book-annotations/annotation-comment-expansion.ts';

function commentLayout(t: TestContext, collapsedHeight: number, fullHeight: number) {
  const { window } = new JSDOM(
    '<main><div id="comment" class="annotation-comment--clamped"></div></main>'
  );
  t.after(() => window.close());
  const element = window.document.getElementById('comment')!;
  element.style.width = '328.5px';

  // JSDOM has no layout engine. Supply the heights of both rendered Markdown states.
  Object.defineProperty(element, 'offsetWidth', { value: 329 });
  Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', {
    get(this: HTMLElement) {
      assert.ok(this.isConnected);
      assert.equal(this.style.width, '328.5px');
      return this.classList.contains('annotation-comment--clamped') ? collapsedHeight : fullHeight;
    }
  });
  return element;
}

test('two visible lines of Markdown need no disclosure even with taller line spacing', (t) => {
  const element = commentLayout(t, 82, 82);
  element.style.lineHeight = '38px';
  element.innerHTML = '<p>hegemony in western europe</p>';
  assert.equal(hasAnnotationCommentOverflow(element), false);
  assert.equal(element.parentElement!.childElementCount, 1);
  assert.equal(element.id, 'comment');
});

test('paragraph spacing and rounding alone do not offer more text', (t) => {
  const element = commentLayout(t, 99, 100);
  element.innerHTML = '<p>First</p><p>Second</p>';
  assert.equal(hasAnnotationCommentOverflow(element), false);
});

test('a hidden third line offers both expansion and collapse at the same width', (t) => {
  const element = commentLayout(t, 82, 123);
  element.innerHTML = '<p>First<br>Second<br>Third</p>';
  assert.equal(hasAnnotationCommentOverflow(element), true);
  element.classList.remove('annotation-comment--clamped');
  assert.equal(hasAnnotationCommentOverflow(element), true);
  assert.equal(element.classList.contains('annotation-comment--clamped'), false);
  assert.equal(element.parentElement!.childElementCount, 1);
});

test('reports only the scroll edges that have more comment content', () => {
  assert.deepEqual(
    getAnnotationCommentScrollEdges({ clientHeight: 100, scrollHeight: 300, scrollTop: 0 }),
    { hasContentAbove: false, hasContentBelow: true }
  );
  assert.deepEqual(
    getAnnotationCommentScrollEdges({ clientHeight: 100, scrollHeight: 300, scrollTop: 80 }),
    { hasContentAbove: true, hasContentBelow: true }
  );
  assert.deepEqual(
    getAnnotationCommentScrollEdges({ clientHeight: 100, scrollHeight: 300, scrollTop: 200 }),
    { hasContentAbove: true, hasContentBelow: false }
  );
  assert.deepEqual(
    getAnnotationCommentScrollEdges({ clientHeight: 100, scrollHeight: 100, scrollTop: 0 }),
    { hasContentAbove: false, hasContentBelow: false }
  );
});
