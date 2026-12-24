<script lang="ts">
  import { tick } from 'svelte';
  import AppSelect from '../app-select.svelte';
  import FontCoverage from '../font-coverage.svelte';
  import { LocalFont, primaryFonts, secondaryFonts } from '$lib/data/fonts';
  import { userFonts$ } from '$lib/data/store';
  import { getReaderFontFamilyCssValue } from '$lib/functions/reader-typography';

  export let value: string;
  export let secondary = false;
  export let compact = false;

  let picker: AppSelect<string>;
  let nameField: HTMLInputElement | undefined;
  $: label = secondary ? 'Secondary font' : compact ? 'Font' : 'Primary font';
  $: id = `${compact ? 'reader' : 'settings'}-${secondary ? 'secondary' : 'primary'}-font`;
  $: role = secondary ? ('secondary' as const) : ('primary' as const);
  $: description = id + '-coverage';
  $: fonts = secondary ? secondaryFonts : primaryFonts;
  $: library = [...fonts, ...$userFonts$.map((font) => font.name)];
  $: known = library.includes(value);
  $: names = known || !value ? library : [...library, value];

  $: options = [
    ...names.map((name, index) => ({
      label: name,
      value: name,
      group:
        index === fonts.length && $userFonts$.length
          ? 'My fonts'
          : index === library.length
            ? 'Installed'
            : undefined,
      defer: index >= fonts.length && index < library.length
    })),
    { label: 'System font…', value: '', action: editName }
  ];
  $: editing = !known;

  async function editName() {
    editing = true;
    await tick();
    nameField?.focus();
    nameField?.select();
  }

  function specimen(name: string, index: number) {
    if (index >= fonts.length || name === LocalFont.SERIF || name === LocalFont.SANSSERIF) {
      return getReaderFontFamilyCssValue(name);
    }
    return `"Specimen ${name}"`;
  }

  function commit(input: HTMLInputElement) {
    const name = input.value.trim();
    if (name) value = name;
    input.value = name || (known ? '' : value);
    editing = !library.includes(value);
  }
</script>

<div class="picker" class:compact>
  <div class="field">
    <label for={id}>{label}</label>

    <AppSelect
      describedBy={description}
      bind:this={picker}
      {id}
      {label}
      bind:value
      {options}
      size={compact ? 'compact' : 'normal'}
      on:change={() => (editing = !library.includes(value))}
    >
      <span slot="selected" style:font-family={getReaderFontFamilyCssValue(value, fonts[0])}
        >{value || fonts[0]}</span
      >
      <svelte:fragment slot="option" let:option let:index let:deferred>
        {#if option.action}
          {option.label}
        {:else}
          <span class="specimen" style:--typeface={specimen(option.label, index)}>
            <span class="truncate">{option.label}</span>
            {#if !deferred}
              <FontCoverage name={option.label} {role} menu id={description + '-' + index} />
            {/if}
          </span>
        {/if}
      </svelte:fragment>
    </AppSelect>
  </div>
  <FontCoverage name={value || fonts[0]} {role} id={description} />
  {#if editing}
    <label class="field">
      {label} name
      <input
        bind:this={nameField}
        type="text"
        placeholder="Installed font name"
        value={known ? '' : value}
        on:change={(event) => commit(event.currentTarget)}
        on:keydown={(event) => {
          if (event.key === 'Enter' && !event.isComposing) event.currentTarget.blur();
          if (event.key === 'Escape') {
            event.preventDefault();
            event.currentTarget.value = known ? '' : value;
            editing = !known;
            picker.focus();
          }
        }}
      />
    </label>
  {/if}
</div>

<style lang="scss">
  // Only the font's name and sample words. See scripts/generate-font-previews.py.
  @each $name,
    $file
      in (
        'Noto Serif JP': 'NotoSerifJP-Regular',
        'Noto Sans JP': 'NotoSansJP-Regular',
        'KZ UDMincho': 'KZUDMincho-Regular',
        'KZ UDGothic': 'KZUDGothic-Regular',
        'Genei Koburi Mincho v5': 'GeneiKoburi-Regular',
        'Shippori Mincho': 'ShipporiMincho-Regular',
        'Klee One': 'KleeOne-Regular',
        'Klee One SemiBold': 'KleeOne-SemiBold'
      )
  {
    @font-face {
      font-family: 'Specimen #{$name}';
      src: url('$lib/assets/fonts/previews/#{$file}.woff2') format('woff2');
      font-display: swap;
    }
  }

  .picker {
    min-width: 0;
    font-size: 0.875rem;
  }
  .field {
    display: grid;
    gap: 0.375rem;
    grid-template-columns: minmax(0, 1fr);
  }
  label.field {
    margin-top: 0.625rem;
  }
  .compact .field {
    display: flex;
    gap: 0.25rem;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
  }
  input {
    min-width: 0;
    min-height: 2.625rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid color-mix(in srgb, var(--font-color) 18%, transparent);
    border-radius: 0.55rem;
    background: var(--background-color);
    color: var(--font-color);
    font-size: 1rem;
  }
  input:focus-visible {
    outline: 2px solid var(--app-accent);
    outline-offset: 2px;
  }
  .compact input {
    width: min(12rem, 100%);
    min-height: 2.375rem;
    font-size: 0.9375rem;
  }

  .specimen {
    display: flex;
    align-items: center;
    min-width: 0;
    gap: 0.5rem;
    flex: 1;
    font-family: var(--typeface);
  }
  :global([data-defer]) .specimen {
    font-family: inherit;
  }
  @media (max-width: 640px) {
    .compact input {
      min-height: 2.75rem;
      font-size: 1rem;
    }
  }
</style>
