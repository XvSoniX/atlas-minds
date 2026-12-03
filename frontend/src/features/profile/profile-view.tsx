import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronLeft,
  CircleHelp,
  MessageCircle,
  Pencil,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { AccountActions } from '@/components/layout/account-actions'
import { GlassBackdrop } from '@/components/layout/glass-backdrop'
import { formatFaDate } from '@/lib/fa-date'
import { ageAtTehranDate, isoToJalali, jalaliToIso, persianDigits } from '@/lib/jalali-date'
import { SupportPanel } from '@/features/business/SupportPanel'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import '@/styles/profile.css'

type ProfileData = {
  firstName: string
  lastName: string
  birthDate: string
}

const INITIAL_PROFILE: ProfileData = {
  firstName: '',
  lastName: '',
  birthDate: '',
}

const PROFILE_STORAGE_KEY = 'atlasmind_profile_draft'
const LEGACY_PROFILE_STORAGE_KEY = 'mindatlas_profile_draft'

function loadProfile(): ProfileData {
  if (typeof window === 'undefined') return INITIAL_PROFILE
  try {
    const stored =
      window.localStorage.getItem(PROFILE_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_PROFILE_STORAGE_KEY)
    return stored
      ? { ...INITIAL_PROFILE, ...(JSON.parse(stored) as Partial<ProfileData>) }
      : INITIAL_PROFILE
  } catch {
    return INITIAL_PROFILE
  }
}

function formatBirthDate(dateValue: string): string {
  if (!dateValue) return 'ثبت نشده'
  return formatFaDate(`${dateValue}T00:00:00`)
}

export function ProfileView() {
  const [profile, setProfile] = useState<ProfileData>(loadProfile)
  const [draft, setDraft] = useState<ProfileData>(loadProfile)
  const [editing, setEditing] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const age = useMemo(() => ageAtTehranDate(profile.birthDate), [profile.birthDate])
  const draftAge = useMemo(() => ageAtTehranDate(jalaliToIso(draft.birthDate) || ''), [draft.birthDate])
  const fullName = `${profile.firstName} ${profile.lastName}`.trim() || 'کاربر اطلس‌مایند'
  const initials = `${profile.firstName.slice(0, 1)}${profile.lastName.slice(0, 1)}` || 'م'

  function startEditing() {
    setDraft({ ...profile, birthDate: isoToJalali(profile.birthDate) })
    setEditing(true)
    setMessage('')
    setError('')
  }

  function cancelEditing() {
    setDraft(profile)
    setEditing(false)
    setError('')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (!draft.firstName.trim() || !draft.lastName.trim() || !draft.birthDate) {
      setError('لطفاً هر سه فیلد را کامل کنید.')
      return
    }
    const birthDate = jalaliToIso(draft.birthDate)
    if (!birthDate || draftAge === null) {
      setError('تاریخ تولد شمسی معتبر وارد کنید؛ تاریخ نمی‌تواند در آینده باشد.')
      return
    }

    const updatedProfile = {
      firstName: draft.firstName.trim(),
      lastName: draft.lastName.trim(),
      birthDate,
    }
    setProfile(updatedProfile)
    setDraft(updatedProfile)
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(updatedProfile))
    setEditing(false)
    setMessage(
      'تغییرات در این مرورگر ذخیره شد. برای همگام‌سازی حساب در دستگاه‌های دیگر، اتصال به بک‌اند لازم است.',
    )
  }

  return (
    <GlassBackdrop className="profile-page" shapes>
      <div className="profile-layout" dir="rtl">
        <AppSidebar />

        <main className="profile-main" id="profile-content">
          <header className="profile-topbar">
            <div className="profile-breadcrumb">
              <span>خانه</span>
              <ChevronLeft />
              <strong>پروفایل کاربری</strong>
            </div>
            <div className="profile-topbar-tools">
              <button
                type="button"
                className="profile-support-icon"
                aria-label="ارتباط با پشتیبانی"
                title="ارتباط با پشتیبانی"
                onClick={() => setSupportOpen(true)}
              >
                <MessageCircle />
              </button>
              <AccountActions />
            </div>
          </header>

          <section className="profile-heading">
            <div>
              <span className="eyebrow">
                <span /> فضای شخصی تو
              </span>
              <h1>پروفایل کاربری</h1>
              <p>اطلاعاتت رو مدیریت کن و مسیر رشدت رو ادامه بده.</p>
            </div>
          </section>

          <section className="profile-hero glass">
            <div className="hero-orb hero-orb-one" />
            <div className="hero-orb hero-orb-two" />
            <div className="hero-identity">
              <div className="profile-avatar-wrap">
                <div className="profile-avatar">{initials}</div>
                <span className="avatar-edit">
                  <Pencil />
                </span>
              </div>
              <div className="hero-copy">
                <h2>{fullName}</h2>
                <p>
                  عضو جامعه اطلس‌مایند <Sparkles />
                </p>
                <span className="profile-status">
                  <i /> حساب کاربری
                </span>
              </div>
            </div>
            <div className="hero-summary">
              <div className="summary-item">
                <span className="summary-icon purple">
                  <UserRound />
                </span>
                <span>
                  <small>نام و نام خانوادگی</small>
                  <strong>{fullName}</strong>
                </span>
              </div>
              <div className="summary-item">
                <span className="summary-icon cyan">
                  <CalendarDays />
                </span>
                <span>
                  <small>تاریخ تولد</small>
                  <strong>{formatBirthDate(profile.birthDate)}</strong>
                </span>
              </div>
              <div className="summary-item">
                <span className="summary-icon blue">
                  <ShieldCheck />
                </span>
                <span>
                  <small>وضعیت سنی</small>
                  <strong>{age === null ? 'تکمیل نشده' : `${age} سال`}</strong>
                </span>
              </div>
            </div>
          </section>

          <div className="profile-content-grid">
            <section className="profile-form-card glass" id="account-info">
              <div className="section-title-row">
                <div className="section-title-icon">
                  <UserRound />
                </div>
                <div>
                  <h2>اطلاعات شخصی</h2>
                  <p>اطلاعات پایه حساب کاربری خودت رو مدیریت کن.</p>
                </div>
                {!editing && (
                  <button className="edit-profile-button" onClick={startEditing} type="button">
                    <Pencil /> ویرایش اطلاعات
                  </button>
                )}
              </div>

              {message && (
                <div className="profile-feedback success" role="status">
                  <Check />
                  {message}
                </div>
              )}
              {error && (
                <div className="profile-feedback error" role="alert">
                  <CircleHelp />
                  {error}
                </div>
              )}

              {editing ? (
                <form className="profile-form" onSubmit={handleSubmit} noValidate>
                  <div className="profile-fields-row">
                    <label className="profile-field">
                      <span>نام</span>
                      <input
                        autoComplete="given-name"
                        value={draft.firstName}
                        onChange={(event) => setDraft({ ...draft, firstName: event.target.value })}
                        placeholder="نام خود را وارد کن"
                      />
                    </label>
                    <label className="profile-field">
                      <span>نام خانوادگی</span>
                      <input
                        autoComplete="family-name"
                        value={draft.lastName}
                        onChange={(event) => setDraft({ ...draft, lastName: event.target.value })}
                        placeholder="نام خانوادگی خود را وارد کن"
                      />
                    </label>
                  </div>
                  <label className="profile-field birth-field">
                    <span>تاریخ تولد</span>
                    <div className="date-input-wrap">
                      <CalendarDays />
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="۱۳۷۰/۰۱/۰۱"
                        value={persianDigits(draft.birthDate)}
                        onChange={(event) => setDraft({ ...draft, birthDate: event.target.value })}
                      />
                    </div>
                    <small>تاریخ را به شمسی و به شکل سال/ماه/روز وارد کنید.</small>
                  </label>
                  {draft.birthDate && (
                    <div
                      className={`age-hint ${draftAge !== null ? 'valid' : 'invalid'}`}
                    >
                      {draftAge !== null ? (
                        <Check />
                      ) : (
                        <CircleHelp />
                      )}
                      {draftAge !== null ? `${draftAge.toLocaleString('fa-IR')} سال` : 'تاریخ معتبر وارد کنید'}
                    </div>
                  )}
                  <div className="profile-form-actions">
                    <button className="save-profile-button" type="submit">
                      <Save /> ذخیره تغییرات
                    </button>
                    <button className="cancel-profile-button" type="button" onClick={cancelEditing}>
                      <X /> انصراف
                    </button>
                  </div>
                </form>
              ) : (
                <div className="profile-details">
                  <div className="detail-row">
                    <span className="detail-icon">
                      <UserRound />
                    </span>
                    <span className="detail-label">نام</span>
                    <strong>{profile.firstName || 'تکمیل نشده'}</strong>
                  </div>
                  <div className="detail-row">
                    <span className="detail-icon">
                      <UsersRound />
                    </span>
                    <span className="detail-label">نام خانوادگی</span>
                    <strong>{profile.lastName || 'تکمیل نشده'}</strong>
                  </div>
                  <div className="detail-row">
                    <span className="detail-icon">
                      <CalendarDays />
                    </span>
                    <span className="detail-label">تاریخ تولد</span>
                    <strong>{formatBirthDate(profile.birthDate)}</strong>
                  </div>
                  <div className="profile-empty-tip">
                    <Sparkles />
                    <span>اطلاعاتت رو کامل کن تا تجربه شخصی‌تری در اطلس‌مایند داشته باشی.</span>
                    <button type="button" onClick={startEditing}>
                      تکمیل پروفایل <ArrowLeft />
                    </button>
                  </div>
                </div>
              )}
            </section>

            <aside className="profile-side-column">
              <section className="profile-age-card glass">
                <div className="age-card-icon">
                  <ShieldCheck />
                </div>
                <div>
                  <h3>محدوده سنی آزمون</h3>
                  <p>محدوده ۸ تا ۱۸ سال برای فرزند هنگام ثبت اعمال می‌شود، نه برای حساب والد یا مدیر.</p>
                </div>
                <div className="age-range">
                  <span>۸ سال</span>
                  <div>
                    <i />
                  </div>
                  <span>۱۸ سال</span>
                </div>
              </section>
              <section className="profile-help-card glass" id="help">
                <span className="help-icon">
                  <CircleHelp />
                </span>
                <h3>به راهنمایی نیاز داری؟</h3>
                <p>اگر برای تکمیل اطلاعاتت سوالی داری، از راهنمای اطلس‌مایند کمک بگیر.</p>
                <button
                  type="button"
                  className="profile-support-icon"
                  aria-label="ارتباط با پشتیبانی"
                  title="ارتباط با پشتیبانی"
                  onClick={() => setSupportOpen(true)}
                >
                  <MessageCircle />
                </button>
              </section>
            </aside>
          </div>
        </main>
      </div>
      <Dialog open={supportOpen} onOpenChange={setSupportOpen}><DialogContent className="profile-support-dialog" dir="rtl"><DialogTitle className="sr-only">پشتیبانی</DialogTitle><SupportPanel /></DialogContent></Dialog>
    </GlassBackdrop>
  )
}
