/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { menuScroll } from '../../src/lib/functions/menu-scroll.ts';

test('menu hints track the available directions and disappear when the content fits', async (t) => {
  const { window } = new JSDOM('<div><section></section></div>');
  const menu = window.document.querySelector('div')!;
  const observed = new Set<Element>();
  let resize: () => void;
  class Observer {
    constructor(callback: () => void) {
      resize = callback;
    }
    observe(node: Element) {
      observed.add(node);
    }
    unobserve(node: Element) {
      observed.delete(node);
    }
    disconnect() {
      observed.clear();
    }
  }
  for (const [key, value] of Object.entries({
    ResizeObserver: Observer,
    MutationObserver: window.MutationObserver,
    Element: window.Element
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  t.after(() => window.close());
  let content = 200;
  Object.defineProperties(menu, {
    clientHeight: { value: 200 },
    scrollHeight: { get: () => content }
  });
  const hints = () =>
    ['scrollable', 'more-above', 'more-below'].filter((key) => menu.hasAttribute('data-' + key));
  const scroll = (top: number) => {
    menu.scrollTop = top;
    menu.dispatchEvent(new window.Event('scroll'));
  };
  const action = menuScroll(menu)!;
  assert.deepEqual(hints(), []);
  content = 500;
  resize!();
  assert.deepEqual(hints(), ['scrollable', 'more-below']);
  scroll(100);
  assert.deepEqual(hints(), ['scrollable', 'more-above', 'more-below']);
  assert.equal(menu.getAttribute('style'), null, 'scroll hints leave the thumb to the browser');
  scroll(300);
  assert.deepEqual(hints(), ['scrollable', 'more-above']);
  content = 200;
  menu.replaceChildren(window.document.createElement('form'));
  await Promise.resolve();
  assert.deepEqual(hints(), []);
  assert.deepEqual([...observed], [menu, menu.firstElementChild]);
  action.destroy();
  assert.equal(observed.size, 0);
});
