import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

export function useProfile() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load(userId) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()
      if (!cancelled) {
        if (error) console.error(error)
        setProfile(data ?? null)
        setLoading(false)
      }
    }

    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) load(data.user.id)
      else if (!cancelled) setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setProfile(null)
        setLoading(false)
      } else if (session?.user) {
        load(session.user.id)
      }
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [])

  return { profile, loading }
}
