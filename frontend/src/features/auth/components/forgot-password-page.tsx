import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { AlertCircle, ArrowLeft, MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/services/api'
import { authApi } from '../api/auth.api'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMsg(null)
    setMessage(null)
    setIsSending(true)
    try {
      await authApi.forgotPassword({ email: email.trim() })
      setMessage(
        'اگر حسابی با این ایمیل باشد، دستور بازیابی ارسال شده است. تا وقتی MAIL_HOST خالی است ایمیل واقعی فرستاده نمی‌شود. حساب‌های دمو با رمز سید وارد می‌شوند.',
      )
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'ارسال دستور بازیابی ناموفق بود.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-canvas p-4">
      <Card className="w-full max-w-md rounded-3xl">
        <CardHeader>
          <CardTitle className="text-base">بازیابی رمز</CardTitle>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-3">
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ایمیل حساب"
              required
            />
            {message && (
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <MailCheck className="mt-0.5 size-4 shrink-0" />
                <span>{message}</span>
              </p>
            )}
            {errorMsg && (
              <p className="flex items-center gap-2 text-xs text-destructive">
                <AlertCircle className="size-4" />
                <span>{errorMsg}</span>
              </p>
            )}
          </CardContent>
          <CardFooter className="flex items-center justify-between">
            <Link to="/login" className="flex items-center gap-1 text-xs text-muted-foreground">
              <ArrowLeft className="size-3.5" />
              بازگشت به ورود
            </Link>
            <Button type="submit" disabled={isSending}>
              {isSending ? 'در حال ارسال...' : 'ارسال دستور'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
