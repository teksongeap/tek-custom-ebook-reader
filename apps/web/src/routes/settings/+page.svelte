<script lang="ts">
  import { onMount } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import SettingsContent from '$lib/components/settings/settings-content.svelte';
  import SettingsHeader from '$lib/components/settings/settings-header.svelte';
  import {
    database,
    addCharactersOnCompletion$,
    adjustStatisticsAfterIdleTime$,
    annotationHoverDelay$,
    annotationHoverEnabled$,
    autoBookmark$,
    autoBookmarkTime$,
    autoPositionOnResize$,
    autoReplication$,
    avoidPageBreak$,
    cacheStorageData$,
    confirmClose$,
    customFootnoteBacklinkRegexRules$,
    customFootnoteTargetRegexRules$,
    customReadingPointEnabled$,
    disableWheelNavigation$,
    enableReaderWakeLock$,
    enableTapEdgeToFlip$,
    furiganaStyle$,
    hideFurigana$,
    hideSpoilerImage$,
    hoverFocusEnabled$,
    ignorePublisherFontColors$,
    importHTMLFixMode$,
    manualBookmark$,
    keepLocalStatisticsOnDeletion$,
    openTrackerOnCompletion$,
    overwriteBookCompletion$,
    paginationTransitionMode$,
    pauseTrackerOnCustomPointChange$,
    replicationSaveBehavior$,
    restrictImportFixToAnchor$,
    selectionToBookmarkEnabled$,
    showCharacterCounter$,
    preferCharacterRatio$,
    showExternalPlaceholder$,
    startDayHoursForTracker$,
    statisticsEnabled$,
    statisticsMergeMode$,
    swipeThreshold$,
    trackerAutoPause$,
    trackerBackwardSkipThreshold$,
    trackerForwardSkipThreshold$,
    trackerAutostartTime$,
    trackerIdleTime$,
    trackerPopupDetection$,
    trackerSkipThresholdAction$,
    viewMode$,
    readingGoalsMergeMode$,
    hideSpoilerImageMode$
  } from '$lib/data/store';
  import { pagePath } from '$lib/data/env';
  import { storage } from '$lib/data/window/navigator/storage';
  import { formatPageTitle } from '$lib/functions/format-page-title';

  let persistentStorage = false;
  let storageRequestPending = false;
  let storageRequestFailed = false;

  onMount(() => {
    storage
      .persisted()
      .then((granted) => (persistentStorage = granted))
      .catch(() => {
        storageRequestFailed = true;
      });
    setStorageQuota();
  });

  const lastBook$ = database.lastItem$;
  let previousBookPage: string | undefined;
  $: bookPageLink =
    previousBookPage || ($lastBook$?.dataId ? `${pagePath}/b?id=${$lastBook$.dataId}` : undefined);

  let activeSettings = 'Reader';

  let storageQuota = '';

  afterNavigate((navigation) => {
    const { from } = navigation;
    if (from?.url.pathname === `${pagePath}/b`) {
      previousBookPage = `${from.url.pathname}${from.url.search}`;
    }
  });

  async function requestStorage() {
    storageRequestPending = true;
    try {
      persistentStorage = await storage.persist();
      storageRequestFailed = !persistentStorage;
      setStorageQuota();
    } catch {
      storageRequestFailed = true;
    } finally {
      storageRequestPending = false;
    }
  }

  function setStorageQuota() {
    storage
      .estimate()
      .then((storageData) => {
        const { usage, quota } = storageData;

        if (usage === undefined || quota === undefined) {
          return;
        }

        storageQuota = `${Math.round(((usage / quota) * 100 + Number.EPSILON) * 100) / 100} % used`;
      })
      .catch(() => {
        // no-op
      });
  }
</script>

<svelte:head>
  <title>{formatPageTitle('Settings')}</title>
</svelte:head>

<div class="fixed inset-x-0 top-0 z-10">
  <SettingsHeader {bookPageLink} bind:activeSettings />
</div>

<div class="settings-page-container h-full pt-16">
  <div class="max-w-6xl mx-auto">
    <SettingsContent
      {activeSettings}
      {storageQuota}
      bind:blurImage={$hideSpoilerImage$}
      bind:blurImageMode={$hideSpoilerImageMode$}
      bind:hideFurigana={$hideFurigana$}
      bind:furiganaStyle={$furiganaStyle$}
      bind:hoverFocusEnabled={$hoverFocusEnabled$}
      bind:annotationHoverEnabled={$annotationHoverEnabled$}
      bind:annotationHoverDelay={$annotationHoverDelay$}
      bind:enableReaderWakeLock={$enableReaderWakeLock$}
      bind:showCharacterCounter={$showCharacterCounter$}
      bind:preferCharacterRatio={$preferCharacterRatio$}
      viewMode={$viewMode$}
      bind:swipeThreshold={$swipeThreshold$}
      bind:disableWheelNavigation={$disableWheelNavigation$}
      bind:autoPositionOnResize={$autoPositionOnResize$}
      bind:avoidPageBreak={$avoidPageBreak$}
      bind:pauseTrackerOnCustomPointChange={$pauseTrackerOnCustomPointChange$}
      bind:customReadingPointEnabled={$customReadingPointEnabled$}
      bind:selectionToBookmarkEnabled={$selectionToBookmarkEnabled$}
      bind:enableTapEdgeToFlip={$enableTapEdgeToFlip$}
      bind:paginationTransitionMode={$paginationTransitionMode$}
      {persistentStorage}
      {storageRequestPending}
      {storageRequestFailed}
      {requestStorage}
      bind:confirmClose={$confirmClose$}
      bind:manualBookmark={$manualBookmark$}
      bind:autoBookmark={$autoBookmark$}
      bind:autoBookmarkTime={$autoBookmarkTime$}
      bind:importHTMLFixMode={$importHTMLFixMode$}
      bind:ignorePublisherFontColors={$ignorePublisherFontColors$}
      bind:restrictImportFixToAnchor={$restrictImportFixToAnchor$}
      bind:customFootnoteTargetRegexRules={$customFootnoteTargetRegexRules$}
      bind:customFootnoteBacklinkRegexRules={$customFootnoteBacklinkRegexRules$}
      bind:cacheStorageData={$cacheStorageData$}
      bind:replicationSaveBehavior={$replicationSaveBehavior$}
      bind:autoReplication={$autoReplication$}
      bind:showExternalPlaceholder={$showExternalPlaceholder$}
      bind:keepLocalStatisticsOnDeletion={$keepLocalStatisticsOnDeletion$}
      bind:overwriteBookCompletion={$overwriteBookCompletion$}
      bind:startDayHoursForTracker={$startDayHoursForTracker$}
      bind:statisticsMergeMode={$statisticsMergeMode$}
      bind:readingGoalsMergeMode={$readingGoalsMergeMode$}
      bind:statisticsEnabled={$statisticsEnabled$}
      bind:trackerAutoPause={$trackerAutoPause$}
      bind:openTrackerOnCompletion={$openTrackerOnCompletion$}
      bind:addCharactersOnCompletion={$addCharactersOnCompletion$}
      bind:trackerAutoStartTime={$trackerAutostartTime$}
      bind:trackerIdleTime={$trackerIdleTime$}
      bind:trackerForwardSkipThreshold={$trackerForwardSkipThreshold$}
      bind:trackerBackwardSkipThreshold={$trackerBackwardSkipThreshold$}
      bind:trackerSkipThresholdAction={$trackerSkipThresholdAction$}
      bind:trackerPopupDetection={$trackerPopupDetection$}
      bind:adjustStatisticsAfterIdleTime={$adjustStatisticsAfterIdleTime$}
    />
  </div>
</div>
