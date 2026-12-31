import React from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Headphones, Lock, Sparkles, X } from 'lucide-react'
import { useAuthStore } from '../store/authStore'

export default function AuthPromptModal() {
  const { authModalOpen, authModalMessage, closeAuthModal } = useAuthStore()

  return (
    <AnimatePresence>
      {authModalOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAuthModal}
            className="absolute inset-0 bg-black/70 backdrop-blur-md"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-prompt-title"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md glass-panel rounded-3xl p-7 text-center overflow-hidden"
          >
            <div className="absolute -top-20 -right-20 w-44 h-44 rounded-full bg-accent-purple/25 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-44 h-44 rounded-full bg-accent-blue/20 blur-3xl pointer-events-none" />

            <button
              type="button"
              onClick={closeAuthModal}
              className="absolute top-4 right-4 p-2 rounded-full text-txt-secondary hover:text-white hover:bg-white/10 transition"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mx-auto mb-5 w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-purple via-indigo-500 to-accent-pink flex items-center justify-center shadow-glow-purple">
              <Headphones className="w-8 h-8 text-white" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs text-txt-secondary mb-3">
              <Lock className="w-3 h-3 text-accent-blue" />
              Members-Only Streaming
            </div>

            <h2 id="auth-prompt-title" className="font-display text-2xl font-bold text-white mb-2">
              Unlock Full Audio
            </h2>
            <p className="text-sm text-txt-secondary leading-relaxed mb-6">
              {authModalMessage}
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                to="/register"
                onClick={closeAuthModal}
                className="btn-primary flex-1"
              >
                <Sparkles className="w-4 h-4" />
                Create Free Account
              </Link>
              <Link
                to="/login"
                onClick={closeAuthModal}
                className="btn-glass flex-1"
              >
                Sign In
              </Link>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
