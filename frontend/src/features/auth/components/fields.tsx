import { useId, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { IdentifierType } from '../types'

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <div
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {children}
    </div>
  )
}

export function FormSuccess({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <div
      role="status"
      className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground"
    >
      {children}
    </div>
  )
}

interface FieldProps {
  label: string
  error?: string
  children: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode
}

export function Field({ label, error, children }: FieldProps) {
  const id = useId()
  const errId = `${id}-err`
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? errId : undefined })}
      {error && (
        <p id={errId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

interface PasswordFieldProps {
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
  autoComplete: 'current-password' | 'new-password'
}

export function PasswordField({ label, value, onChange, error, autoComplete }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <Field label={label} error={error}>
      {(a11y) => (
        <div className="relative">
          <Input
            {...a11y}
            type={visible ? 'text' : 'password'}
            dir="ltr"
            className="pr-3 pl-16 text-start"
            autoComplete={autoComplete}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            maxLength={128}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute inset-y-0 left-0 h-full px-3 text-xs"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'مخفی‌کردن رمز عبور' : 'نمایش رمز عبور'}
          >
            {visible ? 'مخفی' : 'نمایش'}
          </Button>
        </div>
      )}
    </Field>
  )
}

interface IdentifierFieldsProps {
  type: IdentifierType
  onTypeChange: (t: IdentifierType) => void
  value: string
  onChange: (v: string) => void
  error?: string
}

export function IdentifierFields({
  type,
  onTypeChange,
  value,
  onChange,
  error,
}: IdentifierFieldsProps) {
  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="نوع شناسه"
        className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-sm"
      >
        {(['EMAIL', 'USERNAME'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={type === t}
            onClick={() => onTypeChange(t)}
            className={`rounded-md py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              type === t
                ? 'bg-background font-medium shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t === 'EMAIL' ? 'ایمیل' : 'نام کاربری'}
          </button>
        ))}
      </div>
      <Field label={type === 'EMAIL' ? 'ایمیل' : 'نام کاربری'} error={error}>
        {(a11y) => (
          <Input
            {...a11y}
            dir="ltr"
            className="text-start"
            inputMode={type === 'EMAIL' ? 'email' : 'text'}
            autoComplete={type === 'EMAIL' ? 'email' : 'username'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            maxLength={255}
          />
        )}
      </Field>
    </div>
  )
}
