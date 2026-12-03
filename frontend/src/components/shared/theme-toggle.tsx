import { useLayoutEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { STORAGE_KEYS } from '@/config'

function initialDark(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.THEME_PREFERENCE)
    if (saved === 'dark' || saved === 'light') return saved === 'dark'
  } catch { /* Storage unavailable. */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

export function ThemeToggle() {
  const [dark, setDark] = useState(initialDark)
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  function toggle() {
    const next = !dark
    setDark(next)
    try {
      window.localStorage.setItem(STORAGE_KEYS.THEME_PREFERENCE, next ? 'dark' : 'light')
    } catch { /* Storage unavailable. */ }
  }

  return (
    <button className="theme-toggle" type="button" onClick={toggle} aria-pressed={dark}
      aria-label={dark ? 'فعال کردن تم روشن' : 'فعال کردن تم تیره'}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </button>
  )
}
