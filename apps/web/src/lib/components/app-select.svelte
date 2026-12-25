<script lang="ts">
  import { soundDesign } from '$lib/data/sound-design';
  import { menuScroll } from '$lib/functions/menu-scroll';
  import { faCheck, faChevronDown } from '@fortawesome/free-solid-svg-icons';
  import { createEventDispatcher } from 'svelte';
  import Fa from 'svelte-fa';

  type T = $$Generic<string | number>;
  type Option = {
    value: T;
    label: string;
    group?: string;
    action?: () => void;
    defer?: boolean;
  };

  export let id: string;
  export let label: string;
  export let value: T;
  export let options: readonly Option[];
  export let describedBy: string | undefined = undefined;
  export let disabled = false;
  export let size: 'normal' | 'compact' | 'inline' | 'embedded' = 'normal';

  const dispatch = createEventDispatcher<{ change: T }>();
  let trigger: HTMLButtonElement;
  let list: HTMLElement | undefined;
  let open = false;
  let active = 0;
  let typed = '';
  let lastKey = 0;
  let revealed: boolean[] = [];

  $: selected = options.findIndex((option) => option.value === value);
  $: if (open && (disabled || !options.length)) open = false;
  $: if (active >= options.length) active = Math.max(0, options.length - 1);

  export function focus() {
    trigger.focus({ preventScroll: true });
  }

  function showActive() {
    if (!list || list.scrollHeight <= list.clientHeight) return;
    const row = document.getElementById(id + '-' + active);
    if (!row) return;
    // Include the menu's inset so Home and End reach the true scroll limits.
    const inset =
      list.firstElementChild instanceof HTMLElement ? list.firstElementChild.offsetTop : 0;
    const top = row.offsetTop - inset;
    const bottom = row.offsetTop + row.offsetHeight + inset;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
  }

  // The top layer escapes scroll and transform clipping while keeping dialog focus.
  function attach(node: HTMLElement) {
    list = node;
    if (typeof node.showPopover === 'function') {
      node.setAttribute('popover', 'manual');
      node.showPopover();
    }
    const scrolling = menuScroll(node);
    function position(event?: Event) {
      // Menu scrolling and book reflow don't move the trigger.
      const scroller = event?.target;
      if (event?.type === 'scroll' && !(scroller instanceof Node && scroller.contains(trigger)))
        return;
      // Embedded annotation controls share a border with their icon.
      const anchor = size === 'embedded' ? (trigger.parentElement ?? trigger) : trigger;
      const rect = anchor.getBoundingClientRect();
      const bounds = scroller instanceof Element ? scroller.getBoundingClientRect() : undefined;
      if (rect.bottom <= (bounds?.top ?? 0) || rect.top >= (bounds?.bottom ?? window.innerHeight)) {
        open = false;
        return;
      }
      node.style.minWidth = Math.min(rect.width, document.documentElement.clientWidth - 16) + 'px';
      const below = window.innerHeight - rect.bottom - 14;
      const above = rect.top - 14;
      const up = below < node.scrollHeight + 2 && above > below;
      const left = size === 'compact' ? rect.right - node.offsetWidth : rect.left;
      node.style.left =
        Math.max(8, Math.min(left, document.documentElement.clientWidth - node.offsetWidth - 8)) +
        'px';
      node.style.maxHeight = Math.max(0, up ? above : below) + 'px';
      node.style.top = up ? 'auto' : rect.bottom + 6 + 'px';
      node.style.bottom = up ? window.innerHeight - rect.top + 6 + 'px' : 'auto';
      scrolling?.measure();
      showActive();
    }

    function dismiss(event: Event) {
      const target = event.target as Node;
      if (!node.contains(target) && !trigger.contains(target)) open = false;
    }

    position();
    // Uploaded fonts have no small specimen file. Start decoding just before
    // each row scrolls into view, even in a library with many large fonts.
    let observer: IntersectionObserver | undefined;
    const deferred = node.querySelectorAll('[data-defer]');
    if (deferred.length && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries, observer) => {
          if (node !== list) return;
          const next = revealed.slice();
          for (const { target, isIntersecting } of entries) {
            if (isIntersecting) {
              next[Number(target.getAttribute('data-defer'))] = true;
              observer.unobserve(target);
            }
          }
          revealed = next;
        },
        { root: node, rootMargin: '88px 0px' }
      );
      for (const row of deferred) observer.observe(row);
    }
    window.addEventListener('resize', position);
    document.addEventListener('scroll', position, true);
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('focusin', dismiss, true);
    return {
      destroy() {
        observer?.disconnect();
        scrolling?.destroy();
        list = undefined;
        window.removeEventListener('resize', position);
        document.removeEventListener('scroll', position, true);
        document.removeEventListener('pointerdown', dismiss, true);
        document.removeEventListener('focusin', dismiss, true);
      }
    };
  }

  function expand() {
    typed = '';
    revealed = [];
    active = Math.max(selected, 0);
    open = true;
  }

  function choose(index: number) {
    open = false;
    focus();
    const option = options[index];
    if (option.action) option.action();
    else if (option.value !== value) {
      value = option.value;
      dispatch('change', value);
    }
  }

  function keydown(event: KeyboardEvent) {
    if (size === 'embedded') event.stopPropagation();
    if (event.isComposing || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (key === 'Tab') {
      open = false;
      return;
    }
    if (key === 'Escape' && open) open = false;
    else if (key === 'Enter' || key === ' ') {
      if (open) choose(active);
      else expand();
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (!open) expand();
      else
        active = Math.max(0, Math.min(options.length - 1, active + (key === 'ArrowDown' ? 1 : -1)));
    } else if (key === 'Home' || key === 'End') {
      if (!open) expand();
      active = key === 'Home' ? 0 : options.length - 1;
    } else if (key.length === 1 && !event.altKey) {
      if (!open) expand();
      typed = (event.timeStamp - lastKey < 600 ? typed : '') + key.toLowerCase();
      lastKey = event.timeStamp;
      const index = options.findIndex(({ label }) => label.toLowerCase().startsWith(typed));
      if (index >= 0) active = index;
    } else return;
    event.stopPropagation();
    event.preventDefault();
    if (open) showActive();
  }
</script>

<button
  type="button"
  {id}
  class="trigger"
  class:compact={size === 'compact'}
  class:inline={size === 'inline'}
  class:embedded={size === 'embedded'}
  disabled={disabled || !options.length}
  aria-label={label}
  title={label}
  bind:this={trigger}
  role="combobox"
  data-sound="none"
  aria-expanded={open}
  aria-describedby={describedBy}
  aria-haspopup="listbox"
  aria-controls={open ? id + '-list' : undefined}
  aria-activedescendant={open ? id + '-' + active : undefined}
  on:keydown={keydown}
  on:click={(event) => {
    // Queue the tap before building and measuring the list (including font previews).
    if (event.isTrusted && !event.defaultPrevented && event.button === 0) soundDesign.play('click');
    focus();
    if (open) open = false;
    else expand();
  }}
>
  <slot name="prefix" />
  <span class="truncate"><slot name="selected">{options[selected]?.label ?? value}</slot></span>
  <span class="chevron"><Fa icon={faChevronDown} /></span>
</button>
{#if open}
  <div
    role="listbox"
    id={id + '-list'}
    aria-label={label}
    class="menu"
    class:custom={!!$$slots.option}
    use:attach
  >
    <div>
      {#each options as option, index}
        {@const deferred = !!option.defer && !revealed[index] && 'IntersectionObserver' in window}
        {#if option.group}
          <div class="group" role="presentation">{option.group}</div>
        {/if}
        <button
          type="button"
          role="option"
          tabindex="-1"
          id={id + '-' + index}
          class:active={active === index}
          class:action={!!option.action}
          aria-label={option.label}
          aria-selected={selected === index}
          title={option.label}
          data-defer={deferred ? index : undefined}
          aria-describedby={describedBy && !option.action && !deferred
            ? describedBy + '-' + index
            : undefined}
          on:mousedown|preventDefault={() => {}}
          on:pointermove={(event) => {
            if (event.pointerType === 'mouse') active = index;
          }}
          on:click={() => choose(index)}
        >
          <span class="check"
            >{#if selected === index}<Fa icon={faCheck} />{/if}</span
          >

          <slot name="option" {option} {index} {deferred}
            ><span class="truncate">{option.label}</span></slot
          >
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .trigger {
    min-width: 0;
    min-height: 2.625rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid color-mix(in srgb, var(--font-color) 18%, transparent);
    border-radius: 0.55rem;
    background: var(--background-color);
    color: var(--font-color);
    font-size: 1rem;
    display: flex;
    align-items: center;
    width: 100%;
    cursor: pointer;
    gap: 0.625rem;
    text-align: left;
  }
  .trigger:enabled:hover,
  .trigger[aria-expanded='true'] {
    border-color: var(--app-chrome-muted);
  }
  .trigger:focus-visible {
    outline: 2px solid var(--app-accent);
    outline-offset: 2px;
  }
  .chevron {
    flex: none;
    margin-left: auto;
    color: var(--app-chrome-muted);
    font-size: 0.75rem;
  }
  .trigger[aria-expanded='true'] .chevron {
    transform: rotate(180deg);
  }
  .trigger.compact {
    width: min(12rem, 100%);
    min-height: 2.375rem;
    font-size: 0.9375rem;
  }
  .menu {
    position: fixed;
    z-index: 65;
    inset: auto;
    width: max-content;
    max-width: min(26rem, calc(100vw - 1rem));
    margin: 0;
    padding: 0.3125rem;
    --menu-surface: var(--app-surface-fill);
    border: 1px solid var(--app-chrome-border);
    border-radius: 0.75rem;
    box-shadow: var(--app-surface-shadow);
    color: var(--app-chrome-text);
  }
  .menu button {
    display: flex;
    gap: 0.5rem;
    width: 100%;
    padding: 0 0.625rem;
    min-height: 2.75rem;
    align-items: center;
    text-align: left;
    border-radius: 0.4375rem;
    font-size: 1rem;
    font-weight: 400;
  }
  .check {
    flex: none;
    width: 0.875rem;
    font-size: 0.75rem;
    color: inherit;
  }
  .menu button[aria-selected='true'] {
    background: var(--app-chrome-hover);
  }
  .menu button.active {
    background: var(--app-chrome-active);
  }
  .group,
  .menu button.action {
    position: relative;
    margin-top: 0.5rem;
    font-size: 0.875rem;
  }
  .group::before,
  .menu button.action::before {
    content: '';
    position: absolute;
    inset: -0.25rem 0.25rem auto;
    border-top: 1px solid var(--app-chrome-border);
  }
  .group {
    padding: 0.5rem 0.625rem 0.25rem;
    color: var(--app-chrome-muted);
  }

  .trigger:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
  .trigger.inline {
    width: auto;
    max-width: 100%;
    min-height: 2.125rem;
    gap: 0.45rem;
    padding: 0.3rem 0.55rem;
    font-size: 0.875rem;
  }
  .trigger.embedded {
    flex: 1;
    min-height: 2rem;
    padding: 0;
    border: none;
    outline: none;
    color: inherit;
    background: transparent;
    font: inherit;
    font-size: var(--reader-ui-small-font-size);
  }
  .menu.custom {
    width: min(20rem, calc(100vw - 1rem));
  }
  .menu:not(.custom) button {
    font-size: 0.9375rem;
    min-height: 2.5rem;
  }
  @media (max-width: 640px) {
    .trigger,
    .trigger.compact,
    .menu:not(.custom) button {
      min-height: 2.75rem;
      font-size: 1rem;
    }
  }
</style>
