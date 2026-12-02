import { Link } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import { ROUTE_PATHS } from '@/config'

/**
 * Rendered by `RoleGuard` when a signed-in user lacks the required role.
 * Unlike the 404 page it is a real route (`/forbidden`) so the URL stays meaningful.
 */
export function ForbiddenView() {
  return (
    <main
      data-slot="forbidden-view"
      className="glass-canvas flex min-h-svh items-center justify-center p-4"
      dir="rtl"
    >
      <section className="glass w-full max-w-[26rem] rounded-[2rem] p-8 text-center">
        <span className="mx-auto mb-5 grid size-16 place-items-center rounded-3xl bg-destructive/10 text-destructive">
          <ShieldAlert size={32} strokeWidth={1.6} />
        </span>
        <h1 className="text-2xl font-bold">دسترسی مجاز نیست</h1>
        <p className="mt-2 text-sm leading-8 text-muted-foreground">
          حساب شما برای مشاهدهٔ این بخش نقش لازم را ندارد. اگر فکر می‌کنید اشتباهی رخ داده، با مدیر
          سامانه تماس بگیرید.
        </p>
        <Link
          to={ROUTE_PATHS.HOME}
          className="gradient-button mt-6 inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-semibold"
        >
          بازگشت به خانه
        </Link>
      </section>
    </main>
  )
}
