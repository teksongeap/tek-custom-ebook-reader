/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

/** Only intercept scrolling while there is more content than fits in the menu. */
export function menuScroll(node: HTMLElement, enabled = true) {
  if (!enabled) return;

  let range = 0;

  function indicate() {
    const top = Math.max(0, Math.min(range, node.scrollTop));
    node.toggleAttribute('data-more-above', top > 0.5);
    node.toggleAttribute('data-more-below', range - top > 0.5);
  }

  function measure() {
    const height = node.clientHeight;
    range = height ? Math.max(0, node.scrollHeight - height) : 0;
    node.toggleAttribute('data-scrollable', range > 0);
    indicate();
  }

  node.setAttribute('data-menu-scroll', '');
  const observer = new ResizeObserver(measure);
  observer.observe(node);
  for (const child of node.children) observer.observe(child);
  // Some dialogs replace their contents without resizing the outer frame.
  const children = new MutationObserver((changes) => {
    for (const { addedNodes, removedNodes } of changes) {
      for (const child of removedNodes) if (child instanceof Element) observer.unobserve(child);
      for (const child of addedNodes) if (child instanceof Element) observer.observe(child);
    }
    measure();
  });
  children.observe(node, { childList: true });
  node.addEventListener('scroll', indicate, { passive: true });
  measure();

  return {
    measure,
    destroy() {
      children.disconnect();
      observer.disconnect();
      node.removeEventListener('scroll', indicate);
    }
  };
}
