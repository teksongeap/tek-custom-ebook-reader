/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import { findFootnoteMarker } from './epub-reference.ts';

const activeReferenceTargetClass = 'book-content__reference-target-active';
const footnoteArrivalClass = 'book-content__footnote-arrival';
const footnoteMarkerClass = 'book-content__footnote-marker';
const activeReferenceRootClass = 'book-content--reference-target-active';
export const referenceTargetHoverFocusEvent = 'ttu-reference-target-hover-focus';
export const referenceTargetHighlightDuration = 2400;
export type ReferenceTargetHoverFocusEventDetail = {
  targetElement: Element;
  duration: number;
};
const referenceTargetBlockSelector = [
  'blockquote',
  'dd',
  'dt',
  'figcaption',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'p',
  'pre',
  'td',
  'th',
  '.para',
  '.reader-paragraph'
].join(',');
const clearArrivals = new WeakMap<HTMLElement, () => void>();

export function highlightReaderTargetElement(
  element: Element | undefined | null,
  highlight: true | 'footnote' = true,
  duration = referenceTargetHighlightDuration
) {
  if (!(element instanceof HTMLElement)) return;
  const block = getReferenceHighlightElement(element);
  const marker = highlight === 'footnote' ? findFootnoteMarker(element) : undefined;
  const target = marker ?? block ?? (highlight === 'footnote' ? element : undefined);
  if (!target) return;

  const content = target.closest<HTMLElement>('.book-content');
  const root = content ?? target;
  // A quick return should clear the previous marker immediately.
  clearArrivals.get(root)?.();
  const arrivalClass = highlight === 'footnote' ? footnoteArrivalClass : activeReferenceTargetClass;
  content?.classList.add(activeReferenceRootClass);
  // Restart the CSS animation when the same target is selected repeatedly.
  void target.offsetWidth;
  target.classList.add(arrivalClass);
  marker?.classList.add(footnoteMarkerClass);
  requestReaderTargetHoverFocus(block ?? target, duration);

  const clear = () => {
    clearTimeout(timer);
    target.classList.remove(arrivalClass);
    marker?.classList.remove(footnoteMarkerClass);
    content?.classList.remove(activeReferenceRootClass);
    clearArrivals.delete(root);
  };
  const timer = setTimeout(clear, duration);
  clearArrivals.set(root, clear);
}

export function highlightReaderTargetElementAfterPaint(
  element: Element | undefined | null,
  highlight: true | 'footnote' = true,
  duration = referenceTargetHighlightDuration
) {
  if (typeof requestAnimationFrame !== 'function') {
    highlightReaderTargetElement(element, highlight, duration);
    return;
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!element?.isConnected) {
        return;
      }

      highlightReaderTargetElement(element, highlight, duration);
    });
  });
}

export function requestReaderTargetHoverFocus(
  element: Element | undefined | null,
  duration = referenceTargetHighlightDuration
) {
  if (!(element instanceof Element)) {
    return;
  }

  element.dispatchEvent(
    new CustomEvent<ReferenceTargetHoverFocusEventDetail>(referenceTargetHoverFocusEvent, {
      bubbles: true,
      detail: {
        targetElement: element,
        duration
      }
    })
  );
}

function getReferenceHighlightElement(element: Element | undefined | null) {
  if (!(element instanceof HTMLElement)) {
    return undefined;
  }

  if (element.matches(referenceTargetBlockSelector)) {
    return element;
  }

  const contentElement = element.closest<HTMLElement>('.book-content');
  const closestBlock = element.closest<HTMLElement>(referenceTargetBlockSelector);

  if (contentElement && closestBlock && contentElement.contains(closestBlock)) {
    return closestBlock;
  }

  return Array.from(element.querySelectorAll<HTMLElement>(referenceTargetBlockSelector)).find(
    (block) => !!block.textContent?.replace(/\s/g, '')
  );
}
