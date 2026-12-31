const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`))
  return match ? decodeURIComponent(match[2]) : null
}

let inMemoryCsrf = null

export function setCsrfToken(token) {
  inMemoryCsrf = token || null
}

export function getApiBase() {
  return API_BASE
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  const isFormData = options.body instanceof FormData
  const headers = { ...(options.headers || {}) }

  if (!isFormData && options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }

  // Attach double-submit CSRF token for cookie-authenticated mutations
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = getCookie('auralis_csrf') || inMemoryCsrf
    if (csrf) {
      headers['X-CSRF-Token'] = csrf
    }
  }

  const url = `${API_BASE}${path}`
  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'include',
    body: isFormData
      ? options.body
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  })

  if (response.status === 204) {
    return null
  }

  let data = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null)
  } else {
    const text = await response.text().catch(() => '')
    data = text ? { detail: text } : null
  }

  if (data && data.csrf_token) {
    setCsrfToken(data.csrf_token)
  }

  if (!response.ok) {
    const msg =
      (Array.isArray(data?.detail) ? data.detail[0]?.msg : data?.detail) ||
      data?.message ||
      `Request failed (${response.status})`
    throw new ApiError(msg, response.status, data)
  }

  return data
}
