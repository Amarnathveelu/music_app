import React, { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, HardDrive, Loader2, RefreshCw } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { formatBytes } from '../../lib/format'
import { useToastStore } from '../../store/authStore'

export default function AdminStoragePage() {
  const toast = useToastStore((s) => s.push)
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState(null)

  const checkStatus = () => {
    setLoading(true)
    apiRequest('/api/admin/storage/status')
      .then((d) => setStatus(d))
      .catch((err) => toast(err.message || 'Status check failed', 'error'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { checkStatus() }, [])

  const handleSync = async () => {
    setSyncing(true)
    setSyncResult(null)
    try {
      const res = await apiRequest('/api/admin/storage/sync', { method: 'POST' })
      setSyncResult(res)
      toast(res.synced ? 'Metadata synced to Google Drive' : 'Sync completed with warnings', res.synced ? 'success' : 'info')
    } catch (err) {
      toast(err.message || 'Metadata sync failed', 'error')
    } finally {
      setSyncing(false)
    }
  }

  const drive = status?.drive || {}
  const counts = status?.counts || {}

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Google Drive Storage</h1>
          <p className="text-sm text-txt-secondary">Private storage connection test, usage counts, and JSON metadata sync.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={checkStatus} disabled={loading} className="btn-glass text-xs">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Test Connection
          </button>
          <button type="button" onClick={handleSync} disabled={syncing} className="btn-primary text-xs">
            {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <HardDrive className="w-4 h-4" />}
            Sync Metadata JSON
          </button>
        </div>
      </div>

      {/* Connection Status */}
      <div className="glass-panel rounded-3xl p-6 flex items-start gap-4">
        {drive.connected ? (
          <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-7 h-7 text-amber-400 shrink-0 mt-0.5" />
        )}
        <div>
          <h2 className="font-semibold text-white text-lg">
            {drive.connected ? 'Connected to Private Google Drive' : 'Google Drive Not Connected'}
          </h2>
          <p className="text-sm text-txt-secondary mt-1">{drive.message || 'Run a connection test to verify Service Account access.'}</p>
          {drive.root_folder_name && (
            <p className="text-xs text-accent-blue mt-2">Root folder: {drive.root_folder_name}</p>
          )}
        </div>
      </div>

      {/* Storage Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-txt-secondary">Stored Songs</p>
          <p className="font-display text-2xl font-bold text-white mt-1">{counts.stored_songs ?? 0}</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-txt-secondary">Audio Size</p>
          <p className="font-display text-2xl font-bold text-white mt-1">{formatBytes(counts.audio_storage_bytes)}</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-txt-secondary">Album Covers</p>
          <p className="font-display text-2xl font-bold text-white mt-1">{counts.album_covers ?? 0}</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <p className="text-xs text-txt-secondary">Artist Images</p>
          <p className="font-display text-2xl font-bold text-white mt-1">{counts.artist_images ?? 0}</p>
        </div>
      </div>

      {syncResult && (
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <h3 className="text-sm font-semibold text-white">Latest Sync Result</h3>
          <pre className="text-xs text-txt-secondary overflow-x-auto bg-black/30 rounded-xl p-4">
            {JSON.stringify(syncResult, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}
