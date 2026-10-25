<script setup>
/**
 * Large viewer for one finished batch result, opened from a `BatchView` tile.
 *
 * Shows the cutout over the original with a drag-to-compare divider (original
 * on the left, cutout on the right), a grid/white/dark backdrop for the cutout
 * side, Download PNG, and prev/next across the finished results only. The list
 * is live: results that finish while the viewer is open join the navigation.
 *
 * The compare frame is sized in JS to the image's contain-fit inside the stage,
 * so the backdrop covers exactly the picture and never the letterbox around it.
 *
 * Teleported to <body> so it covers the navbar too (inside `BatchView` it would
 * sit in that page's stacking layer, below the navbar).
 *
 * Keys: Esc closes, ←/→ step between results; while the divider has focus,
 * ←/→ move the divider instead (Shift for bigger steps).
 */
import { computed, ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { X, ChevronLeft, ChevronRight, Download } from 'lucide-vue-next'

const props = defineProps({
  /** `batch.items` from `useBatch`. */
  items: { type: Array, required: true },
  /** Index into `items` of the result being shown (always a done item). */
  index: { type: Number, required: true }
})

const emit = defineEmits(['update:index', 'close', 'download-item'])

const item = computed(() => props.items[props.index])
const doneIndexes = computed(() => props.items.map((it, i) => (it.status === 'done' ? i : -1)).filter((i) => i >= 0))
const position = computed(() => doneIndexes.value.indexOf(props.index))
const prevIndex = computed(() => doneIndexes.value[position.value - 1] ?? null)
const nextIndex = computed(() => doneIndexes.value[position.value + 1] ?? null)

const backdrop = ref('checkerboard')
const split = ref(50)

/* Contain-fit sizing */
const stage = ref(null)
const natural = ref({ w: 0, h: 0 })
const box = ref({ w: 0, h: 0 })
const frameStyle = computed(() => {
  const { w, h } = natural.value
  if (!w || !h || !box.value.w) return { visibility: 'hidden' }
  const scale = Math.min(box.value.w / w, box.value.h / h)
  return { width: `${Math.round(w * scale)}px`, height: `${Math.round(h * scale)}px` }
})

function onSourceLoad(e) {
  natural.value = { w: e.target.naturalWidth, h: e.target.naturalHeight }
}

let observer
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    box.value = { w: entry.contentRect.width, h: entry.contentRect.height }
  })
  observer.observe(stage.value)
  window.addEventListener('keydown', onKey)
  nextTick(() => closeBtn.value?.focus())
})

onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('keydown', onKey)
})

watch(() => props.index, () => {
  split.value = 50
})

function go(i) {
  if (i !== null) emit('update:index', i)
}

/* Divider dragging: anywhere on the frame moves it. */
const frame = ref(null)
let dragging = false

function setSplitFrom(clientX) {
  const r = frame.value.getBoundingClientRect()
  split.value = Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100))
}

function onPointerDown(e) {
  // Keep a mouse/touch drag from focusing the handle, so ←/→ keep stepping
  // between results afterwards; Tab still focuses it for keyboard use.
  e.preventDefault()
  dragging = true
  frame.value.setPointerCapture(e.pointerId)
  setSplitFrom(e.clientX)
}

function onPointerMove(e) {
  if (dragging) setSplitFrom(e.clientX)
}

function onPointerUp() {
  dragging = false
}

function onHandleKey(e) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  e.stopPropagation()
  const step = e.shiftKey ? 10 : 2
  split.value = Math.min(100, Math.max(0, split.value + (e.key === 'ArrowLeft' ? -step : step)))
}

function onKey(e) {
  if (e.key === 'Escape') emit('close')
  else if (e.key === 'ArrowLeft') go(prevIndex.value)
  else if (e.key === 'ArrowRight') go(nextIndex.value)
}

const closeBtn = ref(null)
</script>

<template>
  <Teleport to="body">
  <div class="bvv" role="dialog" aria-modal="true" :aria-label="`Result: ${item.resultName}`">
    <header class="bvv-top">
      <div class="bvv-title">
        <span class="bvv-name" :title="item.resultName">{{ item.resultName }}</span>
        <span class="bvv-count">{{ position + 1 }} of {{ doneIndexes.length }}</span>
      </div>
      <button ref="closeBtn" class="bvv-icon-btn" title="Close (Esc)" aria-label="Close" @click="$emit('close')">
        <X :size="18" />
      </button>
    </header>

    <div ref="stage" class="bvv-stage">
      <div
        ref="frame"
        class="bvv-frame"
        :style="frameStyle"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      >
        <img class="bvv-img" :src="item.sourceUrl" :alt="`Original ${item.name}`" draggable="false" @load="onSourceLoad" />
        <div :class="['bvv-cut', `bg-${backdrop}`]" :style="{ clipPath: `inset(0 0 0 ${split}%)` }">
          <img class="bvv-img" :src="item.resultUrl" :alt="`Cutout of ${item.name}`" draggable="false" />
        </div>
        <span class="bvv-tag bvv-tag-left" :style="{ opacity: split > 14 ? 1 : 0 }">Original</span>
        <span class="bvv-tag bvv-tag-right" :style="{ opacity: split < 86 ? 1 : 0 }">Cutout</span>
        <div class="bvv-divider" :style="{ left: `${split}%` }">
          <button
            class="bvv-handle"
            role="slider"
            aria-label="Compare original and cutout"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="Math.round(split)"
            @keydown="onHandleKey"
          >
            <ChevronLeft :size="12" /><ChevronRight :size="12" />
          </button>
        </div>
      </div>

      <button class="bvv-nav bvv-nav-prev" :disabled="prevIndex === null" title="Previous (←)" aria-label="Previous result" @click="go(prevIndex)">
        <ChevronLeft :size="22" />
      </button>
      <button class="bvv-nav bvv-nav-next" :disabled="nextIndex === null" title="Next (→)" aria-label="Next result" @click="go(nextIndex)">
        <ChevronRight :size="22" />
      </button>
    </div>

    <footer class="bvv-dock">
      <div class="bvv-seg" role="group" aria-label="Cutout backdrop">
        <button :class="{ active: backdrop === 'checkerboard' }" :aria-pressed="backdrop === 'checkerboard'" @click="backdrop = 'checkerboard'">Grid</button>
        <button :class="{ active: backdrop === 'white' }" :aria-pressed="backdrop === 'white'" @click="backdrop = 'white'">White</button>
        <button :class="{ active: backdrop === 'dark' }" :aria-pressed="backdrop === 'dark'" @click="backdrop = 'dark'">Dark</button>
      </div>
      <div class="bvv-dock-main">
        <button class="bvv-icon-btn bvv-dock-nav" :disabled="prevIndex === null" aria-label="Previous result" @click="go(prevIndex)">
          <ChevronLeft :size="18" />
        </button>
        <button class="prompt-btn-confirm bvv-download" @click="$emit('download-item', index)">
          <Download :size="14" />
          <span>Download PNG</span>
        </button>
        <button class="bvv-icon-btn bvv-dock-nav" :disabled="nextIndex === null" aria-label="Next result" @click="go(nextIndex)">
          <ChevronRight :size="18" />
        </button>
      </div>
    </footer>
  </div>
  </Teleport>
</template>

<style scoped>
.bvv {
  position: fixed;
  inset: 0;
  z-index: 9000;
  display: flex;
  flex-direction: column;
  background: rgba(4, 7, 13, 0.94);
  backdrop-filter: blur(10px);
  animation: bvv-in 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.bvv-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px 12px 24px;
  flex-shrink: 0;
}

.bvv-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.bvv-name {
  font-size: 14px;
  font-weight: 650;
  color: #f1f5f9;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bvv-count {
  flex-shrink: 0;
  font-size: 12px;
  color: #64748b;
  font-variant-numeric: tabular-nums;
}

.bvv-icon-btn {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.05);
  color: #cbd5e1;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, opacity 0.15s ease;
}
.bvv-icon-btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.1); color: #fff; }
.bvv-icon-btn:disabled { opacity: 0.3; cursor: default; }

/* Stage: the frame is sized in JS to the image's fit inside this box. */
.bvv-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  margin: 0 80px;
  display: grid;
  place-items: center;
}

.bvv-frame {
  position: relative;
  overflow: hidden;
  border-radius: 10px;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55);
  cursor: ew-resize;
  touch-action: none;
  user-select: none;
}

.bvv-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
}

.bvv-cut {
  position: absolute;
  inset: 0;
}

.bg-checkerboard {
  background-color: #1e293b;
  background-image: linear-gradient(45deg, #0f172a 25%, transparent 25%),
                    linear-gradient(-45deg, #0f172a 25%, transparent 25%),
                    linear-gradient(45deg, transparent 75%, #0f172a 75%),
                    linear-gradient(-45deg, transparent 75%, #0f172a 75%);
  background-size: 20px 20px;
  background-position: 0 0, 0 10px, 10px -10px, -10px 0;
}
.bg-white { background-color: #ffffff; }
.bg-dark { background-color: #05070d; }

.bvv-tag {
  position: absolute;
  top: 12px;
  padding: 4px 9px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  color: #e2e8f0;
  background: rgba(8, 12, 20, 0.72);
  pointer-events: none;
  transition: opacity 0.15s ease;
}
.bvv-tag-left { left: 12px; }
.bvv-tag-right { right: 12px; background: rgba(79, 70, 229, 0.85); color: #fff; }

.bvv-divider {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  margin-left: -1px;
  background: #fff;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.35);
  pointer-events: none;
}

.bvv-handle {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 34px;
  height: 34px;
  margin: -17px 0 0 -17px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 2px solid #fff;
  background: #6366f1;
  color: #fff;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
  pointer-events: auto;
  cursor: ew-resize;
}
.bvv-handle:focus-visible { outline: 2px solid #a5b4fc; outline-offset: 3px; }

.bvv-nav {
  position: absolute;
  top: 50%;
  width: 48px;
  height: 48px;
  margin-top: -24px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(15, 23, 42, 0.8);
  color: #e2e8f0;
  cursor: pointer;
  transition: background 0.15s ease, opacity 0.15s ease;
}
.bvv-nav:hover:not(:disabled) { background: #6366f1; color: #fff; border-color: transparent; }
.bvv-nav:disabled { opacity: 0.25; cursor: default; }
.bvv-nav-prev { left: -68px; }
.bvv-nav-next { right: -68px; }

/* Dock */
.bvv-dock {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 14px 16px 18px;
}

.bvv-dock-main {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bvv-dock-nav { display: none; }

.bvv-download {
  height: 36px;
  padding: 0 18px;
}

.bvv-seg {
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.06);
}

.bvv-seg button {
  min-height: 30px;
  padding: 0 12px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.bvv-seg button:hover { color: #e2e8f0; }
.bvv-seg button.active { background: #6366f1; color: #fff; }

.bvv-icon-btn:focus-visible,
.bvv-nav:focus-visible,
.bvv-seg button:focus-visible,
.bvv-download:focus-visible { outline: 2px solid #a5b4fc; outline-offset: 2px; }

@keyframes bvv-in { from { opacity: 0; } }

@media (max-width: 767px) {
  .bvv-top { padding: 10px 10px 10px 16px; }
  .bvv-stage { margin: 0 12px; }
  .bvv-nav { display: none; }
  .bvv-dock {
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px calc(14px + env(safe-area-inset-bottom));
  }
  .bvv-dock-main { width: 100%; }
  .bvv-dock-nav { display: grid; width: 44px; height: 44px; }
  .bvv-download { flex: 1; height: 44px; justify-content: center; }
}

@media (prefers-reduced-motion: reduce) {
  .bvv { animation: none; }
}
</style>
