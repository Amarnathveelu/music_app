import { create } from 'zustand'
import { apiRequest, setCsrfToken } from '../lib/api'

export const useToastStore = create((set) => ({
  toasts: [],
  push: (message, type = 'info', duration = 3500) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }))
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
    }, duration)
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const useAuthStore = create((set, get) => ({
  user: null,
  initialized: false,
  loading: false,
  authModalOpen: false,
  authModalMessage: 'Create a free account to listen to your favourite music.',
  favoriteIds: [],

  openAuthModal: (message) =>
    set({
      authModalOpen: true,
      authModalMessage: message || 'Create a free account to listen to your favourite music.',
    }),
  closeAuthModal: () => set({ authModalOpen: false }),

  checkSession: async () => {
    try {
      const data = await apiRequest('/api/auth/me')
      set({ user: data.user, initialized: true })
      if (data.user) {
        get().fetchFavoriteIds()
      }
    } catch {
      set({ user: null, initialized: true, favoriteIds: [] })
    }
  },

  fetchFavoriteIds: async () => {
    try {
      const data = await apiRequest('/api/users/me/favorites')
      set({ favoriteIds: data.ids || [] })
    } catch {
      set({ favoriteIds: [] })
    }
  },

  toggleFavorite: async (songId) => {
    const { user, favoriteIds, openAuthModal } = get()
    if (!user) {
      openAuthModal('Create a free account to save your favourite songs.')
      return false
    }
    const isFav = favoriteIds.includes(songId)
    try {
      if (isFav) {
        await apiRequest(`/api/users/me/favorites/${songId}`, { method: 'DELETE' })
        set({ favoriteIds: favoriteIds.filter((id) => id !== songId) })
        useToastStore.getState().push('Removed from favourites', 'info')
      } else {
        await apiRequest(`/api/users/me/favorites/${songId}`, { method: 'POST' })
        set({ favoriteIds: [songId, ...favoriteIds] })
        useToastStore.getState().push('Added to favourites', 'success')
      }
      return !isFav
    } catch (err) {
      useToastStore.getState().push(err.message || 'Could not update favourites', 'error')
      return isFav
    }
  },

  register: async (payload) => {
    set({ loading: true })
    try {
      const data = await apiRequest('/api/auth/register', { method: 'POST', body: payload })
      set({ user: data.user, loading: false, authModalOpen: false })
      get().fetchFavoriteIds()
      return data
    } catch (err) {
      set({ loading: false })
      throw err
    }
  },

  login: async (payload) => {
    set({ loading: true })
    try {
      const data = await apiRequest('/api/auth/login', { method: 'POST', body: payload })
      set({ user: data.user, loading: false, authModalOpen: false })
      get().fetchFavoriteIds()
      return data
    } catch (err) {
      set({ loading: false })
      throw err
    }
  },

  logout: async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })
    } catch {
      // Clear client state even if session already expired
    } finally {
      setCsrfToken(null)
      set({ user: null, favoriteIds: [] })
    }
  },

  setUser: (user) => set({ user }),
}))
