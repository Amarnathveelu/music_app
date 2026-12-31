import { getApiBase } from './api'

export function getImageUrl(driveFileId) {
  if (!driveFileId) return null
  return `${getApiBase()}/api/public/media/${encodeURIComponent(driveFileId)}`
}

export function getStreamUrl(songId) {
  if (!songId) return null
  return `${getApiBase()}/api/songs/${encodeURIComponent(songId)}/stream`
}
