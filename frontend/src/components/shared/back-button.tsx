import { useLocation, useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'

/**
 * Floating "back" control shown on every page except the landing page.
 * It walks the history when there is somewhere to go and falls back to home.
 */
export function BackButton() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  if (pathname === '/') return null

  return (
    <button
      type="button"
      className="back-button"
      onClick={() => {
        if (window.history.state?.idx > 0) navigate(-1)
        else navigate('/')
      }}
      aria-label="بازگشت به صفحه قبل"
    >
      <ArrowRight aria-hidden="true" />
      <span>بازگشت</span>
    </button>
  )
}
