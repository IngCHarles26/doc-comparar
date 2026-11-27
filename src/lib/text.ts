export function normalizeWhitespace(text: string): string {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

export function formatPageCount(count: number): string {
  return count === 1 ? '1 página' : `${count.toLocaleString('es-ES')} páginas`
}

export function formatWordCount(count: number): string {
  return count.toLocaleString('es-ES')
}
