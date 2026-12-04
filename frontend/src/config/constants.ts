export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
} as const

export type HttpStatus = (typeof HTTP_STATUS)[keyof typeof HTTP_STATUS]

export const BRAND = {
  NAME: 'AtlasMind',
  TAGLINE: 'Map Your Mind. Discover Your Potential.',
  SLOGAN_FA: 'نقشه‌ی ذهن خود را بساز و استعدادهایت را کشف کن.',
} as const

export const ROUTE_PATHS = {
  HOME: '/',
  PROFILE: '/profile',
  ASSESSMENT: '/assessment',
  ASSESSMENT_REPORT: '/assessment/report',
  SELECTION_LAB: '/assessment/selection-lab',
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  FORBIDDEN: '/forbidden',
  DASHBOARD: '/dashboard',
  ADMIN: '/admin',
  ADMIN_QUESTIONS: '/admin/questions',
  ADMIN_STUDENTS: '/admin/students',
  ADMIN_SELECTION_LAB: '/admin/selection-lab',
  CLINICIAN: '/clinician',
  CLINICIAN_REVIEWS: '/clinician/reviews',
  CLINICIAN_REPORTS: '/clinician/reports',
  CLINICIAN_SELECTION_LAB: '/clinician/selection-lab',
  NOT_FOUND: '*',
} as const

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'atlasmind_access_token',
  THEME_PREFERENCE: 'atlasmind_theme',
} as const
