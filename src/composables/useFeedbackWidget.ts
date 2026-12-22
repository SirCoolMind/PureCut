/**
 * Opens the Trackify feedback popup.
 *
 * The widget script comes from another server, so it is only requested when the
 * user asks for the form: opening PureCut on its own contacts nobody. Trackify
 * serves it with `Cross-Origin-Resource-Policy: cross-origin`, which the
 * COOP/COEP isolation (constraint 3 in AGENTS.md) requires.
 *
 * Both settings are build-time and public. Without them `isFeedbackEnabled` is
 * false and the button is not rendered.
 */

import { ref } from 'vue'

interface FeedbackWidget {
  open: () => void
}

const baseUrl = (import.meta.env.VITE_TRACKIFY_URL || '').trim().replace(/\/+$/, '')
const publicKey = (import.meta.env.VITE_TRACKIFY_KEY || '').trim()

export const isFeedbackEnabled = !!baseUrl && !!publicKey

const widget = () => (window as unknown as { TrackifyFeedback?: FeedbackWidget }).TrackifyFeedback

function loadWidget(): Promise<void> {
  if (widget()) return Promise.resolve()

  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `${baseUrl}/api/feedbacks/v1/trackify-feedback.js`
    script.dataset.key = publicKey
    script.dataset.mode = 'modal'
    script.dataset.theme = 'dark'
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove() // so the next click tries again
      reject(new Error('Feedback widget failed to load'))
    }
    document.head.appendChild(script)
  })
}

export function useFeedbackWidget() {
  const feedbackState = ref<'idle' | 'loading' | 'error'>('idle')

  async function openFeedback() {
    if (feedbackState.value === 'loading') return
    feedbackState.value = 'loading'
    try {
      await loadWidget()
      widget()?.open()
      feedbackState.value = 'idle'
    } catch {
      feedbackState.value = 'error'
    }
  }

  return { feedbackState, openFeedback }
}
