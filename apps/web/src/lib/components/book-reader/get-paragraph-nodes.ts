/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import { isNodeGaiji } from '$lib/functions/is-node-gaiji';

export function getParagraphNodes(root: Node) {
  const nodes: Node[] = [];

  function visit(node: Node) {
    if (
      node.nodeName === 'RT' ||
      (node instanceof HTMLElement &&
        (node.attributes.getNamedItem('aria-hidden') ||
          node.attributes.getNamedItem('hidden') ||
          node.attributes.getNamedItem('data-ttu-reader-ui')))
    )
      return;

    if (node !== root && isNodeGaiji(node)) {
      nodes.push(node);
      return;
    }
    const children = node.childNodes;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (child.nodeType === Node.TEXT_NODE) {
        if (/\S/.test(child.textContent || '')) nodes.push(child);
      } else {
        visit(child);
      }
    }
  }

  visit(root);
  return nodes;
}
