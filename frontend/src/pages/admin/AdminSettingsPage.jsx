import React from 'react'
import { Lock, Server, ShieldCheck } from 'lucide-react'

export default function AdminSettingsPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Platform Settings</h1>
        <p className="text-sm text-txt-secondary">Security &amp; environment configuration summary. Secrets are never displayed.</p>
      </div>

      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-accent-purple mt-0.5 shrink-0" />
          <div>
            <h2 className="font-semibold text-white">Authentication &amp; Cookies</h2>
            <p className="text-sm text-txt-secondary mt-0.5">
              JWT sessions are issued inside secure <code className="text-accent-blue">HttpOnly</code> cookies with double-submit CSRF validation for mutations. No tokens are stored in localStorage.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 pt-4 border-t border-white/10">
          <Lock className="w-5 h-5 text-accent-blue mt-0.5 shrink-0" />
          <div>
            <h2 className="font-semibold text-white">Private Media Access</h2>
            <p className="text-sm text-txt-secondary mt-0.5">
              Audio tracks remain private in Google Drive. Authenticated users stream through <code className="text-accent-blue">/api/songs/&#123;id&#125;/stream</code> with HTTP 206 Partial Content seeking.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 pt-4 border-t border-white/10">
          <Server className="w-5 h-5 text-accent-pink mt-0.5 shrink-0" />
          <div>
            <h2 className="font-semibold text-white">Environment Variables</h2>
            <p className="text-sm text-txt-secondary mt-0.5">
              Update <code className="text-accent-blue">MONGODB_URI</code>, <code className="text-accent-blue">GOOGLE_SERVICE_ACCOUNT_JSON_B64</code>, <code className="text-accent-blue">GDRIVE_ROOT_FOLDER_ID</code>, and <code className="text-accent-blue">JWT_SECRET_KEY</code> directly in your backend deployment environment.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
