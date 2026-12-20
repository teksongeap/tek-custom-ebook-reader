<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import Fa from 'svelte-fa';
  import { faChartSimple, faPause, faPlay, faSnowflake } from '@fortawesome/free-solid-svg-icons';
  import { lastBlurredTrackerItems$ } from '$lib/data/store';
  import { toTimeString } from '$lib/functions/statistic-util';

  export let paused: boolean;
  export let frozen: boolean;
  export let seconds: number;

  const dispatch = createEventDispatcher<{ toggle: void; details: void }>();
  $: label = !paused ? 'Pause tracking' : seconds ? 'Resume tracking' : 'Start tracking';
  $: display = timerLabel(seconds, paused, frozen, $lastBlurredTrackerItems$.has('readingTime'));

  function timerLabel(time: number, isPaused: boolean, isFrozen: boolean, hidden: boolean) {
    if (isFrozen) return 'Frozen';
    if (hidden || (!time && isPaused)) return isPaused ? 'Track' : 'Tracking';
    const elapsed = toTimeString(time);
    return time < 3600 ? elapsed.slice(3) : elapsed;
  }
</script>

<div class="tracker" class:running={!paused && !frozen} role="group" aria-label="Reading tracker">
  <button
    type="button"
    class="play"
    title={label}
    aria-label={label}
    data-sound="none"
    on:click|stopPropagation={() => dispatch('toggle')}
  >
    <Fa icon={paused ? faPlay : faPause} />
    <span>{display}</span>
  </button>
  <button
    type="button"
    aria-label="Open reading tracker"
    aria-haspopup="dialog"
    title={frozen ? 'Reading tracker · Position frozen' : 'Reading tracker'}
    data-sound="none"
    on:click|stopPropagation={() => dispatch('details')}
  >
    <Fa icon={frozen ? faSnowflake : faChartSimple} />
  </button>
</div>

<style>
  .tracker {
    display: flex;
    align-items: center;
    border-radius: 0.6rem;
    color: var(--reader-page-text);
    background: color-mix(in srgb, currentColor 7%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 14%, transparent);
  }
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 2.25rem;
    height: 2.125rem;
    font-size: var(--reader-ui-control-font-size);
    border-radius: 0 0.6rem 0.6rem 0;
  }
  .play {
    gap: 0.5rem;
    padding-inline: 0.7rem;
    font-size: var(--reader-ui-small-font-size);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    border-radius: 0.6rem 0 0 0.6rem;
    box-shadow: inset -1px 0 color-mix(in srgb, currentColor 14%, transparent);
  }
  .running .play {
    background: var(--reader-page-text);
    color: var(--reader-page-bg);
  }
  span {
    min-width: 4.6ch;
  }
  button:hover {
    background: color-mix(in srgb, currentColor 10%, transparent);
  }
  button:focus-visible {
    outline: 2px solid var(--reader-page-text);
    outline-offset: -2px;
  }
  .running .play:focus-visible {
    outline-color: var(--reader-page-bg);
    outline-offset: -4px;
  }
  @media (max-width: 374px) {
    span {
      display: none;
    }
  }
  @media (pointer: coarse) {
    button {
      min-width: 44px;
      height: 44px;
    }
  }
</style>
