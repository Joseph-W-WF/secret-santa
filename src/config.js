// Supabase connection details.
// These are PUBLIC values: the publishable key is designed to be shipped in
// the website. What people can actually do is controlled by the Row Level
// Security rules in supabase/schema.sql, not by hiding this key.
// You can override them with a .env file (see .env.example).
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://zcwblmvwaljejruvsynr.supabase.co'
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_t9jTVVzej89-MKVcXwNFZQ_hpKr-uF6'
