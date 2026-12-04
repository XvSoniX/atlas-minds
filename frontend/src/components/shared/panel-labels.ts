/** Shared Persian labels for the psychometric dimensions used across the panels. */
export const DIMENSION_LABEL: Record<string, string> = {
  spatial_reasoning: 'استدلال فضایی',
  computational_thinking: 'تفکر محاسباتی',
  logic: 'منطق',
  working_memory: 'حافظهٔ کاری',
  attention: 'توجه',
  pattern_recognition: 'تشخیص الگو',
}

export const dimensionLabel = (dimension: string): string => DIMENSION_LABEL[dimension] ?? dimension

/** Age groups used by the question bank and review filter. */
export const AGE_BAND_TEXT: Record<string, string> = {
  A: '۸ تا ۱۲ سال',
  B: '۱۲ تا ۱۴ سال',
  C: '۱۴ تا ۱۸ سال',
}
