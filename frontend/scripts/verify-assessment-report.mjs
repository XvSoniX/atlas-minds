#!/usr/bin/env node

/**
 * verify-assessment-report.mjs
 *
 * Verifies the role-separated AssessmentReport views:
 *  - Cognitive archetype & famous figure resolution across dimensions
 *  - ParentReportView renders family-friendly charts, archetype, famous figure, and excludes clinical internals
 *  - CounselorReportView renders Section 1 (technical) & Section 2 (glass-box), handles approval, and toggles Parent preview
 */

import assert from 'node:assert'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost:3000',
  pretendToBeVisual: true,
})

global.window = dom.window
global.document = dom.window.document
global.HTMLElement = dom.window.HTMLElement
global.HTMLTextAreaElement = dom.window.HTMLTextAreaElement
global.SVGElement = dom.window.SVGElement
global.Element = dom.window.Element
global.Node = dom.window.Node
global.Event = dom.window.Event
global.InputEvent = dom.window.InputEvent
global.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
global.MutationObserver = dom.window.MutationObserver
global.CustomEvent = dom.window.CustomEvent
global.IS_REACT_ACT_ENVIRONMENT = true

const React = (await import('react')).default
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')

const frontendRoot = fileURLToPath(new URL('..', import.meta.url))
const vite = await createServer({
  root: frontendRoot,
  server: { middlewareMode: true },
  appType: 'custom',
})

const sampleReport = {
  report_id: 'rep-1',
  user_id: 'stu-1',
  assessment_session_id: 'af69691b-42fe-482d-a0d0-662960d7b579',
  school_id: 'sch-1',
  school_name: 'دبیرستان نمونه',
  assessment_profile_id: 1,
  completed_at: '2026-12-03T10:00:00Z',
  total_answered_questions: 18,
  total_duration_seconds: 640,
  algorithm_version: '2.0.0',
  report_version: '2.1.0-analytical',
  report_mode: 'RULE_BASED_ANALYTICAL',
  clinician_review_status: 'PENDING_REVIEW',
  reviewed_by: null,
  reviewed_at: null,
  clinician_notes: null,
  quality_status: 'INTERPRETABLE',
  quality_reasons: ['نشست با پایداری مناسب تکمیل شد.'],
  ability_overview: [
    {
      dimension_code: 'logical_reasoning',
      dimension_name: 'استدلال منطقی',
      ability_score: 1.4,
      uncertainty: 0.3,
      confidence_interval_low: 0.81,
      confidence_interval_high: 1.99,
      percentile_rank: 92,
      evidence_count: 5,
      interpretation_level: 'EXEMPLARY',
    },
    {
      dimension_code: 'algorithmic_thinking',
      dimension_name: 'تفکر الگوریتمی',
      ability_score: 0.45,
      uncertainty: 0.38,
      confidence_interval_low: -0.29,
      confidence_interval_high: 1.19,
      percentile_rank: 67,
      evidence_count: 4,
      interpretation_level: 'COMPETENT',
    },
    {
      dimension_code: 'spatial_reasoning',
      dimension_name: 'استدلال فضایی',
      ability_score: -0.35,
      uncertainty: 0.44,
      confidence_interval_low: -1.21,
      confidence_interval_high: 0.51,
      percentile_rank: 36,
      evidence_count: 3,
      interpretation_level: 'DEVELOPING',
    },
    {
      dimension_code: 'problem_solving',
      dimension_name: 'حل مسئله',
      ability_score: 0.25,
      uncertainty: 0.4,
      confidence_interval_low: -0.53,
      confidence_interval_high: 1.03,
      percentile_rank: 60,
      evidence_count: 3,
      interpretation_level: 'COMPETENT',
    },
    {
      dimension_code: 'computational_thinking',
      dimension_name: 'تفکر رایانشی',
      ability_score: 0.1,
      uncertainty: 0.42,
      confidence_interval_low: -0.72,
      confidence_interval_high: 0.92,
      percentile_rank: 54,
      evidence_count: 3,
      interpretation_level: 'COMPETENT',
    },
  ],
  strengths: [
    {
      dimension_code: 'logical_reasoning',
      dimension_name: 'استدلال منطقی',
      ability_score: 1.4,
      uncertainty: 0.3,
      title: 'استدلال منطقی (نقطه قوت روشن)',
      description: 'در مسائل چندمرحله‌ای روابط علت‌ومعلولی را دقیق دنبال کرده است.',
      evidence_level: 'HIGH',
    },
  ],
  growth_areas: [
    {
      dimension_code: 'spatial_reasoning',
      dimension_name: 'استدلال فضایی',
      ability_score: -0.35,
      uncertainty: 0.44,
      title: 'استدلال فضایی (آماده برای تقویت)',
      description: 'با تمرین‌های مجسم‌سازی و اشکال هندسی می‌تواند روان‌تر شود.',
      evidence_level: 'MODERATE',
    },
  ],
  confidence_audit: {
    overall_confidence: 'HIGH',
    average_uncertainty: 0.388,
    coverage_summary: 'پوشش ۱۸ گویه در ۵ بُعد ثبت شده است.',
    limitations_notice: 'این خروجی هنجار جمعیتی یا برچسب بالینی نیست.',
  },
  dimension_narratives: [
    {
      dimension_code: 'logical_reasoning',
      dimension_name: 'استدلال منطقی',
      interpretation_level: 'EXEMPLARY',
      level_label: 'برجسته در این نشست',
      lens: 'کنار هم گذاشتن قاعده و نتیجه',
      family_reading: 'پیش از پاسخ‌گویی رابطهٔ شرط‌ها را بررسی می‌کند.',
      relative_note: 'قوی‌ترین بُعد در این نشست بوده است.',
    },
  ],
  technical_audit: {
    method_summary: 'برآورد توانایی روی مقیاس لاجیت با به‌روزرسانی خطای استاندارد.',
    session_steps: [
      { step: 'حجم شواهد نشست', detail: '۱۸ پاسخ در ۶۴۰ ثانیه ثبت شد.' },
      { step: 'خطا و بازه', detail: 'بازهٔ ۹۵ درصد برابر با θ ± 1.96 * SE است.' },
    ],
    dimensions: [
      {
        dimension_code: 'logical_reasoning',
        dimension_name: 'استدلال منطقی',
        ability_score: 1.4,
        uncertainty: 0.3,
        confidence_interval_low: 0.81,
        confidence_interval_high: 1.99,
        percentile_rank: 92,
        evidence_count: 5,
        steps: [{ step: 'برآورد نقطه و خطا', detail: 'θ = +1.40 و SE = 0.30' }],
        verdict: 'برجسته با تفکیک آماری معنادار نسبت به بُعد دوم.',
      },
    ],
    ranking_explanation: 'بازهٔ ۹۵٪ استدلال منطقی با بُعد دوم هم‌پوشانی ندارد.',
    claim_allowed: true,
    claim_title: 'برتری نسبی در استدلال منطقی تأیید شد',
    caveats: ['صدک مدل بر پایهٔ منحنی نرمال استاندارد است و هنجار ملی نیست.'],
  },
  general_summary: 'جمع‌بندی متوازن نشست با تکیه‌گاه اصلی در استدلال منطقی.',
  observed_highlights: ['پایداری پاسخ‌گویی در طول ۱۸ گویه حفظ شد.'],
  next_experiments: ['طراحی بازی‌های استنتاجی بدون محدودیت زمانی در خانه.'],
  recommendations: ['گفت‌وگو دربارهٔ چرایی راه‌حل‌ها به‌جای تمرکز صرف بر نتیجهٔ نهایی.'],
  anomaly_flags: [],
  generated_at: '2026-12-03T10:01:00Z',
}

try {
  const { resolveCognitiveArchetype } = await vite.ssrLoadModule(
    '@/features/assessment/data/reportContent',
  )
  const { ParentReportView } = await vite.ssrLoadModule(
    '@/features/assessment/components/ParentReportView',
  )
  const { CounselorReportView } = await vite.ssrLoadModule(
    '@/features/assessment/components/CounselorReportView',
  )

  // 1. Archetype & famous figure matching
  const logicalArchetype = resolveCognitiveArchetype(sampleReport)
  assert.strictEqual(logicalArchetype.famousFigure.name, 'دکتر مریم میرزاخانی')

  const spatialFirst = {
    ...sampleReport,
    ability_overview: sampleReport.ability_overview.map((d) =>
      d.dimension_code === 'spatial_reasoning' ? { ...d, ability_score: 2.1, percentile_rank: 98 } : d,
    ),
  }
  assert.strictEqual(resolveCognitiveArchetype(spatialFirst).famousFigure.name, 'لئوناردو داوینچی')
  console.log('  ✓ archetype & famous figure matching works across dimensions')

  // 2. ParentReportView isolation & content
  const container = document.getElementById('root')
  const root = createRoot(container)
  await act(async () => {
    root.render(React.createElement(ParentReportView, { report: sampleReport }))
  })
  const parentText = container.textContent ?? ''
  assert(parentText.includes('دکتر مریم میرزاخانی'), 'Parent view shows famous figure')
  assert(parentText.includes('کارنامهٔ جامع توانمندی‌های شناختی'), 'Parent view shows heading')
  assert(!parentText.includes('اتاق شیشه‌ای'), 'Parent view MUST NOT include glass-box section')
  assert(!parentText.includes('تأیید و انتشار کارنامه برای والد'), 'Parent view MUST NOT show approve button')
  assert(container.querySelectorAll('svg').length >= 3, 'Parent view renders radar + ring charts')
  console.log('  ✓ ParentReportView renders rich content, charts, famous figure, and excludes counselor internals')

  // 3. CounselorReportView two-part content, approval, and parent preview toggle
  let approvedWithNotes = null
  await act(async () => {
    root.render(
      React.createElement(CounselorReportView, {
        report: sampleReport,
        approving: false,
        approveError: '',
        approveSuccess: false,
        onApprove: async (notes) => {
          approvedWithNotes = notes
        },
      }),
    )
  })
  const counselorText = container.textContent ?? ''
  assert(counselorText.includes('بخش اول: تحلیل فنی و روان‌سنجی نتیجه'), 'Counselor view shows Section 1')
  assert(counselorText.includes('بخش دوم: اتاق شیشه‌ای'), 'Counselor view shows Section 2')
  assert(counselorText.includes('برتری نسبی در استدلال منطقی تأیید شد'), 'Counselor view shows claim title')

  const textarea = container.querySelector('textarea')
  assert(textarea, 'Counselor notes textarea exists')
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set
    setter.call(textarea, 'یادداشت آزمایشی مشاور')
    if (textarea._valueTracker) textarea._valueTracker.setValue('__prev__')
    textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    textarea.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })

  const buttons = Array.from(container.querySelectorAll('button'))
  const approveBtn = buttons.find((b) => b.textContent?.includes('تأیید و انتشار کارنامه برای والد'))
  assert(approveBtn, 'Approve button exists')
  await act(async () => {
    approveBtn.click()
  })
  assert.strictEqual(approvedWithNotes, 'یادداشت آزمایشی مشاور', 'onApprove receives clinician notes')

  const previewBtn = buttons.find((b) => b.textContent?.includes('مشاهدهٔ نمای والد'))
  assert(previewBtn, 'Parent preview toggle exists')
  await act(async () => {
    previewBtn.click()
  })
  const previewText = container.textContent ?? ''
  assert(previewText.includes('شما در حال مشاهدهٔ نمای دقیق والد هستید'), 'Counselor can preview Parent view')
  assert(previewText.includes('دکتر مریم میرزاخانی'), 'Parent preview shows famous figure')
  console.log('  ✓ CounselorReportView renders clinical + glass-box sections, approves with notes, and toggles Parent preview')

  await act(async () => {
    root.unmount()
  })
} finally {
  await vite.close()
}
