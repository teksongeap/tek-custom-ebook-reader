<script lang="ts">
  import { browser } from '$app/environment';
  import { faCheck, faLanguage, faPen, faPlus } from '@fortawesome/free-solid-svg-icons';
  import Fa from 'svelte-fa';
  import { getReaderFontFamilyCssValue } from '$lib/functions/reader-typography';
  import AppSelect from '../app-select.svelte';
  import samples from '$lib/data/font-samples.json';
  import { fontSample, sampleLanguage } from '$lib/data/font-sample';
  import ReaderFontSelect from '../book-reader/reader-font-select.svelte';
  import { customThemes$, fontFamilyGroupOne$, fontFamilyGroupTwo$, theme$ } from '$lib/data/store';
  import { availableThemes, themeLabel } from '$lib/data/theme-option';
  import SettingsCustomTheme from './settings-custom-theme.svelte';
  import SettingsUserFontDialog from './settings-user-font-dialog.svelte';
  import SettingsReadingSample from './settings-reading-sample.svelte';

  let editing: string | undefined;
  let managingFonts = false;
  $: themes = new Map([...availableThemes, ...Object.entries($customThemes$)]);
  $: current = themes.get($theme$) ?? availableThemes.get('light-theme')!;
</script>

<section class="settings-item appearance col-span-full" aria-label="Reader appearance">
  <div class="controls">
    <div class="heading">
      <h2 class="settings-item-title text-base">Theme</h2>
      {#if Object.hasOwn($customThemes$, $theme$)}
        <button
          type="button"
          class="settings-inline-action"
          aria-label={`Edit ${$theme$}`}
          on:click={() => (editing = $theme$)}><Fa icon={faPen} size="xs" /> Edit</button
        >
      {/if}
      <button type="button" class="settings-inline-action" on:click={() => (editing = '')}
        ><Fa icon={faPlus} /> New theme</button
      >
    </div>
    <div class="themes" role="group" aria-label="Theme">
      {#each [...themes] as [name, theme] (name)}
        <button
          type="button"
          title={themeLabel(name)}
          aria-label={themeLabel(name) + ' theme'}
          aria-pressed={$theme$ === name}
          on:click={() => ($theme$ = name)}
        >
          <span
            class="swatch"
            style:background-color={theme.backgroundColor}
            style:color={theme.fontColor}
          >
            <span
              aria-hidden="true"
              lang={$fontSample.value}
              dir="auto"
              style:font-family={getReaderFontFamilyCssValue($fontFamilyGroupOne$)}
              >{$fontSample.swatch}</span
            >
            {#if $theme$ === name}<span class="check"><Fa icon={faCheck} /></span>{/if}
          </span>
          <span class="block truncate">{themeLabel(name)}</span>
        </button>
      {/each}
    </div>
    <div class="heading fonts">
      <h2 class="settings-item-title text-base">Fonts</h2>
      <div class="language">
        <AppSelect
          id="font-sample-language"
          label="Sample language"
          size="inline"
          options={samples}
          value={$fontSample.value}
          on:change={(event) => ($sampleLanguage = event.detail)}
        >
          <span slot="prefix" class="flex"><Fa icon={faLanguage} /></span>
          <svelte:fragment slot="selected">
            {#if $fontSample.shortLabel}
              <span class="full-label">{$fontSample.label}</span>
              <span class="short-label" lang={$fontSample.value}>{$fontSample.shortLabel}</span>
            {:else}
              {$fontSample.label}
            {/if}
          </svelte:fragment>
        </AppSelect>
      </div>
      {#if browser && 'caches' in window}
        <button
          type="button"
          class="settings-inline-action"
          aria-label="Manage fonts"
          on:click={() => (managingFonts = true)}
          >Manage<span class="full-label"> fonts</span></button
        >
      {/if}
    </div>
    <div class="selectors">
      <ReaderFontSelect bind:value={$fontFamilyGroupOne$} />
      <ReaderFontSelect secondary bind:value={$fontFamilyGroupTwo$} />
    </div>
  </div>
  <SettingsReadingSample theme={current} />
</section>

{#if editing !== undefined}
  <SettingsCustomTheme selectedTheme={editing} on:close={() => (editing = undefined)} />
{/if}
{#if managingFonts}
  <SettingsUserFontDialog on:close={() => (managingFonts = false)} />
{/if}

<style>
  .appearance {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
    gap: 1.5rem;
  }
  .controls {
    min-width: 0;
  }
  .heading {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    min-height: 2.25rem;
  }
  h2 {
    margin-right: auto;
  }
  .heading button {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
  }
  .themes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(4rem, 100%), 1fr));
    gap: 0.6rem;
    padding: 0.375rem 0.125rem 0.125rem;
  }
  .themes button {
    min-width: 0;
    font-size: 0.8125rem;
    color: var(--app-chrome-muted);
    border-radius: 0.5rem;
  }
  .swatch {
    position: relative;
    display: grid;
    place-items: center;
    border: 1px solid var(--app-surface-border);
    border-radius: 0.5rem;
    margin-bottom: 0.375rem;
    height: 2.75rem;
    font-size: 1.25rem;
    font-weight: 400;
  }
  .check {
    position: absolute;
    top: 0.25rem;
    right: 0.25rem;
    font-size: 0.65rem;
  }
  .themes button[aria-pressed='true'] {
    color: var(--font-color);
    font-weight: 650;
  }
  .themes button[aria-pressed='true'] .swatch {
    outline: 2px solid var(--font-color);
    outline-offset: 2px;
  }
  .themes button:hover .swatch {
    border-color: var(--font-color);
  }
  .short-label {
    display: none;
  }
  .fonts {
    flex-wrap: nowrap;
    border-top: 1px solid var(--app-surface-border);
    margin-top: 0.875rem;
    padding-top: 0.625rem;
  }
  .fonts button {
    flex: none;
    gap: 0.2rem;
  }
  .fonts h2 {
    margin-right: 0.625rem;
  }
  .language {
    min-width: 0;
    max-width: 14rem;
    margin-right: auto;
  }
  .selectors {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
    margin-top: 0.25rem;
  }
  @media (max-width: 54rem) {
    .appearance {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.75rem;
    }
    .themes {
      grid-template-columns: repeat(auto-fit, minmax(3.5rem, 1fr));
    }
  }
  @media (max-width: 30rem) {
    .full-label {
      display: none;
    }
    .short-label {
      display: inline;
    }
  }
  @media (max-width: 26rem) {
    .selectors {
      grid-template-columns: minmax(0, 1fr);
    }
    .heading button {
      padding-inline: 0.375rem;
    }
  }
</style>
