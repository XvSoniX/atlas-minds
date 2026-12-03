import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { isoToJalali, jalaliToIso, latinDigits, persianDigits } = await vite.ssrLoadModule('@/lib/jalali-date')
  assert.equal(jalaliToIso('۱۴۰۳/۱۲/۳۰'), '2025-03-20')
  assert.equal(jalaliToIso('١٤٠٣-٠١-٠١'), '2024-03-20')
  assert.equal(jalaliToIso('۱۴۰۲/۱۲/۳۰'), null)
  assert.equal(jalaliToIso('۱۴۰۴/۰۲/۳۲'), null)
  assert.equal(isoToJalali('2024-03-20'), '1403/01/01')
  assert.equal(latinDigits('۰۹١٢٣'), '09123')
  assert.equal(persianDigits('1394/01/01'), '۱۳۹۴/۰۱/۰۱')
  console.log('Jalali date and digit conversion verified')
} finally { await vite.close() }
