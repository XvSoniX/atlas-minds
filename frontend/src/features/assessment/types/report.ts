export interface DimensionOverview {
  dimension_code: string
  dimension_name: string
  ability_score: number
  uncertainty: number
  confidence_interval_low: number
  confidence_interval_high: number
  percentile_rank: number
  evidence_count: number
  interpretation_level: string
}

export interface StrengthOrGrowthItem {
  dimension_code: string
  dimension_name: string
  ability_score: number
  uncertainty: number
  title: string
  description: string
  evidence_level: string
}

export interface ConfidenceAudit {
  overall_confidence: string
  average_uncertainty: number
  coverage_summary: string
  limitations_notice: string
}

export interface DimensionNarrative {
  dimension_code: string
  dimension_name: string
  interpretation_level: string
  level_label: string
  lens: string
  family_reading: string
  relative_note: string
}

export interface TechnicalStep {
  step: string
  detail: string
}

export interface TechnicalDimension {
  dimension_code: string
  dimension_name: string
  ability_score: number
  uncertainty: number
  confidence_interval_low: number
  confidence_interval_high: number
  percentile_rank: number
  evidence_count: number
  steps: TechnicalStep[]
  verdict: string
}

export interface TechnicalAudit {
  method_summary: string
  session_steps: TechnicalStep[]
  dimensions: TechnicalDimension[]
  ranking_explanation: string
  claim_allowed: boolean
  claim_title: string
  caveats: string[]
}

export interface ParentDimension {
  dimension_code: string
  dimension_name: string
  explanation: string
  observation: string
  daily_example: string
  confidence: string
}

export interface ParentActivity {
  dimension_code: string
  title: string
  materials: string
  duration: string
  instructions: string
  observe: string
}

export interface ParentExploration {
  title: string
  connection: string
  try_it: string
}

export interface ParentReportContent {
  version: string
  summary: string
  narrative?: string[]
  strengths: string[]
  growth_areas: string[]
  dimensions: ParentDimension[]
  activities: ParentActivity[]
  careers: ParentExploration[]
  interests: ParentExploration[]
  selection_explanation: string
}

export interface ExplorationActivity {
  code: string; title: string; goal: string; minutes: number; difficulty: string
  materials_description: string; instructions: string; example: string; question: string
  observe: string; easier: string; harder: string; safety: string; reason: string; confidence: string
}

export interface ExplorationPathway {
  code: string; title: string; description: string; reason: string; activity: string
  unmeasured: string; limitation: string; general: boolean
}

export interface ExplorationBundle {
  activity_version: string; pathway_version: string; input_notice: string
  activities: ExplorationActivity[]; pathways: ExplorationPathway[]
  plan: { version: string; notice: string; reflection: string; weeks: { week: number; goal: string; activity: ExplorationActivity | null }[] }
}

export interface AssessmentReport {
  student_name?: string | null
  report_id: string
  user_id: string
  assessment_session_id: string
  school_id: string | null
  school_name: string | null
  assessment_profile_id: number
  student_age_at_assessment?: number | null
  question_bank_version?: string | null
  completion_reason?: string | null
  completed_at: string
  total_answered_questions: number
  total_duration_seconds: number
  algorithm_version: string
  report_version: string
  report_mode: string
  clinician_review_status: string
  reviewed_by?: string | null
  reviewed_at?: string | null
  clinician_notes?: string | null
  quality_status: string
  quality_reasons: string[]
  ability_overview: DimensionOverview[]
  strengths: StrengthOrGrowthItem[]
  growth_areas: StrengthOrGrowthItem[]
  confidence_audit: ConfidenceAudit
  dimension_narratives: DimensionNarrative[]
  parent_content?: ParentReportContent | null
  exploration?: ExplorationBundle | null
  technical_audit?: TechnicalAudit | null
  general_summary: string
  observed_highlights: string[]
  next_experiments: string[]
  recommendations: string[]
  anomaly_flags: string[]
  generated_at: string
}
