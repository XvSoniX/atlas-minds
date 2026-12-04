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

export interface AssessmentReport {
  report_id: string
  user_id: string
  assessment_session_id: string
  school_id: string | null
  school_name: string | null
  assessment_profile_id: number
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
  technical_audit?: TechnicalAudit | null
  general_summary: string
  observed_highlights: string[]
  next_experiments: string[]
  recommendations: string[]
  anomaly_flags: string[]
  generated_at: string
}
