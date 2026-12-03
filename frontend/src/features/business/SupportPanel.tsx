import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { request } from './api'
import './workspace.css'

type Ticket = { id: string; userId: string; subject: string; message: string; reply: string | null; createdAt: string }

export function SupportPanel({ admin = false }: { admin?: boolean }) {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [reply, setReply] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const path = admin ? 'auth/admin/support/tickets' : 'auth/support/tickets'
  const load = useCallback(async () => { setTickets(await request<Ticket[]>(path)) }, [path])
  useEffect(() => { load().catch((reason: Error) => setError(reason.message)).finally(() => setLoading(false)) }, [load])

  const perform = async (operation: () => Promise<unknown>, success: string) => {
    setBusy(true); setError(''); setNotice('')
    try {
      await operation(); setNotice(success)
      try { await load() } catch { setError('پیام ثبت شد، اما دریافت فهرست تازه ناموفق بود.') }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'ثبت پیام ناموفق بود.') }
    finally { setBusy(false) }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void perform(async () => { await request(path, 'POST', { subject: subject.trim(), message: message.trim() }); setSubject(''); setMessage('') }, 'درخواست پشتیبانی ثبت شد.')
  }
  return <section className="business-card glass" id={admin ? 'admin-support' : 'support'}>
    <h2>{admin ? 'درخواست‌های پشتیبانی' : 'پشتیبانی'}</h2>
    <p>{admin ? 'درخواست کاربران را بررسی کنید و پاسخ دهید.' : 'درخواست خود را ثبت کنید؛ پاسخ ادمین در همین قسمت نمایش داده می‌شود.'}</p>
    {error && <div className="profile-feedback error" role="alert">{error}</div>}
    {notice && <div className="profile-feedback success" role="status">{notice}</div>}
    {!admin && <form className="business-form" onSubmit={submit}>
      <label className="business-field"><span>موضوع</span><input required maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
      <label className="business-field"><span>پیام</span><textarea required maxLength={4000} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} /></label>
      <button className="business-button" disabled={busy || !subject.trim() || !message.trim()}>ارسال درخواست</button>
    </form>}
    {loading ? <p role="status">در حال دریافت درخواست‌ها…</p> : !error && !tickets.length && <p>درخواستی ثبت نشده است.</p>}
    {tickets.map((ticket) => <article className="support-ticket" key={ticket.id}>
      <strong>{ticket.subject}</strong><small>{new Date(ticket.createdAt).toLocaleString('fa-IR')} · {ticket.reply ? 'پاسخ داده شده' : 'در انتظار پاسخ'}</small>
      {admin && <small dir="ltr">{ticket.userId}</small>}
      <p>{ticket.message}</p>
      {ticket.reply ? <p><strong>پاسخ پشتیبانی: </strong>{ticket.reply}</p> : admin && <form className="business-form" onSubmit={(event) => { event.preventDefault(); const text = reply[ticket.id]?.trim(); if (text) void perform(() => request(`${path}/${ticket.id}/reply`, 'POST', { message: text }), 'پاسخ ارسال شد.') }}><label className="business-field"><span>پاسخ</span><textarea required maxLength={4000} rows={3} value={reply[ticket.id] || ''} onChange={(event) => setReply({ ...reply, [ticket.id]: event.target.value })} /></label><button className="business-button" disabled={busy || !reply[ticket.id]?.trim()}>ارسال پاسخ</button></form>}
    </article>)}
  </section>
}
