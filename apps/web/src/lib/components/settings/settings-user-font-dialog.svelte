<script lang="ts">
  import Modal from '../modal.svelte';
  import SettingsUserFontAdd from './settings-user-font-add.svelte';
  import {
    isUserFont,
    primaryFonts,
    secondaryFonts,
    userFontsCacheName,
    type UserFont
  } from '$lib/data/fonts';
  import { fontFamilyGroupOne$, fontFamilyGroupTwo$, userFonts$ } from '$lib/data/store';
  import { faTrashCan } from '@fortawesome/free-solid-svg-icons';
  import { onMount } from 'svelte';
  import Fa from 'svelte-fa';

  let modal: Modal;
  let busy = false;
  let file: File | undefined;
  let removing: UserFont | undefined;
  let fontCache: Cache | undefined;
  let error = '';

  onMount(async () => {
    try {
      const cache = await caches.open(userFontsCacheName);
      const paths = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
      const stored = $userFonts$.filter((font) => isUserFont(font) && paths.has(font.path));
      if (stored.length !== $userFonts$.length) $userFonts$ = stored;
      fontCache = cache;
    } catch {
      error = 'Font storage is unavailable. Check your browser’s site storage permissions.';
    }
  });

  async function removeFont(font: UserFont) {
    if (!fontCache || busy) return;
    busy = true;
    error = '';
    try {
      await fontCache.delete(font.path);
      $userFonts$ = $userFonts$.filter((existing) => existing.path !== font.path);
      if (font.name === $fontFamilyGroupOne$) $fontFamilyGroupOne$ = primaryFonts[0];
      if (font.name === $fontFamilyGroupTwo$) $fontFamilyGroupTwo$ = secondaryFonts[0];
      removing = undefined;
    } catch {
      error = 'Could not remove the font. Try again.';
    } finally {
      busy = false;
    }
  }
</script>

<Modal
  id="font-library"
  title={file ? 'Add font' : 'Manage fonts'}
  width="31rem"
  bind:this={modal}
  beforeClose={() => !busy}
  on:close
>
  {#if fontCache}
    <SettingsUserFontAdd {fontCache} bind:busy bind:file />
    {#if !file}
      {#if $userFonts$.length}
        <h3>My fonts</h3>
        {#each $userFonts$ as font (font.path)}
          <div class="font-row">
            <div class="min-w-0 flex-1">
              <div class="truncate font-semibold" title={font.name}>{font.name}</div>
              <div class="filename truncate" title={font.fileName}>{font.fileName}</div>
            </div>
            {#if removing === font}
              <div class="confirm">
                <span>Remove this font?</span>
                <button
                  class="settings-inline-action"
                  type="button"
                  disabled={busy}
                  on:click={() => (removing = undefined)}>Keep</button
                >
                <button
                  class="settings-inline-action danger"
                  type="button"
                  disabled={busy}
                  on:click={() => removeFont(font)}>Remove</button
                >
              </div>
            {:else}
              <div class="roles">
                <button
                  type="button"
                  aria-pressed={$fontFamilyGroupOne$ === font.name}
                  aria-label={`Use ${font.name} as primary font`}
                  on:click={() => ($fontFamilyGroupOne$ = font.name)}>Primary</button
                >
                <button
                  type="button"
                  aria-pressed={$fontFamilyGroupTwo$ === font.name}
                  aria-label={`Use ${font.name} as secondary font`}
                  on:click={() => ($fontFamilyGroupTwo$ = font.name)}>Secondary</button
                >
              </div>
              <button
                type="button"
                class="settings-icon-action"
                disabled={busy}
                aria-label={`Remove ${font.name}`}
                on:click={() => (removing = font)}><Fa icon={faTrashCan} /></button
              >
            {/if}
          </div>
        {/each}
      {:else}
        <p class="note">
          Fonts you add here are saved in this browser and available in every book.
        </p>
      {/if}
    {/if}
  {:else if !error}
    <p role="status">Loading fonts…</p>
  {/if}
  {#if error}<p class="danger mt-2" role="alert">{error}</p>{/if}
  <svelte:fragment slot="footer">
    {#if !file}
      <button type="button" class="app-button" disabled={busy} on:click={() => modal.close()}
        >Done</button
      >
    {/if}
  </svelte:fragment>
</Modal>

<style>
  h3,
  .note {
    margin-top: 1.25rem;
    font-size: 0.875rem;
  }
  h3 {
    font-weight: 600;
  }
  .note,
  .filename {
    color: var(--app-chrome-muted);
  }
  .font-row,
  .confirm,
  .roles {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.875rem;
  }
  .font-row {
    padding: 0.75rem 0;
    border-bottom: 1px solid var(--app-surface-border);
  }
  .confirm {
    margin-left: auto;
    flex-wrap: wrap;
  }
  .roles button {
    padding: 0.375rem 0.5rem;
    border-radius: 0.375rem;
    border: 1px solid var(--app-surface-border);
  }
  .roles button[aria-pressed='true'] {
    background: var(--font-color);
    color: var(--background-color);
  }
  .roles button:hover {
    border-color: currentColor;
  }
  .filename {
    font-size: 0.75rem;
  }
  .danger,
  .settings-icon-action:hover {
    color: var(--app-danger);
  }
  @media (max-width: 30rem) {
    .font-row {
      flex-wrap: wrap;
    }
    .font-row > div:first-child {
      flex-basis: 100%;
    }
    .settings-icon-action {
      margin-left: auto;
    }
    .confirm {
      margin-left: 0;
    }
  }
</style>
