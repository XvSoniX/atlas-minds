import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '../components/AuthLayout'
import { FormError } from '../components/fields'
import { refreshSession } from '../lib/token-store'

export function RefreshPage() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function renew() {
    setBusy(true)
    setError('')
    try {
      const token = await refreshSession()
      navigate(token ? '/profile' : '/login', { replace: true })
    } catch {
      setError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthLayout title="تمدید نشست" description="برای ادامه مسیر، نشست حساب خود را به‌روز کنید."
      footer={<Link to="/login" className="text-primary hover:underline">بازگشت به ورود</Link>}>
      <div className="space-y-5 text-center">
        <RefreshCw size={44} className="mx-auto text-primary" aria-hidden="true" />
        <FormError>{error}</FormError>
        <Button type="button" className="auth-submit gradient-button w-full" disabled={busy} onClick={renew}>
          {busy ? 'در حال تمدید…' : 'تمدید نشست'}
        </Button>
      </div>
    </AuthLayout>
  )
}
