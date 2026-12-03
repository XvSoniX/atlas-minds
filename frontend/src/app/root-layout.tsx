import { Outlet } from 'react-router'
import { BackButton } from '@/components/shared/back-button'
import { ThemeToggle } from '@/components/shared/theme-toggle'

/** Wraps every route with the app-wide floating controls. */
export function RootLayout() {
  return (
    <>
      <Outlet />
      <BackButton />
      <ThemeToggle />
    </>
  )
}
