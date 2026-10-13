<script setup>
/**
 * Batch progress panel and results gallery, teleported to <body>. Shown when
 * several images are picked or dropped at once; `useBatch` owns every piece of
 * state it renders.
 *
 * Each image is a tile that fills in live: the original, dimmed, while it waits;
 * a spinner while it runs; the cutout on a checkerboard once it is done. A done
 * tile is a button that downloads that one PNG, so the results are usable on a
 * phone without unzipping anything. The ZIP still downloads automatically, and
 * where the browser can share files a "Share all" button hands every PNG to the
 * system share sheet.
 *
 * Reuses the unscoped `prompt-modal-*` / `prompt-btn-*` styles from global.css so
 * it reads as one of the app's prompts. While the queue runs, the backdrop click
 * and the close button do nothing: closing mid-run would hide a job that keeps
 * going. Cancel stops after the image in flight instead.
 */
import { computed } from 'vue'
import { Layers, Download, Share2, XCircle, Loader2, MinusCircle } from 'lucide-vue-next'

const props = defineProps({
  /** `useBatch().batch`. */
  batch: { type: Object, required: true },
  /** `{ name }` of the selected model. */
  currentModelMeta: { type: Object, required: true },
  /** Whether the browser can share image files (`useBatch().canShareFiles`). */
  canShare: { type: Boolean, default: false }
})

defineEmits(['close', 'cancel', 'download', 'download-item', 'share'])

const doneCount = computed(() => props.batch.items.filter((i) => i.status === 'done').length)
const finishedCount = computed(() => props.batch.items.filter((i) => i.status !== 'queued' && i.status !== 'running').length)
const percent = computed(() => props.batch.items.length ? Math.round((finishedCount.value / props.batch.items.length) * 100) : 0)
</script>

<template>
  <Teleport to="body">
    <div v-if="batch.open" class="prompt-modal-overlay" @click.self="!batch.running && $emit('close')">
      <div class="prompt-modal-card batch-card" role="dialog" aria-labelledby="batch-title">
        <div class="prompt-modal-header">
          <div class="prompt-modal-title-wrap">
            <div class="prompt-icon-badge"><Layers :size="15" /></div>
            <h2 id="batch-title" class="prompt-modal-title">Batch Cutout</h2>
          </div>
          <button class="prompt-btn-close" :disabled="batch.running" title="Close" @click="$emit('close')">✕</button>
        </div>

        <div class="prompt-modal-body batch-body">
          <div class="batch-summary">
            <p class="prompt-modal-message">
              <template v-if="batch.running">
                Processing {{ finishedCount + 1 }} of {{ batch.items.length }} with
                <strong>{{ currentModelMeta.name }}</strong> and your current tuning.
              </template>
              <template v-else>
                {{ doneCount }} of {{ batch.items.length }} cutouts ready{{ batch.zipUrl ? ', and the ZIP has been downloaded.' : '.' }}
                <span v-if="doneCount" class="batch-hint">Tap a cutout to save it on its own.</span>
              </template>
            </p>

            <div class="batch-progress" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
              <div class="batch-progress-fill" :style="{ transform: `scaleX(${percent / 100})` }" />
            </div>
            <p v-if="batch.running && batch.message" class="batch-status">{{ batch.message }}</p>
          </div>

          <ul class="batch-grid" aria-label="Batch results">
            <li v-for="(item, i) in batch.items" :key="i" :class="['batch-tile', `is-${item.status}`]">
              <button
                v-if="item.status === 'done'"
                class="batch-thumb batch-thumb-done"
                :title="`Download ${item.resultName}`"
                :aria-label="`Download ${item.resultName}`"
                @click="$emit('download-item', i)"
              >
                <img :src="item.resultUrl" :alt="`Cutout of ${item.name}`" decoding="async" />
                <span class="batch-save"><Download :size="13" /></span>
              </button>
              <div v-else class="batch-thumb">
                <img :src="item.sourceUrl" alt="" loading="lazy" decoding="async" />
                <span v-if="item.status === 'running'" class="batch-state"><Loader2 :size="20" class="batch-spin" /></span>
                <span v-else-if="item.status === 'error'" class="batch-state"><XCircle :size="20" /></span>
                <span v-else-if="item.status === 'skipped'" class="batch-state"><MinusCircle :size="20" /></span>
              </div>
              <span v-if="item.status === 'error'" class="batch-caption batch-caption-error" :title="item.error">{{ item.error }}</span>
              <span v-else class="batch-caption" :title="item.name">{{ item.status === 'skipped' ? 'Skipped' : item.name }}</span>
            </li>
          </ul>
        </div>

        <div class="prompt-modal-footer batch-footer">
          <button v-if="batch.running" class="prompt-btn-cancel" :disabled="batch.cancelRequested" @click="$emit('cancel')">
            {{ batch.cancelRequested ? 'Stopping…' : 'Cancel' }}
          </button>
          <template v-else>
            <button class="prompt-btn-cancel" @click="$emit('close')">Close</button>
            <button v-if="canShare && doneCount" class="prompt-btn-cancel batch-btn-icon" @click="$emit('share')">
              <Share2 :size="12" />
              <span>Share all</span>
            </button>
            <button v-if="batch.zipUrl" class="prompt-btn-confirm" @click="$emit('download')">
              <Download :size="12" />
              <span>Download ZIP again</span>
            </button>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* Wide enough for a real gallery on desktop; on a phone it fills the screen
   and only the grid scrolls, so the summary and the buttons stay in reach. */
.batch-card {
  width: min(760px, calc(100vw - 32px));
  max-width: none;
  max-height: calc(100dvh - 32px);
}

.batch-body {
  flex: 1;
  min-height: 0;
  padding: 0;
  gap: 0;
}

.batch-summary {
  padding: 16px 20px 12px;
}

.batch-hint {
  color: #64748b;
}

.batch-progress {
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
  margin: 12px 0 0;
}

.batch-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #6366f1, #a855f7);
  transform-origin: left center;
  transition: transform 0.3s ease;
}

.batch-status {
  font-size: 11px;
  color: #94a3b8;
  margin: 8px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The scroll region: a thin, palette-matched scrollbar instead of the
   browser's grey default. Chromium and Safari take the ::-webkit rules (no arrow
   buttons); the standard properties are for Firefox only, because Chromium
   ignores ::-webkit-scrollbar once scrollbar-color is set and then draws
   Windows' arrowed thin bar. */
.batch-grid {
  list-style: none;
  margin: 0;
  padding: 4px 20px 20px;
  flex: 1 1 auto;
  min-height: 0;
  max-height: 460px;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  gap: 14px 12px;
}

@supports not selector(::-webkit-scrollbar) {
  .batch-grid {
    scrollbar-width: thin;
    scrollbar-color: rgba(148, 163, 184, 0.28) transparent;
  }
}

.batch-grid::-webkit-scrollbar { width: 8px; }
.batch-grid::-webkit-scrollbar-track { background: transparent; }
.batch-grid::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.28);
  border: 2px solid #0f172a;
  border-radius: 999px;
}
.batch-grid::-webkit-scrollbar-thumb:hover { background: rgba(165, 180, 252, 0.55); }

.batch-tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.batch-thumb {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 1;
  padding: 0;
  overflow: hidden;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
}

.batch-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Waiting / failed: the original, held back so finished cutouts stand out. */
.is-queued .batch-thumb img,
.is-skipped .batch-thumb img { opacity: 0.32; filter: grayscale(0.6); }
.is-running .batch-thumb img { opacity: 0.5; }
.is-error .batch-thumb img { opacity: 0.25; filter: grayscale(1); }

.is-running .batch-thumb {
  border-color: rgba(99, 102, 241, 0.7);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.16);
}
.is-error .batch-thumb { border-color: rgba(248, 113, 113, 0.45); }

.batch-state {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #c7d2fe;
}
.batch-state svg {
  box-sizing: content-box;
  padding: 7px;
  border-radius: 999px;
  background: rgba(8, 12, 20, 0.62);
}
.is-error .batch-state { color: #f87171; }
.is-skipped .batch-state { color: #94a3b8; }

/* Done: the cutout on the studio's checkerboard, whole subject visible. */
.batch-thumb-done {
  cursor: pointer;
  background-color: #1e293b;
  background-image: linear-gradient(45deg, #0f172a 25%, transparent 25%),
                    linear-gradient(-45deg, #0f172a 25%, transparent 25%),
                    linear-gradient(45deg, transparent 75%, #0f172a 75%),
                    linear-gradient(-45deg, transparent 75%, #0f172a 75%);
  background-size: 14px 14px;
  background-position: 0 0, 0 7px, 7px -7px, -7px 0;
  transition: border-color 0.15s ease, transform 0.15s ease;
  animation: batch-reveal 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

.batch-thumb-done img {
  object-fit: contain;
  padding: 8px;
}

.batch-save {
  position: absolute;
  right: 6px;
  bottom: 6px;
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border-radius: 7px;
  color: #e2e8f0;
  background: rgba(8, 12, 20, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.12);
  transition: background 0.15s ease, color 0.15s ease;
}

.batch-thumb-done:hover { border-color: rgba(165, 180, 252, 0.6); }
.batch-thumb-done:hover .batch-save { background: #6366f1; color: #fff; border-color: transparent; }
.batch-thumb-done:active { transform: scale(0.98); }
.batch-thumb-done:focus-visible { outline: 2px solid #a5b4fc; outline-offset: 2px; }

.batch-caption {
  font-size: 11.5px;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.is-done .batch-caption { color: #cbd5e1; }
.batch-caption-error { color: #f87171; }

.batch-footer { flex-wrap: wrap; }

.batch-btn-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.batch-spin {
  animation: batch-spin 1s linear infinite;
}

@keyframes batch-spin {
  to { transform: rotate(360deg); }
}

@keyframes batch-reveal {
  from { opacity: 0; transform: scale(0.96); }
}

@media (max-width: 767px) {
  .batch-summary { padding: 14px 16px 10px; }
  .batch-grid {
    max-height: none;
    padding: 4px 16px 16px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px 10px;
  }
  .batch-footer > button { flex: 1 1 auto; justify-content: center; }
}

@media (prefers-reduced-motion: reduce) {
  .batch-spin, .batch-thumb-done { animation: none; }
}
</style>
