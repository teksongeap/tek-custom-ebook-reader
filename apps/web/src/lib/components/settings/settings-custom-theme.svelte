<script lang="ts">
  import AppSelect from '$lib/components/app-select.svelte';
  import Modal from '../modal.svelte';
  import SettingsCustomThemeInput from './settings-custom-theme-input.svelte';
  import SettingsReadingSample from './settings-reading-sample.svelte';
  import { customThemes$, theme$ } from '$lib/data/store';
  import { availableThemes, themeLabel } from '$lib/data/theme-option';

  export let selectedTheme = '';
  let modal: Modal;
  let confirmDelete = false;
  const themes = new Map([...availableThemes, ...Object.entries($customThemes$)]);
  let base = selectedTheme || $theme$;
  let name = selectedTheme;

  function copyColors(id: string) {
    return { ...availableThemes.get('light-theme')!, ...themes.get(id) };
  }

  const mainColors = [
    ['backgroundColor', 'Background'],
    ['fontColor', 'Text']
  ] as const;
  const moreColors = [
    ['selectionBackgroundColor', 'Selection'],
    ['selectionFontColor', 'Selected text'],
    ['hintFuriganaFontColor', 'Furigana hint'],
    ['hintFuriganaShadowColor', 'Furigana shadow'],
    ['tooltipTextFontColor', 'Footer']
  ] as const;
  let draft = copyColors(base);
  $: cleanName = name.trim();
  $: duplicate =
    cleanName !== selectedTheme &&
    (themes.has(cleanName) ||
      [...availableThemes.keys()].some(
        (id) => themeLabel(id).toLowerCase() === cleanName.toLowerCase()
      ));

  function remove() {
    const remaining = { ...$customThemes$ };
    delete remaining[selectedTheme];
    if ($theme$ === selectedTheme) $theme$ = 'light-theme';
    $customThemes$ = remaining;
    modal.close();
  }

  function save() {
    if (!cleanName || duplicate) return;
    const next = { ...$customThemes$, [cleanName]: { ...draft } };
    if (selectedTheme && selectedTheme !== cleanName) delete next[selectedTheme];
    $customThemes$ = next;
    $theme$ = cleanName;
    modal.close();
  }
</script>

<Modal
  id="theme-editor"
  title={selectedTheme ? 'Edit theme' : 'New theme'}
  width="32rem"
  bind:this={modal}
  on:close
>
  <form id="theme-form" on:submit|preventDefault={save}>
    <div class="name-fields">
      <label
        >Theme name
        <input
          class="settings-input"
          type="text"
          data-modal-autofocus
          placeholder="e.g. Evening"
          bind:value={name}
          required
          aria-invalid={duplicate}
        />
      </label>
      <div class="grid gap-1.5">
        <label for="theme-base">Start from</label>
        <AppSelect
          id="theme-base"
          label="Start from"
          bind:value={base}
          options={[...themes.keys()].map((value) => ({ value, label: themeLabel(value) }))}
          on:change={(e) => (draft = copyColors(e.detail))}
        />
      </div>
    </div>
    {#if duplicate}<p class="danger" role="alert">That theme name is already in use.</p>{/if}
    <SettingsReadingSample theme={draft} editing />
    <div class="colors">
      {#each mainColors as [key, label]}
        <SettingsCustomThemeInput
          {label}
          value={draft[key]}
          on:change={({ detail }) => (draft = { ...draft, [key]: detail })}
        />
      {/each}
    </div>
    <details>
      <summary>More colors</summary>
      <div class="colors">
        {#each moreColors as [key, label]}
          <SettingsCustomThemeInput
            {label}
            value={draft[key]}
            on:change={({ detail }) => (draft = { ...draft, [key]: detail })}
          />
        {/each}
      </div>
    </details>
  </form>
  <svelte:fragment slot="footer">
    {#if confirmDelete}
      <span class="mr-auto text-sm">Delete this theme?</span>
      <button type="button" class="app-button" on:click={() => (confirmDelete = false)}>Keep</button
      >
      <button type="button" class="app-button danger" on:click={remove}>Delete</button>
    {:else}
      {#if selectedTheme}
        <button type="button" class="danger mr-auto text-sm" on:click={() => (confirmDelete = true)}
          >Delete theme</button
        >
      {/if}
      <button type="button" class="app-button" on:click={() => modal.close()}>Cancel</button>
      <button
        class="app-button app-button--primary"
        type="submit"
        form="theme-form"
        disabled={!cleanName || duplicate}>Save theme</button
      >
    {/if}
  </svelte:fragment>
</Modal>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
    font-size: 0.875rem;
  }
  .name-fields {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: 0.75rem;
  }
  .settings-input {
    display: block;
    margin-top: 0.375rem;
    height: 2.625rem;
  }
  .colors {
    display: grid;
    gap: 0.625rem;
  }
  summary {
    cursor: pointer;
    padding: 0.25rem 0;
    font-weight: 600;
  }
  details .colors {
    margin-top: 0.625rem;
  }
  .danger {
    color: var(--app-danger);
  }
  @media (max-width: 27rem) {
    .name-fields {
      grid-template-columns: minmax(0, 1fr);
    }
    .settings-input {
      font-size: 1rem;
    }
    button.app-button {
      font-size: 0.875rem;
      padding-inline: 0.625rem;
    }
  }
</style>
