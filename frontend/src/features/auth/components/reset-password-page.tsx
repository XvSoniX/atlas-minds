import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/services/api'
import { authApi } from '../api/auth.api'

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const [token, setToken] = useState(params.get('token') ?? '')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setErrorMsg(null)
    setMessage(null)
    setIsSaving(true)
    try {
      await authApi.resetPassword({ token: token.trim(), newPassword: password })
      setMessage('رمز تازه ذخیره شد. با همان رمز وارد شوید.')
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'بازنشانی رمز ناموفق بود.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-canvas p-4">
      <Card className="w-full max-w-md rounded-3xl">
        <CardHeader>
          <CardTitle className="text-base">رمز تازه</CardTitle>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-3">
            <Input value={token} onChange={(event) => setToken(event.target.value)} placeholder="توکن بازیابی" required />
            <Input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="رمز تازه"
              required
            />
            {message && <p className="text-xs text-muted-foreground">{message}</p>}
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
              ورود
            </Link>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'در حال ذخیره...' : 'ذخیره رمز'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
