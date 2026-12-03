import { useId, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AGE_BAND_LABEL,
  AGE_BANDS,
  type AdminQuestion,
  type AdminQuestionInput,
  type AgeBand,
} from '../types'

interface Props {
  /** `null` opens the dialog in "new question" mode. */
  question: AdminQuestion | null
  open: boolean
  saving: boolean
  error?: string
  onClose: () => void
  onSave: (value: AdminQuestionInput) => void
}

const emptyQuestion: AdminQuestionInput = {
  code: '',
  text: '',
  options: ['', '', '', ''],
  ageBand: 'A',
  dimension: '',
  active: false,
  diagram: null,
  difficulty: 0,
  discrimination: 1,
}

export function QuestionFormDialog({ question, open, saving, error, onClose, onSave }: Props) {
  const [form, setForm] = useState<AdminQuestionInput>(question ?? emptyQuestion)
  const [touched, setTouched] = useState(false)
  const optionsFieldId = useId()
  const filledOptions = form.options.map((option) => option.trim()).filter(Boolean)
  const missing = {
    code: !form.code.trim(),
    text: !form.text.trim(),
    dimension: !form.dimension.trim(),
    options: form.options.length < 2 || form.options.some((option) => !option.trim()),
    answer: (!question || form.options.join('|') !== question.options.join('|')) &&
      (form.correctAnswerIndex === undefined || form.correctAnswerIndex >= form.options.length),
  }
  const valid = !Object.values(missing).some(Boolean)

  const submit = () => {
    setTouched(true)
    if (!valid) return
    onSave({
      ...form,
      code: form.code.trim(),
      dimension: form.dimension.trim(),
      options: filledOptions,
    })
  }

  const setOption = (index: number, value: string) => {
    const options = [...form.options]
    options[index] = value
    setForm({ ...form, options })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="panel-dialog max-h-[88vh] overflow-y-auto sm:max-w-[34rem]">
        <DialogHeader>
          <DialogTitle>{question ? 'ویرایش سؤال' : 'افزودن سؤال به بانک'}</DialogTitle>
          <DialogDescription>کد، متن، بُعد روان‌سنجی و حداقل دو گزینه الزامی است.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="panel-field">
              <span>کد سؤال</span>
              <Input
                dir="ltr"
                disabled={!!question}
                value={form.code}
                aria-invalid={touched && missing.code}
                onChange={(event) => setForm({ ...form, code: event.target.value })}
                placeholder="A-SP-014"
              />
            </label>
            <label className="panel-field">
              <span>بُعد</span>
              <Input
                dir="ltr"
                value={form.dimension}
                aria-invalid={touched && missing.dimension}
                onChange={(event) => setForm({ ...form, dimension: event.target.value })}
                placeholder="spatial_reasoning"
              />
            </label>
          </div>

          <label className="panel-field">
            <span>متن سؤال</span>
            <textarea
              value={form.text}
              aria-invalid={touched && missing.text}
              onChange={(event) => setForm({ ...form, text: event.target.value })}
              placeholder="کدام شکل ادامهٔ الگوی روبه‌رو است؟"
            />
          </label>

          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-semibold" id={optionsFieldId}>
              گزینه‌ها
            </legend>
            {form.options.map((option, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  aria-label={`گزینهٔ ${index + 1}`}
                  value={option}
                  onChange={(event) => setOption(index, event.target.value)}
                />
                {form.options.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`حذف گزینهٔ ${index + 1}`}
                    onClick={() =>
                      setForm({
                        ...form,
                        options: form.options.filter((_, i) => i !== index),
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              data-icon="inline-start"
              onClick={() => setForm({ ...form, options: [...form.options, ''] })}
            >
              <Plus />
              افزودن گزینه
            </Button>
          </fieldset>

          <label className="panel-field">
            <span>گزینهٔ درست {question ? '(برای حفظ پاسخ فعلی خالی بگذارید)' : ''}</span>
            <select value={form.correctAnswerIndex ?? ''} onChange={(event) => setForm({ ...form, correctAnswerIndex: event.target.value === '' ? undefined : Number(event.target.value) })}>
              <option value="">{question ? 'بدون تغییر' : 'انتخاب کنید'}</option>
              {form.options.map((option, index) => <option key={index} value={index}>{String.fromCharCode(65 + index)} · {option || 'گزینهٔ خالی'}</option>)}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="panel-field"><span>سختی سؤال (−۴ تا ۴)</span><Input type="number" step="0.1" min={-4} max={4} value={form.difficulty ?? 0} onChange={(event) => setForm({ ...form, difficulty: Number(event.target.value) })} /></label>
            <label className="panel-field"><span>تمایز سؤال (بیشتر از ۰ تا ۴)</span><Input type="number" step="0.1" min={0.1} max={4} value={form.discrimination ?? 1} onChange={(event) => setForm({ ...form, discrimination: Number(event.target.value) })} /></label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="panel-field">
              <span>باند سنی</span>
              <select
                value={form.ageBand}
                onChange={(event) => setForm({ ...form, ageBand: event.target.value as AgeBand })}
              >
                {AGE_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {AGE_BAND_LABEL[band]}
                  </option>
                ))}
              </select>
            </label>
            <label className="panel-field">
              <span>آدرس تصویر (اختیاری)</span>
              <Input
                dir="ltr"
                value={form.diagram ?? ''}
                onChange={(event) => setForm({ ...form, diagram: event.target.value || null })}
                placeholder="/media/items/A-SP-014.png"
              />
            </label>
          </div>

          <p className="text-sm text-muted-foreground">سؤال پس از تأیید نهایی داور برای آزمون فعال می‌شود. ویرایش سؤال آن را دوباره به صف داوری می‌فرستد.</p>

          {touched && !valid && (
            <p role="alert" className="text-sm text-destructive">
              کد، متن، بُعد، گزینه‌ها و پاسخ درست سؤال جدید را کامل کنید.
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            انصراف
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? 'در حال ذخیره…' : question ? 'ذخیرهٔ تغییرات' : 'افزودن سؤال'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
