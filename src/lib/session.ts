// Demo sessions let anyone explore Evergreen with sample data, no account needed.
// Real accounts sign in through Supabase (see auth.ts).

export const DEMO_SESSION_KEY = 'evergreen-demo-session'
export const AUTH_EVENT = 'evergreen-auth-change'

export function isDemoSession() {
  try {
    return localStorage.getItem(DEMO_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function startDemoSession() {
  try {
    localStorage.setItem(DEMO_SESSION_KEY, '1')
  } catch {
    // Storage blocked: the session lasts until the page reloads.
  }
  window.dispatchEvent(new Event(AUTH_EVENT))
}

export function endDemoSession() {
  try {
    localStorage.removeItem(DEMO_SESSION_KEY)
  } catch {
    // Nothing to clear.
  }
  window.dispatchEvent(new Event(AUTH_EVENT))
}
