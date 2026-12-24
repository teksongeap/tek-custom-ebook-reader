<script lang="ts">
  import { menuScroll } from '$lib/functions/menu-scroll';
  import {
    faChevronLeft,
    faChevronRight,
    faChartSimple,
    faPlay,
    faRotateLeft,
    faXmark,
    faSnowflake,
    faLocationCrosshairs
  } from '@fortawesome/free-solid-svg-icons';
  import type { TrackingHistory } from '$lib/components/book-reader/book-reading-tracker/book-reading-tracker';
  import {
    getChapterData,
    type SectionWithProgress
  } from '$lib/components/book-reader/book-toc/book-toc';
  import type { BooksDbStatistic } from '$lib/data/database/books-db/versions/books-db';
  import type { ReadingGoal } from '$lib/data/reading-goal';
  import { lastBlurredTrackerItems$, skipKeyDownListener$ } from '$lib/data/store';
  import { toTimeString } from '$lib/functions/statistic-util';
  import { caluclatePercentage } from '$lib/functions/utils';
  import { createEventDispatcher, onMount } from 'svelte';
  import Fa from 'svelte-fa';

  export let readerSurfaceStyle: string;
  export let actionInProgress: boolean;
  export let hadError: boolean;
  export let currentReadingGoal: ReadingGoal | undefined;
  export let currentTimeGoal: number;
  export let currentCharacterGoal: number;
  export let currentReadingGoalStart: string;
  export let currentReadingGoalEnd: string;
  export let remainingTimeInReadingGoalWindow: string;
  export let wasTrackerPaused: boolean;
  export let canSaveStatistics: boolean;
  export let timeToFinishBook: string;
  export let sectionData: SectionWithProgress[];
  export let exploredCharCount: number;
  export let lastExploredCharCount: number;
  export let previousLastExploredCharCount: number;
  export let frozenPosition: number;
  export let trackingHistory: TrackingHistory[];
  export let sessionStatistics: BooksDbStatistic;
  export let todaysStatistics: BooksDbStatistic;
  export let allTimeStatistics: BooksDbStatistic;
  export let bookCompletionStatistics:
    | Omit<BooksDbStatistic, 'title' | 'lastStatisticModified'>
    | undefined;
  export let autoScrollerStatistics: BooksDbStatistic | undefined;
  export let bookStartDate: string;

  const dispatch = createEventDispatcher<{
    trackerMenuClosed: 'resume' | 'pause' | undefined;
    updateCurrentLocation: void;
    freezeCurrentLocation: void;
    saveStatistics: void;
    revertStatistic: TrackingHistory;
  }>();

  let dialog: HTMLDialogElement;
  const trackingItemsPerPage = 15;
  // A single quick page turn can otherwise project an entire book in seconds.
  const estimateWarmupSeconds = 30;
  $: earlyPace = sessionStatistics.readingTime < estimateWarmupSeconds;
  let trackingHistoryIndex = 0;

  $: totals = [
    { label: 'Today', stats: todaysStatistics },
    { label: 'All time', stats: allTimeStatistics },
    ...(bookCompletionStatistics ? [{ label: 'At finish', stats: bookCompletionStatistics }] : []),
    ...(autoScrollerStatistics ? [{ label: 'Auto-scroll', stats: autoScrollerStatistics }] : [])
  ];

  $: chapterEstimate = getChapterEstimate(
    sectionData,
    exploredCharCount,
    sessionStatistics.lastReadingSpeed
  );
  $: estimates = [
    { key: 'finishChapterETA', label: 'Chapter', value: chapterEstimate },
    { key: 'finishETA', label: 'Book', value: timeToFinishBook }
  ].filter((item) => item.value && item.value !== 'N/A');

  $: goals = [
    {
      label: 'Time',
      value: currentTimeGoal,
      target: currentReadingGoal?.timeGoal || 0,
      format: toTimeString
    },
    {
      label: 'Characters',
      value: currentCharacterGoal,
      target: currentReadingGoal?.characterGoal || 0,
      format: (n: number) => n.toLocaleString()
    }
  ].filter((goal) => goal.target > 0);

  function getChapterEstimate(sections: SectionWithProgress[], position: number, speed: number) {
    if (!sections?.length || !speed) return '';
    const [chapters, index] = getChapterData(sections);
    const chapter = chapters[index];
    if (!chapter || chapter.characters == null || chapter.startCharacter == null) return '';
    const remaining = Math.max(0, chapter.startCharacter + chapter.characters - position);
    return toTimeString(Math.floor((remaining * 3600) / speed));
  }

  $: currentTrackingHistoryIndex = Math.max(0, trackingHistoryIndex * trackingItemsPerPage);

  $: trackingHistoryItems = trackingHistory.slice(
    currentTrackingHistoryIndex,
    currentTrackingHistoryIndex + trackingItemsPerPage
  );

  $: hasNextPage = trackingHistory.length > currentTrackingHistoryIndex + trackingItemsPerPage;

  onMount(() => {
    const previousSkip = $skipKeyDownListener$;
    $skipKeyDownListener$ = true;
    dialog.showModal();
    const dismissOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog) dispatch('trackerMenuClosed');
    };
    dialog.addEventListener('click', dismissOnBackdrop);
    return () => {
      dialog.removeEventListener('click', dismissOnBackdrop);
      dialog.close();
      $skipKeyDownListener$ = previousSkip;
    };
  });

  $: metric = makeMetricFormatter($lastBlurredTrackerItems$);

  function makeMetricFormatter(hidden: Set<string>) {
    return (key: string, value: string) => (hidden.has(key) ? '•••' : value);
  }

  function handleBlurredKey(dataKey: string) {
    if (window.getSelection()?.toString().trim()) {
      return;
    }

    if ($lastBlurredTrackerItems$.has(dataKey)) {
      $lastBlurredTrackerItems$.delete(dataKey);
    } else {
      $lastBlurredTrackerItems$.add(dataKey);
    }

    $lastBlurredTrackerItems$ = new Set([...$lastBlurredTrackerItems$]);
  }
</script>

<dialog
  bind:this={dialog}
  class="reader-side-panel-shell writing-horizontal-tb"
  style={readerSurfaceStyle}
  aria-labelledby="tracker-title"
  on:cancel|preventDefault={() => dispatch('trackerMenuClosed')}
>
  <div class="panel">
    <header>
      <Fa icon={faChartSimple} />
      <h2 id="tracker-title">Reading tracker</h2>
      {#if actionInProgress}<span role="status">Saving…</span>{/if}
      <button
        class="icon"
        type="button"
        aria-label="Close reading tracker"
        data-sound="none"
        on:click={() => dispatch('trackerMenuClosed')}><Fa icon={faXmark} /></button
      >
    </header>
    <div class="scroll" use:menuScroll>
      {#if hadError || canSaveStatistics}
        <div class="notice" role="status">
          {hadError ? 'Couldn’t save this session.' : 'Unsaved changes'}
          {#if canSaveStatistics}
            <button class="secondary" on:click={() => dispatch('saveStatistics')}
              >{hadError ? 'Retry' : 'Save'}</button
            >
          {/if}
        </div>
      {/if}
      <section>
        <h3>This session</h3>
        <div class="timer-row">
          <button
            class="timer"
            on:click={() => handleBlurredKey('readingTime')}
            title="Show or hide reading time"
            aria-label={`Reading time ${metric('readingTime', toTimeString(sessionStatistics.readingTime))}. Toggle visibility`}
          >
            {metric('readingTime', toTimeString(sessionStatistics.readingTime))}
          </button>
          <button
            class="primary"
            data-sound="none"
            on:click={() => dispatch('trackerMenuClosed', 'resume')}
          >
            <Fa icon={faPlay} />
            {sessionStatistics.readingTime || !wasTrackerPaused
              ? 'Resume tracking'
              : 'Start tracking'}
          </button>
        </div>
        {#if !wasTrackerPaused}
          <div class="notice">
            Tracking resumes when you close this panel.
            <button
              class="secondary"
              data-sound="none"
              on:click={() => dispatch('trackerMenuClosed', 'pause')}>Keep paused</button
            >
          </div>
        {/if}
        {#if frozenPosition >= 0}
          <div class="notice">
            Tracking is frozen at character {frozenPosition.toLocaleString()}.
            <button class="secondary" on:click={() => dispatch('freezeCurrentLocation')}
              >Unfreeze</button
            >
          </div>
        {/if}
        <div class="metrics">
          <button
            title="Show or hide characters read"
            on:click={() => handleBlurredKey('charactersRead')}
          >
            <span>Characters read</span>
            <strong
              >{metric('charactersRead', sessionStatistics.charactersRead.toLocaleString())}</strong
            >
          </button>
          <button
            title="Show or hide reading speed"
            on:click={() => handleBlurredKey('lastReadingSpeed')}
          >
            <span>Characters per hour</span>
            <strong
              >{metric(
                'lastReadingSpeed',
                sessionStatistics.lastReadingSpeed
                  ? sessionStatistics.lastReadingSpeed.toLocaleString()
                  : '—'
              )}</strong
            >
          </button>
        </div>
        {#if earlyPace && sessionStatistics.lastReadingSpeed}
          <p>
            Speed is an early estimate. Time left appears after {estimateWarmupSeconds} seconds of reading.
          </p>
        {:else if estimates.length}
          <h4>Estimated time left</h4>
          {#each estimates as item}
            <button
              class="pair"
              title="Show or hide estimate"
              on:click={() => handleBlurredKey(item.key)}
            >
              <span>{item.label}</span>
              {metric(item.key, item.value)}
            </button>
          {/each}
        {:else}
          <p>Turn a page while tracking to measure your reading speed.</p>
        {/if}
      </section>

      {#if goals.length}
        <section>
          <h3>Reading goal</h3>
          <p>
            {currentReadingGoalStart}{#if currentReadingGoalEnd && currentReadingGoalStart !== currentReadingGoalEnd}
              – {currentReadingGoalEnd}{/if} · {remainingTimeInReadingGoalWindow} left
          </p>
          {#each goals as goal}
            {@const percent = caluclatePercentage(goal.value, goal.target)}
            <div class="pair">
              <span>{goal.label}</span>
              {goal.format(goal.value)} / {goal.format(goal.target)} · {percent}%
            </div>
            <progress aria-label={goal.label} value={Math.min(100, percent)} max="100"></progress>
          {/each}
        </section>
      {/if}

      <section>
        <h3>Book totals</h3>
        <table>
          <thead
            ><tr
              ><th scope="col">Period</th><th scope="col">Time</th><th scope="col">Characters</th
              ><th scope="col">Chars/h</th></tr
            ></thead
          >
          <tbody>
            {#each totals as { label, stats }}
              <tr>
                <th scope="row">{label}</th>
                <td>{metric('readingTime', toTimeString(stats.readingTime))}</td>
                <td>{metric('charactersRead', stats.charactersRead.toLocaleString())}</td>
                <td
                  >{metric(
                    'lastReadingSpeed',
                    stats.lastReadingSpeed ? stats.lastReadingSpeed.toLocaleString() : '—'
                  )}</td
                >
              </tr>
            {/each}
          </tbody>
        </table>
        <p>
          Started {bookStartDate}{#if bookCompletionStatistics}
            · Finished {bookCompletionStatistics.dateKey}{/if}
        </p>
      </section>

      <details>
        <summary>Tracking position</summary>
        <div class="pair"><span>Current</span>{lastExploredCharCount.toLocaleString()}</div>
        <div class="pair">
          <span>Previous</span>{previousLastExploredCharCount.toLocaleString()}
        </div>
        {#if frozenPosition >= 0}
          <div class="pair"><span>Frozen</span>{frozenPosition.toLocaleString()}</div>
        {/if}
        <p>
          Freeze your position to look back without counting reread pages. Tracking continues when
          you return to this point.
        </p>
        <div class="tools">
          <button
            class="secondary"
            disabled={frozenPosition >= 0 || exploredCharCount === lastExploredCharCount}
            on:click={() => dispatch('updateCurrentLocation')}
            ><Fa icon={faLocationCrosshairs} /> Update position</button
          >
          <button class="secondary" on:click={() => dispatch('freezeCurrentLocation')}
            ><Fa icon={faSnowflake} />
            {frozenPosition >= 0 ? 'Unfreeze' : 'Freeze position'}</button
          >
        </div>
      </details>

      {#if trackingHistoryItems.length}
        <details>
          <summary>Recent history</summary>
          <table>
            <thead><tr><th>Recorded</th><th>Seconds</th><th>Chars</th><th>Undo</th></tr></thead>
            <tbody>
              {#each trackingHistoryItems as item (item.id)}
                <tr>
                  <td
                    >{item.dateTimeKey}{#if !item.saved}
                      · Unsaved{/if}</td
                  >
                  <td>{item.timeDiff}</td>
                  <td>{item.characterDiff}</td>
                  <td
                    ><button
                      class="icon"
                      disabled={actionInProgress}
                      title="Revert entry"
                      aria-label={`Revert entry at ${item.dateTimeKey}`}
                      on:click={() => dispatch('revertStatistic', item)}
                      ><Fa icon={faRotateLeft} /></button
                    ></td
                  >
                </tr>
              {/each}
            </tbody>
          </table>
          {#if trackingHistory.length > trackingItemsPerPage}
            <div class="pages">
              <button
                class="icon"
                aria-label="Previous history page"
                disabled={!trackingHistoryIndex}
                on:click={() => trackingHistoryIndex--}><Fa icon={faChevronLeft} /></button
              >
              {trackingHistoryIndex + 1} / {Math.ceil(
                trackingHistory.length / trackingItemsPerPage
              )}
              <button
                class="icon"
                aria-label="Next history page"
                disabled={!hasNextPage}
                on:click={() => trackingHistoryIndex++}><Fa icon={faChevronRight} /></button
              >
            </div>
          {/if}
        </details>
      {/if}
    </div>
  </div>
</dialog>

<style>
  dialog {
    --line: color-mix(in srgb, currentColor 14%, transparent);
    --soft: color-mix(in srgb, currentColor 6%, transparent);
    --muted: color-mix(in srgb, var(--reader-page-text) 72%, var(--reader-page-bg));
    --pad: clamp(1rem, 5vw, 1.75rem);
    position: fixed;
    inset: 0 auto 0 0;
    width: min(100%, 32rem);
    max-width: none;
    height: 100%;
    max-height: none;
    margin: 0;
    padding: 0;
    overflow: hidden;
    font-variant-numeric: tabular-nums;
    line-height: 1.45;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 42%);
    backdrop-filter: blur(3px);
  }
  @media (prefers-reduced-motion: no-preference) {
    dialog[open] {
      animation: enter 160ms ease-out;
    }
    @keyframes enter {
      from {
        transform: translateX(-2rem);
        opacity: 0;
      }
    }
  }
  .panel {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  header,
  .timer-row,
  .pages,
  .notice,
  .tools,
  .pair {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  header {
    border-bottom: 1px solid var(--line);
    padding: calc(0.65rem + env(safe-area-inset-top)) var(--pad) 0.65rem;
  }
  h2 {
    flex: 1;
    font-size: var(--reader-ui-title-font-size);
    font-weight: 650;
  }
  h3,
  summary {
    font-weight: 600;
  }
  h4 {
    font-size: var(--reader-ui-control-font-size);
    font-weight: 600;
    margin-top: 1rem;
  }
  header span {
    font-size: var(--reader-ui-small-font-size);
    color: var(--muted);
  }
  .scroll {
    padding: 0 var(--pad) calc(1.5rem + env(safe-area-inset-bottom));
  }
  section,
  details {
    border-bottom: 1px solid var(--line);
  }
  section {
    padding: 1.3rem 0;
  }
  summary {
    cursor: pointer;
    margin-inline: -0.5rem;
    padding: 1rem 0.5rem;
  }
  summary::marker {
    color: var(--muted);
    font-size: 0.8em;
  }
  details[open] {
    padding-bottom: 1rem;
  }
  p,
  .notice,
  table {
    font-size: var(--reader-ui-small-font-size);
  }
  p {
    margin-top: 0.6rem;
    color: var(--muted);
  }
  .timer-row,
  .notice,
  .pair {
    justify-content: space-between;
  }
  .timer-row,
  .tools {
    flex-wrap: wrap;
    margin-top: 0.6rem;
  }
  .timer {
    font-size: clamp(2rem, 8vw, 2.55rem);
    line-height: 1.2;
    font-weight: 550;
    letter-spacing: -0.045em;
  }
  .primary,
  .secondary,
  .icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    font-weight: 600;
    min-height: 2.65rem;
    font-size: var(--reader-ui-control-font-size);
  }
  .primary,
  .secondary {
    padding: 0.55rem 0.9rem;
  }
  .primary {
    background: var(--reader-page-text);
    color: var(--reader-page-bg);
  }
  .primary:hover {
    opacity: 0.87;
  }
  .secondary {
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .icon {
    width: 2.65rem;
  }
  header .icon {
    margin-right: -0.6rem;
    font-size: 1.2em;
  }
  button,
  summary {
    border-radius: 0.6rem;
  }
  button:not(.primary):enabled:hover,
  summary:hover {
    background: var(--soft);
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  button:focus-visible,
  summary:focus-visible {
    outline: 2px solid var(--reader-page-text);
    outline-offset: 2px;
  }
  .notice {
    margin-top: 1rem;
  }
  .notice button {
    flex-shrink: 0;
  }
  .metrics {
    display: grid;
    grid-template-columns: 1fr 1fr;
    background: var(--soft);
    border-radius: 0.8rem;
    margin-top: 1.2rem;
    padding: 0.4rem;
  }
  .metrics button {
    text-align: left;
    padding: 0.55rem 0.7rem;
    overflow-wrap: anywhere;
  }
  .metrics span,
  thead {
    font-size: var(--reader-ui-small-font-size);
    color: var(--muted);
  }
  strong {
    display: block;
    font-size: 1.25em;
    font-weight: 600;
  }
  .pair {
    width: 100%;
    min-height: 2.25rem;
    flex-wrap: wrap;
    row-gap: 0;
    font-size: var(--reader-ui-control-font-size);
  }
  .pair span {
    color: var(--muted);
  }
  progress {
    display: block;
    width: 100%;
    height: 0.45rem;
    appearance: none;
    border: none;
    border-radius: 1rem;
    overflow: hidden;
    background: var(--line);
    margin-bottom: 0.5rem;
  }
  progress::-webkit-progress-bar {
    background: transparent;
  }
  progress::-webkit-progress-value {
    background: var(--reader-page-text);
  }
  progress::-moz-progress-bar {
    background: var(--reader-page-text);
  }
  table {
    width: 100%;
    margin-top: 0.7rem;
    text-align: right;
  }
  th,
  td {
    font-weight: 500;
    padding: 0.45rem 0.15rem;
    overflow-wrap: anywhere;
  }
  th:first-child,
  td:first-child {
    text-align: left;
  }
  tr + tr,
  tbody {
    border-top: 1px solid var(--line);
  }
  .pages {
    justify-content: center;
  }
  @media (max-width: 420px) {
    .primary {
      width: 100%;
    }
    .metrics button {
      padding-inline: 0.4rem;
    }
    .metrics {
      align-items: end;
    }
    .tools button {
      flex: 1;
    }
    table,
    thead {
      font-size: 0.75rem;
    }
  }
</style>
