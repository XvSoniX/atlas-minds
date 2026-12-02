export const fa = (n: number, digits = 0) =>
  n.toLocaleString('fa', { maximumFractionDigits: digits, minimumFractionDigits: digits })
