<script lang="ts">
  import type { ToggleOption } from '$lib/components/button-toggle-group/toggle-option';
  import Ripple from '$lib/components/ripple.svelte';

  export let options: ToggleOption<any>[];
  export let selectedOptionId: any;
  export let invertColors = false;

  function mapToStyleString(style: Record<string, any> | undefined) {
    if (!style) return '';

    return Object.entries(style)
      .map(([key, value]) => `${key}: ${value}`)
      .join(';');
  }
</script>

<div class="-m-1 flex flex-wrap">
  {#each options as option}
    <div class="flex">
      <button
        type="button"
        title={option.id}
        aria-pressed={option.id === selectedOptionId}
        class="setting-toggle-button m-1 p-2 text-lg"
        class:setting-toggle-button--selected={option.id === selectedOptionId}
        class:setting-toggle-button--selected-inverted={option.id === selectedOptionId &&
          invertColors}
        style={mapToStyleString(option.style)}
        on:click={() => (selectedOptionId = option.id)}
      >
        {option.text}
        <Ripple />
      </button>
    </div>
  {/each}

  <slot />
</div>
