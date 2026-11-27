import type { ExtractedDocument, Token } from './types.ts'

export function tokenizeDocument(doc: ExtractedDocument): Token[] {
  const tokens: Token[] = []

  for (const page of doc.pages) {
    let firstLineOfPage = true

    for (const line of page.lines) {
      const words = line.text.match(/\S+/g) ?? []
      if (!words.length) continue

      words.forEach((word, index) => {
        tokens.push({
          word,
          page: page.page,
          breakBefore:
            index === 0 ? (firstLineOfPage ? 'page' : 'line') : undefined,
          indent: index === 0 ? line.indent : undefined,
          marker: index === 0 ? line.marker : undefined,
        })
      })

      firstLineOfPage = false
    }
  }

  return tokens
}
