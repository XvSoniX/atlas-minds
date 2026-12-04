import { Outlet } from 'react-router'
import { BackButton } from '@/components/shared/back-button'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { FloatingSupport } from '@/features/business/FloatingSupport'

/** Wraps every route with the app-wide floating controls. */
export function RootLayout() {
  return (
    <>
      <Outlet />
      <BackButton />
      <ThemeToggle />
      <FloatingSupport />
    </>
  )
}
