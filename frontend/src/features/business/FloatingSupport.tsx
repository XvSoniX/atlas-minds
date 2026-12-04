import { useState } from 'react'
import { Link } from 'react-router'
import { MessageCircle } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth'
import { SupportPanel } from './SupportPanel'
import './floating-support.css'

export function FloatingSupport() {
  const [open, setOpen] = useState(false)
  const { status } = useAuth()
  return (
    <>
      <button type="button" className="floating-support" aria-label="ارتباط با پشتیبانی"
        title="پشتیبانی" onClick={() => setOpen(true)}><MessageCircle aria-hidden="true" /></button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="floating-support-dialog" dir="rtl">
          <DialogTitle>پشتیبانی</DialogTitle>
          {status === 'authenticated' ? <SupportPanel /> :
            <p>برای ثبت درخواست پشتیبانی و دیدن پاسخ‌ها، <Link to="/login" onClick={() => setOpen(false)}>وارد حساب شوید</Link>.</p>}
        </DialogContent>
      </Dialog>
    </>
  )
}
