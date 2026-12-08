import { createClient } from '@supabase/supabase-js'

import { SUPABASE_URL, SUPABASE_KEY } from '../config'

// The publishable key is SAFE to put in a website: it can only do what the
// Row Level Security rules in supabase/schema.sql allow.
const url = SUPABASE_URL
const anonKey = SUPABASE_KEY

export const isConfigured = Boolean(url && anonKey)

export const supabase = isConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null

// Turns a Supabase/Postgres error into a friendly sentence for the screen.
export function friendlyError(error) {
  if (!error) return ''
  const msg = error.message || String(error)
  if (msg.includes('Token has expired') || msg.includes('invalid')) {
    return 'That code is wrong or has expired. Try again or send a new one.'
  }
  if (msg.includes('rate limit')) return 'Too many tries. Please wait a minute and try again.'
  if (msg.includes('Failed to fetch')) return 'No internet connection. Check your Wi-Fi and try again.'
  return msg
}
