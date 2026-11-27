import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export const SCHOOL_ID = '00000000-0000-0000-0000-000000000001'

export const ROLE_LABELS = {
  admin: 'Administrador',
  secretaria: 'Secretaria',
  professor: 'Professor',
  financeiro: 'Financeiro',
}

export function getCurrentUser() {
  return supabase.auth.getUser()
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  await supabase.auth.signOut()
}
