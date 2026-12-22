<script setup>
/**
 * The navbar's "Feedback" button. Opens the Trackify popup form; all loading
 * lives in `useFeedbackWidget`. Renders nothing when no feedback server is
 * configured, so a build without the settings never shows a dead button.
 *
 * Sized like the neighbouring Tutorial button, and icon-only on phones like it.
 */
import { computed } from 'vue'
import { MessageSquare } from 'lucide-vue-next'
import { isFeedbackEnabled, useFeedbackWidget } from '../composables/useFeedbackWidget.js'

const { feedbackState, openFeedback } = useFeedbackWidget()

const title = computed(() =>
  feedbackState.value === 'error'
    ? 'Feedback is unavailable right now. Check your connection and click to try again.'
    : 'Send feedback'
)
</script>

<template>
  <button
    v-if="isFeedbackEnabled"
    :class="['btn-feedback', { failed: feedbackState === 'error' }]"
    type="button"
    :title="title"
    :aria-label="title"
    :aria-busy="feedbackState === 'loading'"
    @click="openFeedback"
  >
    <MessageSquare :size="12" />
    <span class="btn-feedback-text" role="status">{{ feedbackState === 'error' ? 'Unavailable, retry' : 'Feedback' }}</span>
  </button>
</template>

<style scoped>
.btn-feedback {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(99, 102, 241, 0.4);
  color: #a5b4fc;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  margin: 2px 0 0 4px;
  border-radius: 6px;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.btn-feedback:hover {
  background: rgba(99, 102, 241, 0.3);
  border-color: #818cf8;
  color: #ffffff;
}

.btn-feedback[aria-busy='true'] {
  opacity: 0.6;
  cursor: progress;
}

.btn-feedback.failed {
  background: rgba(245, 158, 11, 0.15);
  border-color: rgba(245, 158, 11, 0.4);
  color: #fbbf24;
}

/* No room for the label below this. A container query, because the font-size setting
   zooms the app and media queries do not see that. */
@container navbar (max-width: 1359px) {
  .btn-feedback-text {
    display: none;
  }
}

@media (max-width: 767px) {
  .btn-feedback {
    width: 28px;
    height: 28px;
    justify-content: center;
    padding: 0;
    margin: 0;
    border-radius: 7px;
    gap: 0;
  }

  .btn-feedback :deep(svg) {
    width: 15px;
    height: 15px;
  }
}
</style>
