import { Link } from 'react-router'
import { RegisterForm } from './register-form'

export function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-canvas p-4">
      <div className="mb-6 text-center">
        <Link to="/" className="inline-block text-xs font-semibold text-brand hover:underline">
          ← بازگشت به صفحه اصلی
        </Link>
      </div>
      <RegisterForm />
    </div>
  )
}
