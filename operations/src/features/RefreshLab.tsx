'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export function RefreshLab() {
  const router = useRouter()
  useEffect(() => {
    const refresh = () => router.refresh()
    const timer = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [router])
  return (
    <button className="secondary" onClick={() => router.refresh()}>
      Refresh readings
    </button>
  )
}
