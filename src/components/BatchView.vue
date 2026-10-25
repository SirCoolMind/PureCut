<script setup>
/**
 * The batch page. Shown in place of the hero/studio while `useBatch().batch.open`
 * is true; `useBatch` owns every piece of state it renders.
 *
 * It is a fixed layer below the navbar rather than a branch of App's
 * hero/studio `v-if` chain, so an open studio image underneath is never
 * unmounted and is back exactly as it was after "Back".
 *
 * A sticky bar carries the summary, the progress line and the actions; below it
 * a grid fills in live (original dimmed while queued, spinner while running,
 * cutout on a checkerboard when done). Opening a finished tile shows it large in
 * `BatchViewer`; the small save button on each tile downloads that PNG directly.
 * While the queue runs, Back is disabled: leaving would hide a job that keeps
 * going. Cancel stops after the image in flight instead.
 */
import { computed, ref, nextTick } from 'vue'
import { ArrowLeft, Download, Share2, XCircle, Loader2, MinusCircle, Plus, Maximize2 } from 'lucide-vue-next'
import BatchViewer from './BatchViewer.vue'

const props = defineProps({
  /** `useBatch().batch`. */
  batch: { type: Object, required: true },
  /** `{ name }` of the selected model. */
  currentModelMeta: { type: Object, required: true },
  /** Whether the browser can share image files (`useBatch().canShareFiles`). */
  canShare: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'cancel', 'download', 'download-item', 'share', 'new-batch'])

const doneCount = computed(() => props.batch.items.filter((i) => i.status === 'done').length)
const finishedCount = computed(() => props.batch.items.filter((i) => i.status !== 'queued' && i.status !== 'running').length)
const failedCount = computed(() => props.batch.items.filter((i) => i.status === 'error').length)
const percent = computed(() => props.batch.items.length ? Math.round((finishedCount.value / props.batch.items.length) * 100) : 0)

/** Index into `batch.items` of the result open in the viewer, or null. */
const viewing = ref(null)
const tileButtons = {}

function openViewer(i) {
  viewing.value = i
}

async function closeViewer() {
  const last = viewing.value
  viewing.value = null
  await nextTick()
  tileButtons[last]?.focus()
}

const newBatchInput = ref(null)
function onNewBatch(e) {
  const files = Array.from(e.target.files || [])
  e.target.value = ''
  if (files.length) emit('new-batch', files)
}
</script>

<template>
  <section v-if="batch.open" class="batch-view" aria-labelledby="batch-view-title">
    <header class="bv-bar">
      <div class="bv-bar-inner">
        <button class="bv-back" :disabled="batch.running" :title="batch.running ? 'Available when the batch finishes' : 'Back'" @click="$emit('close')">
          <ArrowLeft :size="14" />
          <span>Back</span>
        </button>

        <div class="bv-heading">
          <h1 id="batch-view-title">Batch cutout</h1>
          <p class="bv-summary" aria-live="polite">
            <template v-if="batch.running">
              {{ batch.cancelRequested ? 'Stopping after this photo' : `Processing ${finishedCount + 1} of ${batch.items.length}` }}
              <span class="bv-dot">·</span>{{ currentModelMeta.name }}
            </template>
            <template v-else>
              {{ doneCount }} of {{ batch.items.length }} ready<template v-if="failedCount"><span class="bv-dot">·</span><span class="bv-failed">{{ failedCount }} failed</span></template><span v-if="batch.zipUrl" class="bv-zip-note"><span class="bv-dot">·</span>ZIP downloaded</span>
            </template>
          </p>
        </div>

        <div class="bv-actions">
          <button v-if="batch.running" class="prompt-btn-cancel" :disabled="batch.cancelRequested" @click="$emit('cancel')">
            {{ batch.cancelRequested ? 'Stopping…' : 'Cancel' }}
          </button>
          <template v-else>
            <button class="prompt-btn-cancel bv-btn" title="Choose more photos" @click="newBatchInput.click()">
              <Plus :size="13" />
              <span class="bv-btn-label">New batch</span>
            </button>
            <button v-if="canShare && doneCount" class="prompt-btn-cancel bv-btn" @click="$emit('share')">
              <Share2 :size="13" />
              <span class="bv-btn-label">Share all</span>
            </button>
            <button v-if="batch.zipUrl" class="prompt-btn-confirm bv-btn" @click="$emit('download')">
              <Download :size="13" />
              <span><span class="bv-btn-label">Download </span>ZIP</span>
            </button>
          </template>
          <input ref="newBatchInput" type="file" accept="image/*" multiple hidden @change="onNewBatch" />
        </div>
      </div>

      <div class="bv-progress" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100" aria-label="Batch progress">
        <div class="bv-progress-fill" :style="{ transform: `scaleX(${percent / 100})` }" />
      </div>
    </header>

    <div class="bv-scroll">
      <p v-if="batch.running && batch.message" class="bv-status">{{ batch.message }}</p>

      <ul class="bv-grid" aria-label="Batch results">
        <li v-for="(item, i) in batch.items" :key="i" :class="['bv-tile', `is-${item.status}`]">
          <div class="bv-thumb">
            <template v-if="item.status === 'done'">
              <button
                :ref="(el) => (tileButtons[i] = el)"
                class="bv-open"
                :aria-label="`View ${item.resultName} larger`"
                @click="openViewer(i)"
              >
                <img :src="item.resultUrl" :alt="`Cutout of ${item.name}`" decoding="async" />
                <span class="bv-zoom" aria-hidden="true"><Maximize2 :size="13" /></span>
              </button>
              <button class="bv-save" :title="`Download ${item.resultName}`" :aria-label="`Download ${item.resultName}`" @click="$emit('download-item', i)">
                <Download :size="13" />
              </button>
            </template>
            <template v-else>
              <img :src="item.sourceUrl" alt="" loading="lazy" decoding="async" />
              <span v-if="item.status === 'running'" class="bv-state"><Loader2 :size="20" class="bv-spin" /></span>
              <span v-else-if="item.status === 'error'" class="bv-state"><XCircle :size="20" /></span>
              <span v-else-if="item.status === 'skipped'" class="bv-state"><MinusCircle :size="20" /></span>
            </template>
          </div>
          <span v-if="item.status === 'error'" class="bv-caption bv-caption-error" :title="item.error">{{ item.error }}</span>
          <span v-else class="bv-caption" :title="item.name">{{ item.status === 'skipped' ? 'Skipped' : item.name }}</span>
        </li>
      </ul>
    </div>

    <BatchViewer
      v-if="viewing !== null"
      :items="batch.items"
      :index="viewing"
      @update:index="viewing = $event"
      @close="closeViewer"
      @download-item="$emit('download-item', $event)"
    />
  </section>
</template>

<style scoped>
.batch-view {
  position: fixed;
  top: var(--navbar-height, 48px);
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 49;
  display: flex;
  flex-direction: column;
  background: #080c14;
  animation: bv-enter 0.24s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Bar: summary left, actions right, progress as its bottom edge. */
.bv-bar {
  flex-shrink: 0;
  position: relative;
  background: rgba(8, 12, 20, 0.92);
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.bv-bar-inner {
  max-width: 1440px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 24px;
}

.bv-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  flex-shrink: 0;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.05);
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, opacity 0.15s ease;
}
.bv-back:hover:not(:disabled) { background: rgba(255, 255, 255, 0.1); color: #fff; }
.bv-back:disabled { opacity: 0.4; cursor: not-allowed; }

.bv-heading {
  flex: 1;
  min-width: 0;
}

.bv-heading h1 {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: #f1f5f9;
}

.bv-summary {
  margin: 2px 0 0;
  font-size: 12px;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bv-dot { margin: 0 6px; color: #475569; }
.bv-failed { color: #f87171; }

.bv-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.bv-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.bv-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: transparent;
}

.bv-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #6366f1, #a855f7);
  transform-origin: left center;
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Results */
.bv-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

/* Chromium/Safari take the arrowless ::-webkit bar; the standard properties are
   Firefox-only, because setting scrollbar-color makes Chromium drop the
   ::-webkit rules and draw Windows' arrowed bar. */
@supports not selector(::-webkit-scrollbar) {
  .bv-scroll {
    scrollbar-width: thin;
    scrollbar-color: rgba(148, 163, 184, 0.28) transparent;
  }
}
.bv-scroll::-webkit-scrollbar { width: 10px; }
.bv-scroll::-webkit-scrollbar-track { background: transparent; }
.bv-scroll::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.24);
  border: 3px solid #080c14;
  border-radius: 999px;
}
.bv-scroll::-webkit-scrollbar-thumb:hover { background: rgba(165, 180, 252, 0.5); }

.bv-status {
  max-width: 1440px;
  margin: 0 auto;
  padding: 14px 24px 0;
  font-size: 11.5px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bv-grid {
  list-style: none;
  max-width: 1440px;
  margin: 0 auto;
  padding: 20px 24px 40px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 20px 16px;
}

.bv-tile {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.bv-thumb {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  transition: border-color 0.15s ease, box-shadow 0.2s ease;
}

.bv-thumb > img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.is-queued .bv-thumb > img,
.is-skipped .bv-thumb > img { opacity: 0.3; filter: grayscale(0.6); }
.is-running .bv-thumb > img { opacity: 0.5; }
.is-error .bv-thumb > img { opacity: 0.22; filter: grayscale(1); }

.is-running .bv-thumb {
  border-color: rgba(99, 102, 241, 0.75);
  box-shadow: 0 6px 20px rgba(99, 102, 241, 0.18);
}
.is-error .bv-thumb { border-color: rgba(248, 113, 113, 0.45); }

.bv-state {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #c7d2fe;
}
.bv-state svg {
  box-sizing: content-box;
  padding: 8px;
  border-radius: 999px;
  background: rgba(8, 12, 20, 0.62);
}
.is-error .bv-state { color: #f87171; }
.is-skipped .bv-state { color: #94a3b8; }

/* Done: the cutout on the studio's checkerboard; the whole tile opens it large. */
.is-done .bv-thumb {
  background-color: #1e293b;
  background-image: linear-gradient(45deg, #0f172a 25%, transparent 25%),
                    linear-gradient(-45deg, #0f172a 25%, transparent 25%),
                    linear-gradient(45deg, transparent 75%, #0f172a 75%),
                    linear-gradient(-45deg, transparent 75%, #0f172a 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  animation: bv-reveal 0.32s cubic-bezier(0.16, 1, 0.3, 1);
}
.is-done .bv-thumb:hover {
  border-color: rgba(165, 180, 252, 0.55);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
}

.bv-open {
  position: absolute;
  inset: 0;
  padding: 10px;
  border: 0;
  background: transparent;
  cursor: zoom-in;
}
.bv-open img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
.bv-open:hover img { transform: scale(1.03); }
.bv-open:focus-visible { outline: 2px solid #a5b4fc; outline-offset: -2px; border-radius: 12px; }

.bv-zoom,
.bv-save {
  position: absolute;
  bottom: 8px;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: #e2e8f0;
  background: rgba(8, 12, 20, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.bv-zoom {
  left: 8px;
  opacity: 0;
  transition: opacity 0.15s ease;
}
.bv-open:hover .bv-zoom,
.bv-open:focus-visible .bv-zoom { opacity: 1; }

.bv-save {
  right: 8px;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.bv-save:hover { background: #6366f1; color: #fff; border-color: transparent; }
.bv-save:focus-visible { outline: 2px solid #a5b4fc; outline-offset: 2px; }

.bv-caption {
  font-size: 12px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.is-done .bv-caption { color: #cbd5e1; }
.bv-caption-error { color: #f87171; }

.bv-spin { animation: bv-spin 1s linear infinite; }

@keyframes bv-spin { to { transform: rotate(360deg); } }
@keyframes bv-reveal { from { opacity: 0; transform: scale(0.97); } }
@keyframes bv-enter { from { opacity: 0; } }

@media (max-width: 767px) {
  /* The phone navbar wraps to two rows, taller than --navbar-height, so the
     page takes the whole screen instead; Back is its way out. */
  .batch-view { top: 0; z-index: 51; }
  .bv-bar-inner { padding: 10px 14px; gap: 10px; }
  .bv-back { width: 32px; height: 32px; padding: 0; justify-content: center; }
  .bv-back span { display: none; }
  .bv-heading h1 { font-size: 14px; }
  .bv-btn-label,
  .bv-zip-note { display: none; }
  .bv-btn { min-width: 36px; min-height: 34px; justify-content: center; padding-left: 10px; padding-right: 10px; }
  .bv-status { padding: 12px 14px 0; }
  .bv-grid {
    padding: 14px 14px 28px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 10px;
  }
  .bv-zoom { display: none; }
  .bv-save { width: 32px; height: 32px; }
}

@media (prefers-reduced-motion: reduce) {
  .batch-view, .bv-spin, .is-done .bv-thumb { animation: none; }
  .bv-open img { transition: none; }
}
</style>
