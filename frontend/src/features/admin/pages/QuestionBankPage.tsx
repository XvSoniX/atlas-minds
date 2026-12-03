import { useEffect, useMemo, useState } from 'react'
import {
  BookOpenCheck,
  ChevronLeft,
  Pencil,
  Plus,
  Search,
  ToggleLeft,
  ToggleRight,
  X,
} from 'lucide-react'
import {
  DIMENSION_LABEL,
  PanelCard,
  PanelHeading,
  PanelState,
  dimensionLabel,
} from '@/components/shared'
import { useDebounce } from '@/hooks'
import { adminApi } from '../api/adminApi'
import { ApiError } from '../api/client'
import { useAsync } from '../hooks/useAsync'
import { QuestionFormDialog } from '../components/QuestionFormDialog'
import {
  AGE_BAND_LABEL,
  AGE_BANDS,
  type AdminQuestion,
  type AdminQuestionInput,
  type AgeBand,
  type QuestionFilters,
} from '../types'

const PAGE_SIZE = 20
const faNumber = new Intl.NumberFormat('fa-IR')

/** Up to five page buttons around the current page, like the reference pagination. */
function pageWindow(current: number, total: number): number[] {
  const size = Math.min(5, total)
  const start = Math.max(0, Math.min(current - Math.floor(size / 2), total - size))
  return Array.from({ length: size }, (_, index) => start + index)
}

export default function QuestionBankPage() {
  const [page, setPage] = useState(0)
  const [ageBand, setAgeBand] = useState<AgeBand>()
  const [dimension, setDimension] = useState<string>()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 350)

  const [editing, setEditing] = useState<AdminQuestion | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const [busyId, setBusyId] = useState<string>()
  const [notice, setNotice] = useState<{ tone: 'ok' | 'critical'; text: string }>()

  // Derived directly from the filters — no state mirroring, so search/filters stay in sync.
  const query = useMemo<QuestionFilters>(
    () => ({
      page,
      size: PAGE_SIZE,
      ageBand,
      dimension,
      search: debouncedSearch.trim() || undefined,
    }),
    [page, ageBand, dimension, debouncedSearch],
  )

  const { data, error, loading, reload } = useAsync(
    (signal) => adminApi.listQuestions(query, signal),
    [query],
  )

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(undefined), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const openDialog = (question: AdminQuestion | null) => {
    setEditing(question)
    setSaveError(undefined)
    setDialogOpen(true)
  }

  const save = async (value: AdminQuestionInput) => {
    setSaving(true)
    setSaveError(undefined)
    try {
      if (editing) {
        await adminApi.updateQuestion(editing.id, value)
        setNotice({ tone: 'ok', text: 'تغییرات سؤال ذخیره شد و منتظر داوری دوباره است.' })
      } else {
        await adminApi.createQuestion(value)
        setNotice({ tone: 'ok', text: 'سؤال جدید به بانک اضافه شد و منتظر داوری است.' })
      }
      setDialogOpen(false)
      reload()
    } catch (cause) {
      setSaveError(cause instanceof ApiError ? cause.title : 'ذخیره انجام نشد. دوباره تلاش کنید.')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (question: AdminQuestion) => {
    setBusyId(question.id)
    setNotice(undefined)
    try {
      await adminApi.setQuestionActive(question.id, !question.active)
      setNotice({
        tone: 'ok',
        text: question.active
          ? `سؤال ${question.code} غیرفعال شد.`
          : `سؤال ${question.code} فعال شد.`,
      })
      reload()
    } catch (cause) {
      setNotice({
        tone: 'critical',
        text: cause instanceof ApiError ? cause.title : 'تغییر وضعیت انجام نشد.',
      })
    } finally {
      setBusyId(undefined)
    }
  }

  const currentPage = data?.page ?? page
  const totalPages = Math.max(data?.totalPages ?? 1, 1)
  const firstRow = data && data.totalElements > 0 ? currentPage * PAGE_SIZE + 1 : 0
  const lastRow = data ? Math.min(firstRow + data.content.length - 1, data.totalElements) : 0

  return (
    <div className="panel-page" dir="rtl">
      <PanelHeading
        title="بانک سؤالات"
        description={
          data
            ? `${faNumber.format(data.totalElements)} گویه در بانک ثبت شده است`
            : 'جست‌وجو، ویرایش و کنترل فعال بودن گویه‌های آزمون'
        }
        actions={
          <button type="button" className="admin-primary-button" onClick={() => openDialog(null)}>
            <Plus size={18} aria-hidden />
            افزودن سؤال جدید
          </button>
        }
      />

      <PanelCard>
        <div className="question-toolbar">
          <label className="admin-search">
            <Search size={18} aria-hidden />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(0)
              }}
              placeholder="جست‌وجو در متن یا کد سؤال…"
              aria-label="جست‌وجو در بانک سؤالات"
            />
            {search && (
              <button type="button" aria-label="پاک کردن جست‌وجو" onClick={() => setSearch('')}>
                <X size={16} aria-hidden />
              </button>
            )}
          </label>

          <div className="admin-filters" role="group" aria-label="فیلتر باند سنی">
            <button
              type="button"
              aria-pressed={!ageBand}
              onClick={() => {
                setAgeBand(undefined)
                setPage(0)
              }}
            >
              همه
            </button>
            {AGE_BANDS.map((band) => (
              <button
                key={band}
                type="button"
                aria-pressed={ageBand === band}
                onClick={() => {
                  setAgeBand(band)
                  setPage(0)
                }}
              >
                {AGE_BAND_LABEL[band]}
              </button>
            ))}
          </div>

          <div className="admin-filters">
            <select
              aria-label="بُعد"
              value={dimension ?? ''}
              onChange={(event) => {
                setDimension(event.target.value || undefined)
                setPage(0)
              }}
            >
              <option value="">همه‌ی ابعاد</option>
              {Object.entries(DIMENSION_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <PanelState
          loading={loading}
          error={error}
          onRetry={reload}
          isEmpty={!!data && data.content.length === 0}
          emptyTitle="سؤالی پیدا نشد"
          emptyHint="فیلترها را تغییر دهید یا سؤال جدید اضافه کنید."
          icon={BookOpenCheck}
        >
          {data && data.content.length > 0 && (
            <>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>شناسه</th>
                      <th>متن سؤال</th>
                      <th className="col-center">باند سنی</th>
                      <th>بُعد</th>
                      <th className="col-center">وضعیت</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.content.map((question) => (
                      <tr key={question.id}>
                        <td className="question-id">{question.code}</td>
                        <td className="question-text">
                          <p className="line-clamp-2 leading-7">{question.text}</p>
                        </td>
                        <td className="col-center whitespace-nowrap">
                          {AGE_BAND_LABEL[question.ageBand]}
                        </td>
                        <td className="whitespace-nowrap">{dimensionLabel(question.dimension)}</td>
                        <td className="col-center">
                          <span
                            className={
                              question.active
                                ? 'question-status is-active'
                                : 'question-status is-draft'
                            }
                          >
                            {question.reviewStatus === 'ACCEPTED' ? (question.active ? 'تأییدشده · فعال' : 'تأییدشده · غیرفعال') : question.reviewStatus === 'NEEDS_REVISION' ? 'نیازمند بازبینی' : question.reviewStatus === 'REJECTED' ? 'ردشده' : 'در انتظار داوری'}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              aria-label={`ویرایش ${question.code}`}
                              onClick={() => openDialog(question)}
                            >
                              <Pencil aria-hidden />
                              ویرایش
                            </button>
                            <button
                              type="button"
                              disabled={busyId === question.id || question.reviewStatus !== 'ACCEPTED'}
                              aria-label={`${question.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'} ${question.code}`}
                              onClick={() => toggleActive(question)}
                            >
                              {question.active ? (
                                <ToggleLeft aria-hidden />
                              ) : (
                                <ToggleRight aria-hidden />
                              )}
                              {question.active ? 'غیرفعال' : 'فعال'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="table-footer">
                <span>
                  نمایش {faNumber.format(firstRow)} تا {faNumber.format(lastRow)} از{' '}
                  {faNumber.format(data.totalElements)} نتیجه
                </span>
                <div className="pagination">
                  <button
                    type="button"
                    aria-label="صفحه قبل"
                    disabled={currentPage === 0}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    <ChevronLeft className="rtl-chevron" size={17} aria-hidden />
                  </button>
                  {pageWindow(currentPage, totalPages).map((index) => (
                    <button
                      key={index}
                      type="button"
                      className={index === currentPage ? 'current' : undefined}
                      aria-current={index === currentPage ? 'page' : undefined}
                      aria-label={`صفحه ${index + 1}`}
                      onClick={() => setPage(index)}
                    >
                      {faNumber.format(index + 1)}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label="صفحه بعد"
                    disabled={currentPage + 1 >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    <ChevronLeft size={17} aria-hidden />
                  </button>
                </div>
              </div>
            </>
          )}
        </PanelState>
      </PanelCard>

      {notice && (
        <div className="admin-toast" role="status" data-tone={notice.tone}>
          {notice.text}
          <button type="button" aria-label="بستن پیام" onClick={() => setNotice(undefined)}>
            <X size={15} aria-hidden />
          </button>
        </div>
      )}

      {dialogOpen && (
        <QuestionFormDialog
          key={editing?.id ?? 'new'}
          question={editing}
          open={dialogOpen}
          saving={saving}
          error={saveError}
          onClose={() => setDialogOpen(false)}
          onSave={save}
        />
      )}
    </div>
  )
}
