import { latinDigits } from '@/lib/jalali-date'

export function validNationalId(value: string) {
  if (!/^[0-9]{10}$/.test(value) || /^([0-9])\1{9}$/.test(value)) return false
  const sum = [...value.slice(0, 9)].reduce((total, digit, index) => total + Number(digit) * (10 - index), 0)
  const remainder = sum % 11
  return Number(value[9]) === (remainder < 2 ? remainder : 11 - remainder)
}

export function normalizedStudent(input: { firstName: string; lastName: string; nationalId: string; parentMobileOne: string; parentMobileTwo: string }) {
  const student = {
    firstName: input.firstName.trim(), lastName: input.lastName.trim(),
    nationalId: latinDigits(input.nationalId).trim(),
    parentMobileOne: latinDigits(input.parentMobileOne).trim(),
    parentMobileTwo: latinDigits(input.parentMobileTwo).trim() || null,
  }
  if (!student.firstName || !student.lastName) throw new Error('نام و نام خانوادگی دانش‌آموز را وارد کنید.')
  if (!validNationalId(student.nationalId)) throw new Error('کد ملی دانش‌آموز معتبر نیست.')
  if (!/^09[0-9]{9}$/.test(student.parentMobileOne) || (student.parentMobileTwo && (!/^09[0-9]{9}$/.test(student.parentMobileTwo) || student.parentMobileTwo === student.parentMobileOne)))
    throw new Error('شماره والد باید ۱۱ رقم و با ۰۹ شروع شود؛ شماره والد دوم باید متفاوت باشد.')
  return student
}
