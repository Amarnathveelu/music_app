import React from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { usePlayerStore } from '../store/playerStore'

export default function MainLayout() {
  const currentTrack = usePlayerStore((s) => s.currentTrack)

  return (
    <div className={`min-h-screen flex flex-col ${currentTrack ? 'pb-28 md:pb-24' : ''}`}>
      <Navbar />
      <main className="flex-1 pt-20">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
