import { createClient } from '@supabase/supabase-js'
// The publishable key is meant to be visible in a website. The database rules, not this key, protect her data.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, pub = import.meta.env.VITE_SUPABASE_KEY as string | undefined
export const demo = import.meta.env.VITE_DEMO === '1'
export const sb = !demo && url && pub ? createClient(url, pub, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null
