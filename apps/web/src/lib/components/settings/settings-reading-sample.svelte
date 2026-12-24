<script lang="ts">
  import { fontSample } from '$lib/data/font-sample';
  import { fontFamilyGroupOne$, fontFamilyGroupTwo$, fontSize$ } from '$lib/data/store';
  import type { ThemeOption } from '$lib/data/theme-option';
  import { getReaderFontFamilyCssValue } from '$lib/functions/reader-typography';

  export let theme: ThemeOption;
  export let editing = false;

  $: [before, after] = $fontSample.opening.split($fontSample.highlight);
</script>

<div
  class="sample"
  class:editing
  style:background-color={theme.backgroundColor}
  style:color={theme.fontColor}
>
  <p
    class="chapter"
    lang={$fontSample.value}
    dir="auto"
    style:font-family={getReaderFontFamilyCssValue($fontFamilyGroupTwo$, 'Noto Sans JP')}
  >
    {$fontSample.chapter}
  </p>
  <p
    lang={$fontSample.value}
    dir="auto"
    class="passage"
    style:font-family={getReaderFontFamilyCssValue($fontFamilyGroupOne$)}
    style:font-size={`clamp(1rem, ${$fontSize$}px, 1.5rem)`}
  >
    {#if editing}{before}<span
        style:color={theme.selectionFontColor}
        style:background-color={theme.selectionBackgroundColor}>{$fontSample.highlight}</span
      >{after}{:else}{$fontSample.opening}{$fontSample.closing}{/if}
  </p>
  {#if editing}
    <div class="example" style:color={theme.tooltipTextFontColor}>
      {#if $fontSample.value === 'ja'}
        <ruby lang="ja" style:color={theme.fontColor}
          >朝日<rt
            style:color={theme.hintFuriganaFontColor}
            style:text-shadow={`0 0 3px ${theme.hintFuriganaShadowColor}`}>あさひ</rt
          ></ruby
        >
      {:else}
        <span
          lang={$fontSample.value}
          dir="auto"
          style:color={theme.hintFuriganaFontColor}
          style:text-shadow={`0 0 3px ${theme.hintFuriganaShadowColor}`}>{$fontSample.word}</span
        >
      {/if}
      <span>12%</span>
    </div>
  {/if}
</div>

<style>
  .sample {
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: clamp(1rem, 2.5vw, 2rem);
    gap: 0.75rem;
    border: 1px solid var(--app-surface-border);
    border-radius: 0.625rem;
    min-width: 0;
  }
  .chapter {
    font-size: 0.875rem;
  }
  .chapter:lang(ja) {
    letter-spacing: 0.08em;
  }
  .passage {
    line-height: 1.8;
    text-wrap: pretty;
  }
  .editing {
    padding: 1rem;
    gap: 0.5rem;
  }
  .example {
    display: flex;
    justify-content: space-between;
    align-items: end;
    font-size: 0.875rem;
  }
  @media (max-width: 48rem) {
    .sample {
      gap: 0.375rem;
      padding: 0.875rem;
    }
    .passage {
      line-height: 1.55;
    }
  }
</style>
