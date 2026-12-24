<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  const dispatch = createEventDispatcher<{ change: string }>();
  export let label: string;
  export let value: string;

  function parse(color: string) {
    if (/^#[0-9a-f]{6}$/i.test(color)) return { hex: color, opacity: 100 };
    const [r, g, b, alpha = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
    const hex = [r, g, b].map((channel) => (channel || 0).toString(16).padStart(2, '0')).join('');
    return { hex: '#' + hex, opacity: Number((alpha * 100).toFixed(6)) };
  }

  $: color = parse(value);

  function update(hex: string, opacity: number) {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    dispatch('change', `rgba(${rgb.join(', ')}, ${opacity / 100})`);
  }
</script>

<div class="color">
  <span>{label}</span>
  <div class="field">
    <input
      type="color"
      aria-label={label + ' color'}
      value={color.hex}
      on:input={(event) => update(event.currentTarget.value, color.opacity)}
    />
    <input
      type="text"
      aria-label={label + ' hex'}
      value={color.hex}
      spellcheck="false"
      pattern={'#?[a-fA-F0-9]{6}'}
      required
      title="Enter six hex digits"
      on:input={(event) => {
        const input = event.currentTarget;
        if (input.validity.valid) update('#' + input.value.replace('#', ''), color.opacity);
      }}
    />
  </div>
  <label class="field">
    <input
      type="number"
      aria-label={label + ' opacity'}
      required
      min="0"
      max="100"
      step="any"
      value={color.opacity}
      on:input={(event) => {
        if (event.currentTarget.validity.valid)
          update(color.hex, event.currentTarget.valueAsNumber);
      }}
    />%
  </label>
</div>

<style>
  .color {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 8rem 5.25rem;
    align-items: center;
    gap: 0.625rem;
    font-size: 0.875rem;
  }
  .field {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.375rem 0.5rem;
    border: 1px solid var(--app-surface-border);
    border-radius: 0.5rem;
    background: var(--background-color);
    font-variant-numeric: tabular-nums;
  }
  .field:focus-within {
    box-shadow: var(--app-focus-ring);
  }
  .field input {
    padding: 0;
    border: 0;
    box-shadow: none;
    line-height: 1.5;
    min-width: 0;
    width: 100%;
    background: transparent;
    color: inherit;
    outline: none;
  }
  .field input[type='color'] {
    flex: none;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.375rem;
    border: 1px solid var(--app-surface-border);
    overflow: hidden;
    cursor: pointer;
    padding: 0;
  }
  input[type='color']::-webkit-color-swatch-wrapper {
    padding: 0;
  }
  input[type='color']::-webkit-color-swatch {
    border: none;
  }
  input[type='color']::-moz-color-swatch {
    border: none;
  }
  input[type='text'] {
    font-family: monospace;
    text-transform: uppercase;
  }
  input[type='number'] {
    text-align: right;
    height: 1.5rem;
    appearance: textfield;
  }
  input[type='number']::-webkit-inner-spin-button {
    appearance: none;
  }
  .field input:invalid {
    color: var(--app-danger);
  }
  @media (max-width: 27rem) {
    .color {
      grid-template-columns: minmax(0, 1fr) 5.5rem;
      gap: 0.25rem 0.5rem;
    }
    .color > span {
      grid-column: 1 / -1;
    }
    input {
      font-size: 1rem;
    }
  }
</style>
