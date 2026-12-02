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

/** A: 8–11, B: 11–14, C: 14–18 — the age bands used by the item bank and the simulator. */
export const AGE_BAND_TEXT: Record<string, string> = {
  A: '۸ تا ۱۱ سال',
  B: '۱۱ تا ۱۴ سال',
  C: '۱۴ تا ۱۸ سال',
}
