import { createClient } from '@supabase/supabase-js'

// Public settings only: the project URL and the publishable (or legacy anon) key.
// Never put a secret or service-role key in the browser.
const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim()

export const isSupabaseConfigured = Boolean(url && key)

export const supabase = url && key ? createClient(url, key) : null

export function db() {
  if (!supabase) throw new Error('Supabase has not been configured. Add the project URL and publishable key to .env.local, then restart the app.')
  return supabase
}

export function errorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) return String(error.message)
  return 'Something went wrong. Please try again.'
}
