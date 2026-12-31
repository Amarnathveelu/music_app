import React from 'react'
import { Link } from 'react-router-dom'
import { Waves } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="border-t border-white/10 mt-20 bg-bg-secondary/40 backdrop-blur-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-purple via-indigo-500 to-accent-blue flex items-center justify-center">
              <Waves className="w-5 h-5 text-white" />
            </div>
            <span className="font-display text-xl font-bold text-white">Auralis</span>
          </Link>
          <p className="text-sm text-txt-secondary max-w-sm leading-relaxed">
            A private, high-fidelity music streaming platform crafted for effortless discovery across albums, artists, and languages.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-txt-primary mb-3">
            Discover
          </h4>
          <ul className="space-y-2 text-sm text-txt-secondary">
            <li><Link to="/" className="hover:text-white transition">Home</Link></li>
            <li><Link to="/explore" className="hover:text-white transition">Explore Catalogue</Link></li>
            <li><Link to="/explore?sort=popular" className="hover:text-white transition">Trending Songs</Link></li>
            <li><Link to="/explore?sort=newest" className="hover:text-white transition">New Releases</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-txt-primary mb-3">
            Account
          </h4>
          <ul className="space-y-2 text-sm text-txt-secondary">
            <li><Link to="/register" className="hover:text-white transition">Create Free Account</Link></li>
            <li><Link to="/login" className="hover:text-white transition">Sign In</Link></li>
            <li><Link to="/library" className="hover:text-white transition">Your Library</Link></li>
            <li><Link to="/admin/login" className="hover:text-white transition">Admin Console</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/5 py-5 text-center text-xs text-txt-muted">
        © {new Date().getFullYear()} Auralis Music Streaming Platform. Private streaming powered by FastAPI &amp; Google Drive.
      </div>
    </footer>
  )
}
