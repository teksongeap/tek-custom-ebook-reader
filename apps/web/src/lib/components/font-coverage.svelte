<script lang="ts">
  import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
  import Fa from 'svelte-fa';
  import { fontSample } from '$lib/data/font-sample';
  import { userFontRulesVersion$ } from '$lib/data/store';
  import { checkFontCoverage, type PreviewRole } from '$lib/functions/font-coverage';

  export let name: string;
  export let role: PreviewRole;
  export let menu = false;
  export let id: string | undefined = undefined;

  $: language = $fontSample.label;
  $: messages = {
    fallback: `Fallback font used for ${language}.`,
    partial: `Some ${language} characters use a fallback font.`,
    unknown: `Could not verify support for the ${language} sample.`
  };
</script>

<span {id} class="contents">
  {#key $userFontRulesVersion$}
    {#await checkFontCoverage(name, $fontSample, role)}
      {#if menu}<span class="sample" aria-hidden="true">…</span>{/if}
    {:then support}
      {#if support === 'full'}
        {#if menu}
          <span class="sample" lang={$fontSample.value} dir="auto" aria-hidden="true"
            >{$fontSample.word}</span
          >
        {/if}
      {:else}
        <span
          class="warning"
          class:menu
          title={messages[support]}
          role={menu ? undefined : 'status'}
        >
          <Fa icon={faTriangleExclamation} />
          {#if menu}
            <span aria-hidden="true"
              >{support === 'partial'
                ? 'Partial'
                : support === 'fallback'
                  ? 'Fallback'
                  : 'Unverified'}</span
            >
            <span class="sr-only">{messages[support]}</span>
          {:else}
            {messages[support]}
          {/if}
        </span>
      {/if}
    {/await}
  {/key}
</span>

<style>
  @font-face {
    font-family: 'Reader Coverage Probe';
    src: url('$lib/assets/fonts/previews/coverage-probe.woff2') format('woff2');
  }
  .sample {
    margin-left: auto;
    font-size: 1.125rem;
    color: var(--app-chrome-muted);
    flex: none;
  }
  .warning {
    display: flex;
    gap: 0.375rem;
    align-items: baseline;
    margin-top: 0.375rem;
    color: var(--app-chrome-text);
    font-size: 0.8125rem;
    line-height: 1.4;
  }
  .warning.menu {
    flex: none;
    margin: 0 0 0 auto;
    align-items: center;
    font-family: system-ui, sans-serif;
    font-size: 0.75rem;
    font-weight: 500;
    padding: 0.2rem 0.45rem;
    border-radius: 0.375rem;
    background: color-mix(in srgb, #da9619 18%, transparent);
  }
</style>
