'use client'

import { useRouter } from 'next/navigation'

import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'

export function LogoutButton() {
  const router = useRouter()

  const logout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
    // The shared header is rendered by a server layout, so refresh it explicitly.
    router.refresh()
  }

  return (
    <Button variant="ghost" size="sm" onClick={logout}>
      로그아웃
    </Button>
  )
}
