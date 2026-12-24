<script lang="ts">
  import { faArrowUpFromBracket } from '@fortawesome/free-solid-svg-icons';
  import Fa from 'svelte-fa';
  import { onDestroy } from 'svelte';
  import { getUserFontFormat, reservedFontNames } from '$lib/data/fonts';
  import FontCoverage from '../font-coverage.svelte';
  import { fontSample } from '$lib/data/font-sample';
  import { userFonts$ } from '$lib/data/store';

  export let fontCache: Cache;
  export let busy: boolean;
  export let file: File | undefined;

  let picker: HTMLInputElement;
  let dragging = false;
  let loading = false;
  let disposed = false;
  let error = '';
  let preview: FontFace | undefined;
  let name = '';
  $: cleanName = name.trim();
  $: duplicate = [...reservedFontNames, ...$userFonts$.map((font) => font.name)].some(
    (existing) => existing.toLowerCase() === cleanName.toLowerCase()
  );

  function clear() {
    if (preview) document.fonts.delete(preview);
    preview = undefined;
    file = undefined;
    error = '';
    name = '';
  }

  onDestroy(() => {
    disposed = true;
    clear();
  });

  async function choose(files: FileList | null) {
    dragging = false;
    if (busy || loading || !files?.length) return;
    const candidate = files[0];
    if (files.length !== 1 || !getUserFontFormat(candidate.name)) {
      error = 'Choose one WOFF2, WOFF, TTF or OTF file.';
      return;
    }
    if ($userFonts$.some((font) => font.fileName === candidate.name)) {
      error = 'This file is already in your font library.';
      return;
    }
    error = '';
    loading = true;
    try {
      const face = await new FontFace('ReaderUploadPreview', await candidate.arrayBuffer()).load();
      if (disposed) return;
      document.fonts.add(face);
      preview = face;
      file = candidate;
      name = candidate.name
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();
    } catch {
      error = 'This font could not be read. Try another file.';
    } finally {
      loading = false;
    }
  }

  async function save() {
    if (!file || !cleanName || duplicate || busy) return;
    busy = true;
    const path = '/userfonts/' + encodeURIComponent(file.name);
    const font = { name: cleanName, path, fileName: file.name };
    try {
      await fontCache.put(
        path,
        new Response(file, {
          headers: { 'Content-Type': 'font/' + file.name.split('.').pop()?.toLowerCase() }
        })
      );
      $userFonts$ = [...$userFonts$, font];
      clear();
    } catch {
      error = 'Could not save this font. Check browser storage and try again.';
    } finally {
      busy = false;
    }
  }
</script>

{#if file}
  <form on:submit|preventDefault={save}>
    <div class="sample" dir="auto" lang={$fontSample.value}>{$fontSample.opening}</div>
    <FontCoverage name="ReaderUploadPreview" role="upload" />
    <label
      >Font name
      <input
        class="settings-input mt-1"
        type="text"
        bind:value={name}
        disabled={busy}
        required
        aria-invalid={duplicate}
      />
    </label>
    <p class="truncate" title={file.name}>{file.name}</p>
    {#if duplicate}<div role="alert">This name is taken. Choose another name.</div>{/if}
    <div class="flex justify-end gap-2">
      <button class="app-button" type="button" disabled={busy} on:click={clear}>Cancel</button>
      <button
        class="app-button app-button--primary"
        type="submit"
        disabled={busy || !cleanName || duplicate}>{busy ? 'Saving…' : 'Add font'}</button
      >
    </div>
  </form>
{:else}
  <input
    class="hidden"
    bind:this={picker}
    type="file"
    accept=".woff2,.woff,.ttf,.otf"
    on:change={() => {
      void choose(picker.files);
      picker.value = '';
    }}
  />
  <button
    type="button"
    class="drop"
    class:dragging
    disabled={busy || loading}
    on:click={() => picker.click()}
    on:dragover|preventDefault={() => (dragging = true)}
    on:dragleave={() => (dragging = false)}
    on:drop|preventDefault={(e) => choose(e.dataTransfer?.files ?? null)}
  >
    <span class="flex items-center justify-center gap-2 font-semibold"
      ><Fa icon={faArrowUpFromBracket} />{loading ? 'Checking font…' : 'Choose a font file'}</span
    >
    <span class="formats">or drop a WOFF2, WOFF, TTF or OTF file here</span>
  </button>
{/if}
{#if error}<div role="alert" class="mt-2">{error}</div>{/if}

<style>
  .drop,
  .sample {
    width: 100%;
    display: grid;
    gap: 0.5rem;
    padding: 1.5rem 0.75rem;
    text-align: center;
    border: 1px dashed color-mix(in srgb, var(--font-color) 32%, transparent);
    border-radius: 0.625rem;
    background: var(--background-color);
  }
  .drop > span {
    pointer-events: none;
  }
  .drop:hover,
  .drop.dragging,
  .drop:focus-visible {
    background: var(--app-chrome-hover);
    border-color: currentColor;
  }
  .formats,
  p {
    color: var(--app-chrome-muted);
    font-size: 0.8125rem;
  }
  .sample {
    font:
      1.5rem ReaderUploadPreview,
      serif;
    border: 1px solid var(--app-surface-border);
  }
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.625rem;
    font-size: 0.875rem;
  }
  input {
    font-size: 1rem;
  }
  [role='alert'] {
    color: var(--app-danger);
    font-size: 0.875rem;
  }
</style>
