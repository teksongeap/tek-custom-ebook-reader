<script lang="ts">
  import { menuScroll } from '$lib/functions/menu-scroll';
</script>

<section class="app-dialog flex max-h-[calc(100dvh-2rem)] flex-col p-6">
  <h2 class="weight-medium mb-5 text-xl"><slot name="header" /></h2>
  <div class="-m-1 break-words p-1" use:menuScroll>
    <slot name="content" />
  </div>
  <footer class="flex flex-wrap items-center justify-end pt-5">
    <slot name="footer" />
  </footer>
</section>
