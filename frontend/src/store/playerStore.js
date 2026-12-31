import { create } from 'zustand'
import { getStreamUrl } from '../lib/media'
import { useAuthStore, useToastStore } from './authStore'

// Single global HTML5 Audio element so playback persists across all React Router navigations
let audioEl = null

function getAudioElement() {
  if (!audioEl && typeof window !== 'undefined') {
    audioEl = new Audio()
    audioEl.preload = 'metadata'
    audioEl.crossOrigin = 'use-credentials'
  }
  return audioEl
}

export const usePlayerStore = create((set, get) => ({
  currentTrack: null,
  queue: [],
  queueIndex: -1,
  isPlaying: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
  volume: 0.85,
  isMuted: false,
  shuffle: false,
  repeat: 'off', // 'off' | 'all' | 'one'
  error: null,
  isExpanded: false,
  showQueue: false,
  _listenersAttached: false,

  initAudio: () => {
    const audio = getAudioElement()
    if (!audio || get()._listenersAttached) return
    audio.volume = get().volume

    audio.addEventListener('loadstart', () => set({ isLoading: true, error: null }))
    audio.addEventListener('canplay', () => set({ isLoading: false }))
    audio.addEventListener('playing', () => set({ isPlaying: true, isLoading: false, error: null }))
    audio.addEventListener('pause', () => set({ isPlaying: false }))
    audio.addEventListener('timeupdate', () => set({ currentTime: audio.currentTime || 0 }))
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        set({ duration: audio.duration })
      }
    })
    audio.addEventListener('ended', () => {
      const { repeat } = get()
      if (repeat === 'one') {
        audio.currentTime = 0
        audio.play().catch(() => {})
      } else {
        get().playNext(true)
      }
    })
    audio.addEventListener('error', () => {
      const user = useAuthStore.getState().user
      if (!user) {
        set({ isPlaying: false, isLoading: false })
        useAuthStore.getState().openAuthModal()
        return
      }
      set({
        isPlaying: false,
        isLoading: false,
        error: 'Unable to stream this track right now. Verify Google Drive storage configuration.',
      })
      useToastStore.getState().push('Playback failed. Check audio availability in Google Drive.', 'error')
    })

    set({ _listenersAttached: true })
  },

  playTrack: (track, newQueue = null) => {
    const user = useAuthStore.getState().user
    if (!user) {
      useAuthStore.getState().openAuthModal('Create a free account to listen to your favourite music.')
      return false
    }
    if (!track || !track.id) return false

    get().initAudio()
    const audio = getAudioElement()
    if (!audio) return false

    let queue = get().queue
    let queueIndex = get().queueIndex
    if (Array.isArray(newQueue) && newQueue.length > 0) {
      queue = newQueue
      queueIndex = newQueue.findIndex((t) => t.id === track.id)
      if (queueIndex === -1) {
        queue = [track, ...newQueue]
        queueIndex = 0
      }
    } else if (queue.length === 0) {
      queue = [track]
      queueIndex = 0
    } else {
      const existing = queue.findIndex((t) => t.id === track.id)
      if (existing >= 0) {
        queueIndex = existing
      } else {
        queue = [...queue, track]
        queueIndex = queue.length - 1
      }
    }

    const src = getStreamUrl(track.id)
    set({
      currentTrack: track,
      queue,
      queueIndex,
      currentTime: 0,
      duration: track.duration || 0,
      isLoading: true,
      error: null,
    })

    audio.src = src
    audio.load()
    audio.play().catch((err) => {
      if (err?.name !== 'AbortError') {
        set({ isPlaying: false, isLoading: false })
      }
    })
    return true
  },

  togglePlay: () => {
    const user = useAuthStore.getState().user
    if (!user) {
      useAuthStore.getState().openAuthModal()
      return
    }
    const audio = getAudioElement()
    const { currentTrack, isPlaying } = get()
    if (!audio || !currentTrack) return
    if (isPlaying) {
      audio.pause()
    } else {
      audio.play().catch(() => {})
    }
  },

  playNext: (fromEnded = false) => {
    const { queue, queueIndex, shuffle, repeat } = get()
    if (queue.length === 0) return
    if (shuffle && queue.length > 1) {
      let nextIdx = queueIndex
      while (nextIdx === queueIndex) {
        nextIdx = Math.floor(Math.random() * queue.length)
      }
      get().playTrack(queue[nextIdx])
      return
    }
    const nextIndex = queueIndex + 1
    if (nextIndex < queue.length) {
      get().playTrack(queue[nextIndex])
    } else if (repeat === 'all' || !fromEnded) {
      get().playTrack(queue[0])
    } else {
      set({ isPlaying: false })
    }
  },

  playPrevious: () => {
    const audio = getAudioElement()
    const { queue, queueIndex, currentTime } = get()
    if (audio && currentTime > 3) {
      audio.currentTime = 0
      return
    }
    if (queue.length === 0) return
    const prevIndex = queueIndex > 0 ? queueIndex - 1 : queue.length - 1
    get().playTrack(queue[prevIndex])
  },

  seek: (seconds) => {
    const audio = getAudioElement()
    if (!audio || !Number.isFinite(seconds)) return
    audio.currentTime = Math.max(0, Math.min(seconds, get().duration || seconds))
    set({ currentTime: audio.currentTime })
  },

  setVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol))
    const audio = getAudioElement()
    if (audio) {
      audio.volume = clamped
      audio.muted = clamped === 0
    }
    set({ volume: clamped, isMuted: clamped === 0 })
  },

  toggleMute: () => {
    const audio = getAudioElement()
    const nextMuted = !get().isMuted
    if (audio) {
      audio.muted = nextMuted
    }
    set({ isMuted: nextMuted })
  },

  toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),

  cycleRepeat: () =>
    set((s) => ({
      repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off',
    })),

  addToQueue: (track) => {
    if (!track) return
    const { queue } = get()
    if (queue.some((t) => t.id === track.id)) {
      useToastStore.getState().push('Track is already in your queue', 'info')
      return
    }
    set({ queue: [...queue, track] })
    useToastStore.getState().push(`Added "${track.title}" to queue`, 'success')
  },

  removeFromQueue: (index) => {
    const { queue, queueIndex } = get()
    const updated = queue.filter((_, i) => i !== index)
    let newIndex = queueIndex
    if (index < queueIndex) newIndex = queueIndex - 1
    else if (index === queueIndex) newIndex = Math.min(queueIndex, updated.length - 1)
    set({ queue: updated, queueIndex: newIndex })
  },

  setExpanded: (isExpanded) => set({ isExpanded }),
  toggleQueue: () => set((s) => ({ showQueue: !s.showQueue })),

  reset: () => {
    const audio = getAudioElement()
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    set({
      currentTrack: null,
      queue: [],
      queueIndex: -1,
      isPlaying: false,
      isLoading: false,
      currentTime: 0,
      duration: 0,
      error: null,
      isExpanded: false,
      showQueue: false,
    })
  },
}))
