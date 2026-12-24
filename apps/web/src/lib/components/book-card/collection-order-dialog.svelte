<script lang="ts">
  import { menuScroll } from '$lib/functions/menu-scroll';
  import { createEventDispatcher, onDestroy, tick } from 'svelte';
  import Fa from 'svelte-fa';
  import Modal from '$lib/components/modal.svelte';
  import { faGripVertical } from '@fortawesome/free-solid-svg-icons';
  import { libraryCollections$ } from '$lib/data/library-collections';
  import { soundDesign } from '$lib/data/sound-design';
  import {
    moveCollection,
    moveCollectionToIndex,
    type LibraryCollection
  } from './library-organization';

  const dispatch = createEventDispatcher<{ close: void }>();
  let modal: Modal;
  let list: HTMLDivElement;
  let draft = [...$libraryCollections$];
  let grabbedId: string | undefined;
  let originalOrder: LibraryCollection[] = [];
  let pointerId: number | undefined;
  let x = 0;
  let y = 0;
  let previewLeft = 0;
  let previewWidth = 0;
  let grabOffset = 0;
  let animationFrame = 0;
  let message = '';
  let error = '';
  $: draggedCollection =
    pointerId !== undefined ? draft.find((item) => item.id === grabbedId) : undefined;

  onDestroy(() => cancelAnimationFrame(animationFrame));

  function close() {
    stopDrag(true);
    modal.close();
  }

  function save() {
    try {
      list.querySelector<HTMLInputElement>('input:focus')?.blur();
      stopDrag();
      // Apply only the order; retain any membership or sort changes made elsewhere.
      const current = $libraryCollections$;
      const byId = new Map(current.map((collection) => [collection.id, collection]));
      const reordered = draft.flatMap((collection) =>
        byId.has(collection.id) ? [byId.get(collection.id)!] : []
      );
      const knownIds = new Set(draft.map((collection) => collection.id));
      const result = [
        ...reordered,
        ...current.filter((collection) => !knownIds.has(collection.id))
      ];
      localStorage.setItem('libraryCollections', JSON.stringify(result));
      libraryCollections$.next(result);
      close();
    } catch {
      error = 'Unable to save this order. Your browser storage may be full.';
    }
  }

  function validatePosition(input: HTMLInputElement) {
    const value = input.value.trim();
    const valid = /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= draft.length;
    input.setCustomValidity(valid ? '' : `Enter a position from 1 to ${draft.length}.`);
  }

  function commitPosition(input: HTMLInputElement, collection: LibraryCollection, index: number) {
    validatePosition(input);
    const position = input.validity.valid ? Number(input.value) : index + 1;
    input.setCustomValidity('');
    input.value = String(position);
    if (position === index + 1) return;
    draft = moveCollectionToIndex(draft, collection.id, position - 1);
    message = `${collection.name} placed at position ${position} of ${draft.length}.`;
  }

  async function positionKey(event: KeyboardEvent, index: number) {
    if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
    event.preventDefault();
    event.stopPropagation();
    const input = event.currentTarget as HTMLInputElement;
    if (event.key === 'Escape') input.value = String(index + 1);
    else if (!input.reportValidity()) return;
    const row = input.closest('li')!;
    input.blur();
    await tick();
    row.querySelector('button')?.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
  }

  function startDrag(event: PointerEvent, id: string) {
    if (event.button !== 0 || pointerId !== undefined) return;
    // Let touch users scroll on the row and drag from its grip.
    if (event.pointerType === 'touch' && !(event.target as Element).closest('.drag-grip')) return;
    event.preventDefault();
    list.querySelector<HTMLInputElement>('input:focus')?.blur();
    const row = (event.currentTarget as HTMLElement).closest('li')!;
    const rect = row.getBoundingClientRect();
    originalOrder = draft;
    grabbedId = id;
    soundDesign.play('grab');
    pointerId = event.pointerId;
    x = event.clientX;
    y = event.clientY;
    previewLeft = rect.left;
    previewWidth = rect.width;
    grabOffset = y - rect.top;
    animationFrame = requestAnimationFrame(dragFrame);
  }

  function dragFrame() {
    if (pointerId === undefined) return;
    const rect = list.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      const edge = 40;
      const speed = y < rect.top + edge ? -8 : y > rect.bottom - edge ? 8 : 0;
      if (speed) list.scrollTop += speed;
      const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-collection-id]');
      if (target && list.contains(target) && target.dataset.collectionId !== grabbedId) {
        const targetIndex = draft.findIndex(
          (collection) => collection.id === target.dataset.collectionId
        );
        draft = moveCollectionToIndex(draft, grabbedId!, targetIndex);
      }
    }
    animationFrame = requestAnimationFrame(dragFrame);
  }

  function movePointer(event: PointerEvent) {
    if (event.pointerId !== pointerId) return;
    if (event.cancelable) event.preventDefault();
    x = event.clientX;
    y = event.clientY;
  }

  function stopDrag(cancel = false) {
    if (!grabbedId) return;
    if (cancel) draft = originalOrder;
    const index = draft.findIndex((collection) => collection.id === grabbedId);
    if (!cancel && index >= 0) {
      soundDesign.play('drop');
    }
    message = `${draft[index]?.name || 'Collection'} placed at position ${index + 1} of ${draft.length}.`;
    cancelAnimationFrame(animationFrame);
    pointerId = undefined;
    grabbedId = undefined;
  }

  async function keyboardReorder(event: KeyboardEvent, id: string) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (grabbedId === id) stopDrag();
      else {
        originalOrder = draft;
        grabbedId = id;
        soundDesign.play('grab');
        message = 'Picked up. Use arrow keys to move, then Space to drop.';
      }
    } else if (grabbedId === id && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      draft = moveCollection(draft, id, event.key === 'ArrowUp' ? -1 : 1);
      message = `Position ${draft.findIndex((collection) => collection.id === id) + 1} of ${draft.length}.`;
      await tick();
      const button = list.querySelector<HTMLButtonElement>(
        `[data-collection-id="${CSS.escape(id)}"] button`
      );
      button?.focus({ preventScroll: true });
      button?.closest('li')?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Escape' && grabbedId) {
      event.preventDefault();
      event.stopPropagation();
      stopDrag(true);
    }
  }
</script>

<svelte:window
  on:pointermove|nonpassive={movePointer}
  on:pointerup={(event) => {
    if (event.pointerId === pointerId) stopDrag();
  }}
  on:pointercancel={(event) => {
    if (event.pointerId === pointerId) stopDrag(true);
  }}
/>

<Modal
  bind:this={modal}
  id="collection-order"
  title="Arrange collections"
  description="Drag a handle or edit a number to move a collection."
  scrollable={false}
  on:close={() => dispatch('close')}
>
  <p class="sr-only" id="collection-drag-keys">
    Keyboard: press Space to pick up a collection, use arrow keys to move it, then Space to drop.
    Escape cancels the move.
  </p>
  <div class="order-list" bind:this={list} use:menuScroll>
    <ol aria-label="Collection order">
      {#each draft as collection, index (collection.id)}
        <li data-collection-id={collection.id} class:grabbed={grabbedId === collection.id}>
          <button
            type="button"
            class="reorder-row"
            aria-label={`Reorder ${collection.name}`}
            aria-describedby="collection-drag-keys"
            aria-pressed={grabbedId === collection.id}
            data-sound="none"
            on:pointerdown={(event) => startDrag(event, collection.id)}
            on:keydown={(event) => keyboardReorder(event, collection.id)}
            ><span class="drag-grip" aria-hidden="true"><Fa icon={faGripVertical} /></span>
            <span class="collection-name">{collection.name}</span></button
          >
          <input
            class="position"
            aria-label={`Position of ${collection.name}`}
            inputmode="numeric"
            enterkeyhint="done"
            autocomplete="off"
            value={index + 1}
            size={Math.max(2, String(draft.length).length)}
            on:focus={(event) => {
              stopDrag();
              event.currentTarget.select();
            }}
            on:input={(event) => validatePosition(event.currentTarget)}
            on:blur={(event) => commitPosition(event.currentTarget, collection, index)}
            on:keydown={(event) => positionKey(event, index)}
          />
        </li>
      {/each}
    </ol>
  </div>
  <span class="sr-only" aria-live="polite">{message}</span>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <svelte:fragment slot="footer">
    <button type="button" class="app-button" on:click={close}>Cancel</button>
    <button type="button" class="app-button app-button--primary" on:click={save}>Done</button>
  </svelte:fragment>
  {#if draggedCollection}
    <div
      class="drag-preview"
      aria-hidden="true"
      style:left={`${previewLeft}px`}
      style:top={`${y - grabOffset}px`}
      style:width={`${previewWidth}px`}
    >
      <Fa icon={faGripVertical} /><span>{draggedCollection.name}</span>
    </div>
  {/if}
</Modal>

<style>
  li:has(.reorder-row:hover) {
    background: var(--app-chrome-hover);
    color: var(--font-color);
  }
  .reorder-row:focus-visible {
    outline: none;
  }
  li:has(.reorder-row:focus-visible),
  .position:focus {
    outline: 2px solid var(--font-color);
    outline-offset: 2px;
  }
  .order-list {
    scroll-padding-block: 4px;
  }
  ol {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin: 0;
    padding: 4px;
  }
  li,
  .drag-preview {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 56px;
    padding: 0.4rem 0.75rem 0.4rem 0.35rem;
    border: 1px solid var(--app-surface-border);
    border-radius: 0.6rem;
    color: var(--font-color);
  }
  li {
    flex-shrink: 0;
    padding: 0 0.65rem 0 0;
  }
  li.grabbed {
    border-color: var(--app-accent);
    background: var(--app-accent-soft);
  }
  .reorder-row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.4rem 0 0.4rem 0.35rem;
    flex: 1;
    min-width: 0;
    border-radius: inherit;
    text-align: left;
    touch-action: pan-y;
    cursor: grab;
    user-select: none;
  }
  .drag-grip {
    touch-action: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: 0.35rem;
    color: var(--app-chrome-muted);
  }
  .grabbed .reorder-row {
    cursor: grabbing;
  }
  .collection-name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 0.875rem;
  }
  .position {
    background: var(--app-surface-bg);
    border: 1px solid var(--app-surface-border);
    border-radius: 0.45rem;
    color: inherit;
    min-width: 44px;
    height: 2.25rem;
    text-align: center;
    font-size: 1rem;
    font-variant-numeric: tabular-nums;
  }
  .position:hover {
    border-color: var(--app-chrome-muted);
  }
  .position:invalid {
    outline-color: var(--app-danger);
  }
  .drag-preview {
    position: fixed;
    background: var(--app-surface-fill);
    pointer-events: none;
    z-index: 1;
    box-shadow: var(--app-surface-shadow);
    border-color: var(--app-accent);
    padding-left: 1.25rem;
    font-size: 0.875rem;
  }
  .drag-preview span {
    overflow-wrap: anywhere;
  }
  .error {
    color: var(--app-danger);
    margin-bottom: 1rem;
  }
</style>
