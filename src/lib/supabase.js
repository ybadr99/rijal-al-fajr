import { createClient } from '@supabase/supabase-js'

function clean(value) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/^['"]+|['"]+$/g, '').trim()
}

const supabaseUrl = clean(import.meta.env.VITE_SUPABASE_URL)
const supabaseAnonKey = clean(import.meta.env.VITE_SUPABASE_ANON_KEY)

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null
