/**
 * Sample payloads for the design preview at `/dev/panels/**`.
 *
 * Dev-only: the route that imports this module is registered behind `import.meta.env.DEV`, and
 * nothing here is used by the real panels. The shapes mirror what the gateway returns so the
 * pages render exactly as they will with live data.
 */
const TOKEN = [
  btoa(JSON.stringify({ alg: 'none', typ: 'JWT' })).replace(/=+$/, ''),
  btoa(
    JSON.stringify({
      sub: 'preview-user',
      roles: ['ADMIN', 'CLINICIAN'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  )
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_'),
  'preview',
].join('.')

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })

const OVERVIEW = {
  totalUsers: 1842,
  activeUsers: 1264,
  totalQuestions: 512,
  completedSessions: 986,
  pendingReports: 37,
}

const QUESTIONS = {
  content: [
    {
      id: 'q-1',
      code: 'A-SP-014',
      text: 'کدام شکل ادامه‌ی الگوی روبه‌رو است؟',
      options: ['گزینه ۱', 'گزینه ۲', 'گزینه ۳', 'گزینه ۴'],
      ageBand: 'A',
      dimension: 'spatial_reasoning',
      active: true,
      diagram: null,
    },
    {
      id: 'q-2',
      code: 'B-CT-021',
      text: 'اگر دو گام به جلو و یک گام به عقب برویم، در کجا می‌ایستیم؟',
      options: ['گام ۱', 'گام ۲', 'گام ۳', 'گام ۴'],
      ageBand: 'B',
      dimension: 'computational_thinking',
      active: true,
      diagram: null,
    },
    {
      id: 'q-3',
      code: 'C-LG-007',
      text: 'کدام گزاره با بقیه سازگار نیست؟',
      options: ['الف', 'ب', 'پ', 'ت'],
      ageBand: 'C',
      dimension: 'logic',
      active: false,
      diagram: null,
    },
    {
      id: 'q-4',
      code: 'B-WM-033',
      text: 'ترتیب اعداد را به یاد بسپارید و بازگو کنید.',
      options: ['۳-۷-۱', '۷-۱-۳', '۱-۳-۷', '۳-۱-۷'],
      ageBand: 'B',
      dimension: 'working_memory',
      active: true,
      diagram: null,
    },
    {
      id: 'q-5',
      code: 'A-AT-002',
      text: 'کدام تصویر با بقیه تفاوت دارد؟',
      options: ['۱', '۲', '۳', '۴'],
      ageBand: 'A',
      dimension: 'attention',
      active: true,
      diagram: null,
    },
  ],
  page: 0,
  size: 20,
  totalElements: 512,
  totalPages: 26,
}

const review = (status: 'DRAFT' | 'SUBMITTED') => ({
  status,
  revision: 2,
  payload: { relevance: 3, suggestedAction: 'KEEP', note: '', outOfScope: false },
})

const QUEUE = [
  {
    kind: 'ITEM',
    targetId: 'itm-1042',
    targetVersion: 3,
    queue: 'CRITICAL',
    itemCode: 'A-SP-014',
    prompt: 'کدام شکل ادامه‌ی الگوی روبه‌رو است؟',
    options: ['گزینه ۱', 'گزینه ۲', 'گزینه ۳', 'گزینه ۴'],
    ageBand: 'B',
    dimension: 'spatial_reasoning',
    cvi: 0.62,
    reviewerCount: 5,
    myReview: review('DRAFT'),
  },
  {
    kind: 'ITEM',
    targetId: 'itm-1088',
    targetVersion: 1,
    queue: 'DISAGREEMENT',
    itemCode: 'C-LG-007',
    prompt: 'کدام گزاره با بقیه سازگار نیست؟',
    options: ['الف', 'ب', 'پ'],
    ageBand: 'C',
    dimension: 'logic',
    cvi: 0.48,
    reviewerCount: 4,
    myReview: null,
  },
  {
    kind: 'ITEM',
    targetId: 'itm-1101',
    targetVersion: 2,
    queue: 'UNREVIEWED',
    itemCode: 'B-WM-033',
    prompt: 'ترتیب اعداد را به یاد بسپارید و بازگو کنید.',
    options: ['۳-۷-۱', '۷-۱-۳'],
    ageBand: 'B',
    dimension: 'working_memory',
    cvi: 0.81,
    reviewerCount: 6,
    myReview: null,
  },
  {
    kind: 'ITEM',
    targetId: 'itm-1120',
    targetVersion: 4,
    queue: 'REVIEWED',
    itemCode: 'A-AT-002',
    prompt: 'کدام تصویر با بقیه تفاوت دارد؟',
    options: ['۱', '۲', '۳'],
    ageBand: 'A',
    dimension: 'attention',
    cvi: 0.9,
    reviewerCount: 5,
    myReview: review('SUBMITTED'),
  },
]

const REPORTS = [
  {
    id: 'rep-2041',
    sessionId: 'ses-8801',
    examineePseudonymId: 'NM-2041',
    status: 'CLINICIAN_REVIEW',
    createdAt: '2026-11-28T09:20:00Z',
    summary: 'نمایه‌ی شناختی متوازن با نقطه‌ی قوت در استدلال فضایی و توجه پایدار.',
  },
  {
    id: 'rep-2042',
    sessionId: 'ses-8802',
    examineePseudonymId: 'NM-2042',
    status: 'DRAFT_REVIEW_REQUIRED',
    createdAt: '2026-11-29T11:05:00Z',
    summary: 'نشست با وقفه‌ی محیطی همراه بوده است؛ تفسیر با احتیاط.',
  },
  {
    id: 'rep-2043',
    sessionId: 'ses-8803',
    examineePseudonymId: 'NM-2043',
    status: 'SIGNED_BY_CLINICIAN',
    createdAt: '2026-11-30T08:10:00Z',
    summary: 'کارنامه امضا شده و برای والد منتشر شده است.',
  },
]

let installed = false

export interface PreviewStubOptions {
  /** Seed a fake signed-in session (used by the standalone `/dev/panels` preview). */
  auth?: boolean
  /**
   * Try the real endpoint first and answer from the samples only when the service is
   * unreachable (network error or 5xx). Used while the gateway is still being wired up.
   */
  fallbackOnly?: boolean
}

/** Answers the panel endpoints from the sample payloads above. */
export function installPreviewStubs(options: PreviewStubOptions = {}) {
  if (installed || typeof window === 'undefined') return
  installed = true

  const { auth = true, fallbackOnly = false } = options

  if (auth) {
    try {
      window.localStorage.setItem('nm.auth.refresh', 'preview-refresh')
      window.localStorage.setItem('nm.clinician.orgId', '6f1c0a3e-7b2d-4e91-9c4a-1d8e5a0b2f11')
    } catch {
      /* storage unavailable */
    }
  }

  const sample = (url: string) => {
    if (auth && url.includes('/v1/auth/refresh'))
      return json({
        accessToken: TOKEN,
        refreshToken: 'preview-refresh',
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      })
    if (url.includes('/v1/admin/overview')) return json(OVERVIEW)
    if (url.includes('/v1/assessments/admin/questions')) return json(QUESTIONS)
    if (url.includes('/v1/consulting/reviews/queue')) return json(QUEUE)
    if (url.includes('/reports/pending')) return json(REPORTS)
    return null
  }

  const original = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.href : String(input.url)
    if (!url.includes('/api/')) return original(input, init)

    if (fallbackOnly) {
      let response: Response | null = null
      try {
        response = await original(input, init)
      } catch {
        /* service unreachable: fall through to the samples */
      }
      // A live answer wins; 404/5xx mean the gateway route is not registered yet.
      if (response && response.status < 500 && response.status !== 404) return response
      return sample(url) ?? response ?? json({ title: 'سرویس در دسترس نیست.' }, 503)
    }

    return sample(url) ?? json({ title: 'پیش‌نمایش: این مسیر شبیه‌سازی نشده است.' }, 404)
  }
}
