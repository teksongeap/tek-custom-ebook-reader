/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

export const annotationCommentCollapsedLineCount = 2;

export type AnnotationCommentScrollMetrics = Pick<
  HTMLElement,
  'clientHeight' | 'scrollHeight' | 'scrollTop'
>;

/** Compare the two actual Markdown layouts at the same width, without moving visible text. */
export function hasAnnotationCommentOverflow(element: HTMLElement) {
  const host = element.parentElement;
  const view = element.ownerDocument.defaultView;
  if (!host || !view || !element.offsetWidth) return false;

  const other = element.cloneNode(true) as HTMLElement;
  other.removeAttribute('id');
  other.setAttribute('aria-hidden', 'true');
  const measuringClamped = other.classList.toggle('annotation-comment--clamped');
  other.style.position = 'absolute';
  other.style.visibility = 'hidden';
  other.style.pointerEvents = 'none';
  other.style.left = '-10000px';
  other.style.top = '0';
  other.style.width = view.getComputedStyle(element).width;

  host.appendChild(other);
  try {
    const collapsed = measuringClamped ? other : element;
    const full = measuringClamped ? element : other;
    return full.offsetHeight > collapsed.offsetHeight + 1;
  } finally {
    other.remove();
  }
}

export function getAnnotationCommentScrollEdges(
  { clientHeight, scrollHeight, scrollTop }: AnnotationCommentScrollMetrics,
  threshold = 1
) {
  const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
  const safeThreshold = Math.max(0, threshold);

  return {
    hasContentAbove: maxScrollTop > safeThreshold && scrollTop > safeThreshold,
    hasContentBelow: maxScrollTop > safeThreshold && scrollTop < maxScrollTop - safeThreshold
  };
}
