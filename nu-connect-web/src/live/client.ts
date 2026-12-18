import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const liveClient = url && key ? createClient(url, key, {
  auth: { persistSession: true, detectSessionInUrl: false, storageKey: 'nu-connect-live' },
}) : null;
