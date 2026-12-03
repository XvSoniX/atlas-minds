import { useState, type ReactNode } from 'react'
import { Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PanelCard, PanelSectionTitle } from '@/components/shared'

const ORG_STORAGE_KEY = 'nm.clinician.orgId'

/** Dev-only placeholder so the workbench is browsable before consulting-service exists. */
const DEV_ORG_ID = import.meta.env.DEV ? '6f1c0a3e-7b2d-4e91-9c4a-1d8e5a0b2f11' : ''

function readOrgId(): string {
  try {
    return window.localStorage.getItem(ORG_STORAGE_KEY) ?? DEV_ORG_ID
  } catch {
    return DEV_ORG_ID
  }
}

/**
 * consulting-service scopes every request by organization (`org_id`) and the auth token only
 * carries roles, not the membership. Until the membership endpoint exists, the clinician picks
 * their organisation once and it is remembered locally.
 */
export function OrgGate({ children }: { children: (orgId: string) => ReactNode }) {
  const [orgId, setOrgId] = useState(readOrgId)
  const [draft, setDraft] = useState(orgId)

  if (!orgId) {
    return (
      <PanelCard>
        <PanelSectionTitle
          icon={Building2}
          title="انتخاب سازمان"
          description="میزکار مشاور روی داده‌های سازمانی کار می‌کند. شناسهٔ سازمان خود را وارد کنید؛ تا زمان افزودن سرویس عضویت، این مقدار در همین مرورگر ذخیره می‌شود."
        />
        <form
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault()
            const next = draft.trim()
            if (!next) return
            try {
              window.localStorage.setItem(ORG_STORAGE_KEY, next)
            } catch {
              /* storage unavailable: keep it in memory for this session */
            }
            setOrgId(next)
          }}
        >
          <label className="panel-field">
            <span>شناسهٔ سازمان (UUID)</span>
            <Input
              dir="ltr"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="6f1c0a3e-7b2d-4e91-9c4a-1d8e5a0b2f11"
            />
          </label>
          <Button type="submit" disabled={!draft.trim()}>
            تأیید سازمان
          </Button>
        </form>
      </PanelCard>
    )
  }

  return (
    <>
      {children(orgId)}
      <div className="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          data-icon="inline-start"
          onClick={() => {
            try {
              window.localStorage.removeItem(ORG_STORAGE_KEY)
            } catch {
              /* ignore */
            }
            setDraft('')
            setOrgId('')
          }}
        >
          <Building2 />
          تغییر سازمان
        </Button>
      </div>
    </>
  )
}
