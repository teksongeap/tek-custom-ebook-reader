/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

export const dictionaryPopupSelector =
  '.yomichan-popup, .yomichan-float, .yomitan-popup, .yomitan-float, [data-yomichan-popup], [data-yomitan-popup], #jpdb-popup';

function isVisible(popup: Element) {
  const view = popup.ownerDocument.defaultView!;
  const rect = popup.getBoundingClientRect();
  if (
    rect.width <= 0 ||
    rect.height <= 0 ||
    rect.bottom <= 0 ||
    rect.right <= 0 ||
    rect.top >= view.innerHeight ||
    rect.left >= view.innerWidth
  ) {
    return false;
  }

  for (let el: Element | null = popup; el; el = el.parentElement) {
    const style = view.getComputedStyle(el);
    if (
      el.hasAttribute('hidden') ||
      el.getAttribute('aria-hidden') === 'true' ||
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.opacity === '0'
    ) {
      return false;
    }
  }
  return true;
}

export function observeDictionaryPopups(doc: Document, setVisible: (visible: boolean) => void) {
  const popups = new Set(doc.querySelectorAll(dictionaryPopupSelector));
  const update = () => setVisible([...popups].some(isVisible));

  // Avoid querying the whole book on each page turn or tracker tick.
  const observer = new doc.defaultView!.MutationObserver((records) => {
    let changed = false;
    for (const record of records) {
      if (record.type === 'attributes') {
        const element = record.target as Element;
        if (element.matches(dictionaryPopupSelector)) {
          popups.add(element);
          changed = true;
        } else if (popups.delete(element) || [...popups].some((popup) => element.contains(popup))) {
          changed = true;
        }
        continue;
      }
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        const element = node as Element;
        if (element.matches(dictionaryPopupSelector)) {
          popups.add(element);
          changed = true;
        }
        for (const popup of element.querySelectorAll(dictionaryPopupSelector)) {
          popups.add(popup);
          changed = true;
        }
      }
      if (record.removedNodes.length) {
        for (const popup of popups) {
          if (!popup.isConnected) {
            popups.delete(popup);
            changed = true;
          }
        }
      }
    }
    if (changed) update();
  });
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true,
    attributeFilter: [
      'class',
      'id',
      'style',
      'hidden',
      'aria-hidden',
      'data-yomitan-popup',
      'data-yomichan-popup'
    ]
  });
  const onTransition = (event: Event) => {
    if (popups.has(event.target as Element)) update();
  };
  doc.addEventListener('transitionend', onTransition, true);
  update();
  return () => {
    observer.disconnect();
    doc.removeEventListener('transitionend', onTransition, true);
  };
}
