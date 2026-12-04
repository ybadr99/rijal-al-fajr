export const MAX_NAME_LENGTH = 60

export function collapseSpaces(text) {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeArabic(text) {
  return collapseSpaces(
    String(text ?? '')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه'),
  )
}
