import React, { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import { usePlayerStore } from './store/playerStore'
import MainLayout from './layouts/MainLayout'
import AdminLayout from './layouts/AdminLayout'
import GlobalPlayer from './components/GlobalPlayer'
import AuthPromptModal from './components/AuthPromptModal'
import ToastContainer from './components/ToastContainer'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'

import HomePage from './pages/HomePage'
import ExplorePage from './pages/ExplorePage'
import AlbumDetailPage from './pages/AlbumDetailPage'
import ArtistDetailPage from './pages/ArtistDetailPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import LibraryPage from './pages/LibraryPage'
import PlaylistDetailPage from './pages/PlaylistDetailPage'
import ProfilePage from './pages/ProfilePage'

import AdminLoginPage from './pages/admin/AdminLoginPage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminSongsPage from './pages/admin/AdminSongsPage'
import AdminAlbumsPage from './pages/admin/AdminAlbumsPage'
import AdminArtistsPage from './pages/admin/AdminArtistsPage'
import AdminGenresPage from './pages/admin/AdminGenresPage'
import AdminUsersPage from './pages/admin/AdminUsersPage'
import AdminStoragePage from './pages/admin/AdminStoragePage'
import AdminSettingsPage from './pages/admin/AdminSettingsPage'

export default function App() {
  const checkSession = useAuthStore((s) => s.checkSession)
  const initAudio = usePlayerStore((s) => s.initAudio)

  useEffect(() => {
    checkSession()
    initAudio()
  }, [checkSession, initAudio])

  return (
    <>
      <Routes>
        {/* Public & Authenticated User Routes */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/albums/:albumId" element={<AlbumDetailPage />} />
          <Route path="/artists/:artistId" element={<ArtistDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/library"
            element={<ProtectedRoute><LibraryPage /></ProtectedRoute>}
          />
          <Route
            path="/playlists/:playlistId"
            element={<ProtectedRoute><PlaylistDetailPage /></ProtectedRoute>}
          />
          <Route
            path="/profile"
            element={<ProtectedRoute><ProfilePage /></ProtectedRoute>}
          />
        </Route>

        {/* Admin Authentication & Studio */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={<AdminRoute><AdminLayout /></AdminRoute>}
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="songs" element={<AdminSongsPage />} />
          <Route path="albums" element={<AdminAlbumsPage />} />
          <Route path="artists" element={<AdminArtistsPage />} />
          <Route path="genres" element={<AdminGenresPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="storage" element={<AdminStoragePage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Persistent Global Audio Player & Global UI */}
      <GlobalPlayer />
      <AuthPromptModal />
      <ToastContainer />
    </>
  )
}
