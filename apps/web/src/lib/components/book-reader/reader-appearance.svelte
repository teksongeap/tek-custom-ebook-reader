<script lang="ts">
  import { menuScroll } from '$lib/functions/menu-scroll';
  import { getReaderFontFamilyCssValue } from '$lib/functions/reader-typography';
  import AppSelect from '$lib/components/app-select.svelte';
  import type { BehaviorSubject } from 'rxjs';
  import { createEventDispatcher, onMount } from 'svelte';
  import { faGear, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
  import Fa from 'svelte-fa';
  import { availableThemes } from '$lib/data/theme-option';
  import { fontSample } from '$lib/data/font-sample';
  import { primaryFonts, secondaryFonts } from '$lib/data/fonts';
  import { ViewMode } from '$lib/data/view-mode';
  import ReaderFontSelect from './reader-font-select.svelte';
  import {
    customThemes$,
    theme$,
    fontFamilyGroupOne$,
    fontFamilyGroupTwo$,
    fontSize$,
    lineHeight$,
    textMarginMode$,
    textMarginValue$,
    textIndentation$,
    writingMode$,
    verticalMode$,
    viewMode$,
    pageColumns$,
    firstDimensionMargin$,
    secondDimensionMaxValue$,
    readerMarginPercent$,
    readerLengthPercent$,
    enableFontVPAL$,
    enableVerticalFontKerning$,
    enableTextJustification$,
    enableTextWrapPretty$,
    prioritizeReaderStyles$,
    verticalTextOrientation$
  } from '$lib/data/store';

  export let dimensions: { margin: number; length: number };
  export let lineAxis: number;

  const dispatch = createEventDispatcher<{ close: void; settings: void }>();
  let dialog: HTMLDialogElement;
  const presets = [
    { label: 'Narrow', percent: 2, inset: 3 },
    { label: 'Medium', percent: 6, inset: 6 },
    { label: 'Wide', percent: 12, inset: 9 }
  ];
  // Only preferences exposed here participate in Reset and Undo.
  function preference<T>(store: BehaviorSubject<T>, defaultValue: T) {
    const initial = store.getValue();
    return (defaults: boolean) => {
      const next = defaults ? defaultValue : initial;
      if (next !== store.getValue()) store.next(next);
    };
  }

  const preferences = [
    preference(theme$, 'light-theme'),
    preference(fontFamilyGroupOne$, primaryFonts[0]),
    preference(fontFamilyGroupTwo$, secondaryFonts[0]),
    preference(fontSize$, 20),
    preference(lineHeight$, 1.65),
    preference(textMarginMode$, 'auto'),
    preference(textMarginValue$, 0),
    preference(textIndentation$, 0),
    preference(writingMode$, 'horizontal-tb'),
    preference(viewMode$, ViewMode.Paginated),
    preference(pageColumns$, 0),
    preference(firstDimensionMargin$, 0),
    preference(secondDimensionMaxValue$, 0),
    preference(readerMarginPercent$, 0),
    preference(readerLengthPercent$, 0),
    preference(enableVerticalFontKerning$, false),
    preference(enableFontVPAL$, false),
    preference(verticalTextOrientation$, 'mixed'),
    preference(enableTextJustification$, false),
    preference(enableTextWrapPretty$, false),
    preference(prioritizeReaderStyles$, false)
  ];

  $: themes = [...availableThemes, ...Object.entries($customThemes$)];
  $: lengthPercent =
    $readerLengthPercent$ ||
    (dimensions.length && lineAxis
      ? Math.min(100, Math.round((dimensions.length * 100) / lineAxis))
      : 100);

  onMount(() => {
    dialog.showModal();
    return () => dialog.close();
  });

  function restore(defaults: boolean) {
    preferences.forEach((apply) => apply(defaults));
  }

  function readNumber(input: HTMLInputElement, previous: number) {
    const value = input.valueAsNumber;
    if (
      !Number.isFinite(value) ||
      value < Number(input.min) ||
      (input.max && value > Number(input.max))
    ) {
      input.value = String(previous);
      return previous;
    }
    const next = input.step === '1' ? Math.round(value) : value;
    input.value = String(next);
    return next;
  }
</script>

<!-- The native dialog handles Escape and focus. Only backdrop clicks dismiss it. -->
<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<dialog
  bind:this={dialog}
  class="writing-horizontal-tb"
  aria-label="Appearance"
  on:close={() => dispatch('close')}
  on:click|self={() => dialog.close()}
  on:keydown|stopPropagation={() => {}}
  on:wheel|stopPropagation|nonpassive={(event) => {
    if (event.target === dialog) event.preventDefault();
  }}
>
  <div class="sheet">
    <header class="row">
      <h2>Appearance</h2>
      <button
        type="button"
        class="app-toolbar-button ml-auto"
        title="Undo changes"
        aria-label="Undo appearance changes"
        on:click={() => restore(false)}><Fa icon={faRotateLeft} /></button
      >
      <button
        type="button"
        class="app-toolbar-button font-semibold"
        data-sound="none"
        on:click={() => dialog.close()}>Done</button
      >
    </header>
    <div class="controls" use:menuScroll>
      <div class="swatches" role="group" aria-label="Theme">
        {#each themes as [id, theme]}
          <button
            type="button"
            title={id.replace(/-theme$/, '')}
            aria-label={id.replace(/-theme$/, '') + ' theme'}
            aria-pressed={$theme$ === id}
            style:background-color={theme.backgroundColor}
            style:color={theme.fontColor}
            on:click={() => ($theme$ = id)}
            ><span
              aria-hidden="true"
              lang={$fontSample.value}
              dir="auto"
              style:font-family={getReaderFontFamilyCssValue($fontFamilyGroupOne$)}
              >{$fontSample.swatch}</span
            ></button
          >
        {/each}
      </div>
      <ReaderFontSelect compact bind:value={$fontFamilyGroupOne$} />
      <div class="row">
        <label for="reader-size">Text size</label>
        <div class="stepper">
          <button
            type="button"
            aria-label="Decrease text size"
            disabled={$fontSize$ <= 1}
            on:click={() => ($fontSize$ = Math.max(1, $fontSize$ - 1))}>A</button
          >
          <input
            id="reader-size"
            type="number"
            min="1"
            step="1"
            value={$fontSize$}
            on:change={(e) => ($fontSize$ = readNumber(e.currentTarget, $fontSize$))}
          />px
          <button
            type="button"
            class="text-xl"
            aria-label="Increase text size"
            on:click={() => $fontSize$++}>A</button
          >
        </div>
      </div>
      <div>
        <div class="row">
          <label for="reader-leading">Line spacing</label>
          <input
            aria-label="Exact line spacing"
            type="number"
            min="1"
            step="0.05"
            value={$lineHeight$}
            on:change={(e) => ($lineHeight$ = readNumber(e.currentTarget, $lineHeight$))}
          />
        </div>
        <input
          id="reader-leading"
          type="range"
          min="1"
          max="3"
          step="0.05"
          bind:value={$lineHeight$}
        />
      </div>
      <div class="row">
        <label for="reader-spacing">Paragraph spacing</label>
        <div class="inline-flex items-center gap-1">
          <AppSelect
            id="reader-spacing"
            label="Paragraph spacing"
            size="inline"
            bind:value={$textMarginMode$}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'manual', label: 'Custom' }
            ]}
          />
          {#if $textMarginMode$ === 'manual'}
            <input
              type="number"
              aria-label="Paragraph spacing in rem"
              min="0"
              step="0.5"
              value={$textMarginValue$}
              on:change={(e) =>
                ($textMarginValue$ = readNumber(e.currentTarget, $textMarginValue$))}
            />rem
          {/if}
        </div>
      </div>
      <hr />
      <div class="segments" role="group" aria-label="Writing mode">
        <button
          type="button"
          aria-pressed={!$verticalMode$}
          on:click={() => ($writingMode$ = 'horizontal-tb')}>Horizontal</button
        >
        <button
          type="button"
          aria-pressed={$verticalMode$}
          on:click={() => ($writingMode$ = 'vertical-rl')}>Vertical</button
        >
      </div>
      <div class="row">
        <label for="reader-margin">{$verticalMode$ ? 'Side' : 'Top & bottom'} margins</label>
        <span
          >{#if $readerMarginPercent$}{$readerMarginPercent$}% ·
          {/if}<input
            id="reader-margin"
            type="number"
            min="0"
            step="1"
            value={dimensions.margin}
            on:change={(e) => {
              if (!e.currentTarget.validity.valid || !e.currentTarget.value) {
                e.currentTarget.value = String(dimensions.margin);
                return;
              }
              $firstDimensionMargin$ = e.currentTarget.valueAsNumber;
              $readerMarginPercent$ = 0;
            }}
          /> px</span
        >
      </div>
      <div class="choices" role="group" aria-label="Margin presets">
        {#each presets as preset}
          <button
            type="button"
            aria-pressed={$readerMarginPercent$ === preset.percent}
            on:click={() => ($readerMarginPercent$ = preset.percent)}
          >
            <span
              class="diagram"
              class:vertical={$verticalMode$}
              style:--inset={preset.inset + 'px'}
            ></span>{preset.label}
          </button>
        {/each}
      </div>
      <div>
        <div class="row">
          <label for="reader-length">Text {$verticalMode$ ? 'height' : 'width'}</label>
          <span
            >{#if $readerLengthPercent$}{$readerLengthPercent$}% ·
            {/if}<input
              type="number"
              min="0"
              step="1"
              placeholder="Full"
              value={dimensions.length || undefined}
              aria-label={$verticalMode$
                ? 'Maximum text height in pixels'
                : 'Maximum text width in pixels'}
              on:change={(e) => {
                if (!e.currentTarget.validity.valid) {
                  e.currentTarget.value = String(dimensions.length || '');
                  return;
                }
                $secondDimensionMaxValue$ = e.currentTarget.valueAsNumber || 0;
                $readerLengthPercent$ = 0;
              }}
            /> px</span
          >
        </div>
        <input
          id="reader-length"
          type="range"
          min="35"
          max="100"
          step="1"
          value={lengthPercent}
          aria-valuetext={dimensions.length ? lengthPercent + '%' : 'Full'}
          on:input={(e) => {
            const value = e.currentTarget.valueAsNumber;
            $readerLengthPercent$ = value === 100 ? 0 : value;
            if (value === 100) $secondDimensionMaxValue$ = 0;
          }}
        />
      </div>
      <div class="segments" role="group" aria-label="View mode">
        {#each [ViewMode.Paginated, ViewMode.Continuous] as mode}
          <button
            type="button"
            aria-pressed={$viewMode$ === mode}
            on:click={() => {
              if ($viewMode$ !== mode) $viewMode$ = mode;
            }}>{mode === ViewMode.Paginated ? 'Paginated' : 'Continuous'}</button
          >
        {/each}
      </div>
      {#if $viewMode$ === ViewMode.Paginated && !$verticalMode$}
        <label class="row"
          >Page columns
          <span
            ><input
              type="number"
              min="0"
              step="1"
              placeholder="Auto"
              value={$pageColumns$ || undefined}
              on:change={(e) =>
                ($pageColumns$ = e.currentTarget.value
                  ? readNumber(e.currentTarget, $pageColumns$)
                  : 0)}
            /></span
          >
        </label>
      {/if}
      <details>
        <summary>More typography</summary>
        <div class="mt-2">
          <ReaderFontSelect compact secondary bind:value={$fontFamilyGroupTwo$} />
        </div>
        <label class="row"
          >Paragraph indent
          <span
            ><input
              type="number"
              min="0"
              step="0.5"
              value={$textIndentation$}
              on:change={(e) =>
                ($textIndentation$ = readNumber(e.currentTarget, $textIndentation$))}
            /> rem</span
          >
        </label>
        {#if $verticalMode$}
          <div class="row">
            <label for="reader-orientation">Text orientation</label>
            <AppSelect
              id="reader-orientation"
              label="Text orientation"
              size="inline"
              bind:value={$verticalTextOrientation$}
              options={[
                { value: 'mixed', label: 'Mixed' },
                { value: 'upright', label: 'Upright' }
              ]}
            />
          </div>
          <label class="row"
            >Vertical kerning<input
              type="checkbox"
              bind:checked={$enableVerticalFontKerning$}
            /></label
          >
          <label class="row"
            >Proportional spacing (VPAL)<input
              type="checkbox"
              bind:checked={$enableFontVPAL$}
            /></label
          >
        {/if}
        <label class="row"
          >Justify text<input type="checkbox" bind:checked={$enableTextJustification$} /></label
        >
        <label class="row"
          >Pretty text wrap<input type="checkbox" bind:checked={$enableTextWrapPretty$} /></label
        >
        <label class="row"
          >Prioritize reader styles<input
            type="checkbox"
            bind:checked={$prioritizeReaderStyles$}
          /></label
        >
      </details>
      <hr />
      <div class="row">
        <button
          type="button"
          class="app-toolbar-button"
          data-sound="none"
          on:click={() => dispatch('settings')}><Fa icon={faGear} />All settings</button
        >
        <button type="button" class="app-toolbar-button" on:click={() => restore(true)}
          >Reset appearance</button
        >
      </div>
    </div>
  </div>
</dialog>

<style lang="scss">
  dialog {
    position: fixed;
    inset: calc(var(--reader-chrome-height) + 0.5rem) var(--reader-chrome-gutter) auto auto;
    padding: 0;
    margin: 0;
    width: 22rem;
    max-width: calc(100vw - 1rem);
    max-height: none;
    background: var(--app-surface-fill);
    color: var(--app-chrome-text);
    border: 1px solid var(--app-chrome-border);
    border-radius: 0.75rem;
    box-shadow: var(--app-surface-shadow);
    font-size: 0.875rem;
    font-variant-numeric: tabular-nums;
    &::backdrop {
      background: transparent;
      touch-action: none;
    }
  }
  .sheet {
    display: flex;
    flex-direction: column;
    max-height: calc(100dvh - 4.25rem);
  }
  header {
    padding: 0.25rem 0.625rem 0.25rem 1rem;
    border-bottom: 1px solid var(--app-chrome-border);
  }
  h2 {
    font-size: 1rem;
    font-weight: 600;
  }
  .controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
    padding: 1rem;
  }
  .row,
  .stepper,
  .segments {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
  }
  .row {
    flex-wrap: wrap;
  }
  hr {
    border-color: var(--app-chrome-border);
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 0.5rem;
  }
  button,
  input[type='number'],
  .segments,
  .stepper {
    border-radius: 0.375rem;
  }
  .swatches button,
  .choices button,
  .stepper,
  .segments,
  input[type='number'] {
    border: 1px solid var(--app-chrome-border);
  }
  button,
  summary {
    cursor: pointer;
    min-height: 2.25rem;
  }
  .swatches button {
    font-size: 1.125rem;
    font-weight: 400;
  }
  .swatches [aria-pressed='true'] {
    outline: 2px solid var(--app-chrome-text);
    outline-offset: 1px;
  }
  input[type='number'] {
    max-width: 12rem;
    font-size: inherit;
    padding: 0.25rem 0.5rem;
    background: var(--background-color);
    color: inherit;
  }
  input[type='number'] {
    width: 4rem;
    text-align: center;
    appearance: textfield;
  }
  input::placeholder {
    color: var(--app-chrome-muted);
  }
  input::-webkit-inner-spin-button {
    appearance: none;
  }
  input[type='range'] {
    width: 100%;
    height: 1.5rem;
    margin: 0;
    display: block;
    accent-color: var(--app-accent);
    cursor: pointer;
  }
  .stepper button {
    width: 2.5rem;
    font-family: serif;
  }
  .stepper input {
    width: 2.5rem;
    padding-inline: 0;
  }
  .segments {
    padding: 0.15rem;
  }
  .segments button {
    flex: 1;
  }
  .segments [aria-pressed='true'],
  .choices [aria-pressed='true'] {
    background: var(--app-chrome-active);
    font-weight: 600;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }
  .choices button {
    display: grid;
    justify-items: center;
    gap: 0.375rem;
    font-size: 0.8125rem;
    padding: 0.5rem 0;
  }
  .choices [aria-pressed='true'] {
    border-color: currentColor;
  }
  .diagram {
    display: grid;
    width: 2.25rem;
    height: 1.75rem;
    border: 1px solid currentColor;
    border-radius: 3px;
    padding: var(--inset) 4px;
    &::after {
      content: '';
      background: repeating-linear-gradient(0deg, currentColor 0 1px, transparent 1px 3px);
    }
    &.vertical {
      padding: 4px calc(var(--inset) + 2px);
    }
    &.vertical::after {
      background: repeating-linear-gradient(90deg, currentColor 0 1px, transparent 1px 3px);
    }
  }
  summary {
    line-height: 2.25rem;
  }
  details .row {
    margin-top: 0.5rem;
    min-height: 2rem;
  }
  input[type='checkbox'] {
    appearance: auto;
    accent-color: var(--app-accent);
    width: 1.125rem;
    height: 1.125rem;
  }
  button:hover {
    background-color: var(--app-chrome-hover);
  }
  button:focus-visible,
  input:focus-visible,
  summary:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: 1px;
  }
  @media (max-width: 640px) {
    dialog {
      inset: auto 0 0;
      width: 100%;
      max-width: none;
      border-radius: 1rem 1rem 0 0;
    }
    .sheet {
      max-height: 55dvh;
      padding-bottom: env(safe-area-inset-bottom);
    }
    input[type='number'] {
      font-size: 1rem;
    }
    button {
      min-height: 2.625rem;
    }
  }
</style>
