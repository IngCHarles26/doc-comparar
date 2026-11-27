import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { parsePlainListLine } from './lists.ts'
import { normalizeWhitespace } from './text.ts'
import type { ExtractedDocument, PageText, TextLine } from './types.ts'

let workerConfigured = false

function ensurePdfWorker(): void {
  if (workerConfigured) return
  GlobalWorkerOptions.workerSrc = pdfWorkerUrl
  workerConfigured = true
}

type PdfTextItem = {
  str: string
  hasEOL?: boolean
  transform: number[]
  width?: number
}

function isTextItem(item: unknown): item is PdfTextItem {
  return (
    typeof item === 'object' &&
    item !== null &&
    'str' in item &&
    'transform' in item &&
    Array.isArray((item as { transform: unknown }).transform)
  )
}

function pageItemsToLines(items: unknown[]): TextLine[] {
  type RawLine = { x: number; y: number; text: string }
  const raw: RawLine[] = []
  let current: RawLine | null = null
  let lastY: number | null = null
  let lastEndX: number | null = null

  const flush = () => {
    if (!current) return
    const text = normalizeWhitespace(current.text)
    if (text) raw.push({ ...current, text })
    current = null
  }

  for (const item of items) {
    if (!isTextItem(item) || !item.str) continue

    const x = item.transform[4] ?? 0
    const y = item.transform[5] ?? 0
    const yChanged = lastY !== null && Math.abs(y - lastY) > 2.5

    if (!current || yChanged) {
      flush()
      current = { x, y, text: item.str }
    } else {
      const gap = lastEndX === null ? 0 : x - lastEndX
      if (gap > 1.5 && !current.text.endsWith(' ') && !item.str.startsWith(' ')) {
        current.text += ' '
      }
      current.text += item.str
      current.x = Math.min(current.x, x)
    }

    lastY = y
    lastEndX = x + (item.width ?? 0)

    if (item.hasEOL) {
      flush()
      lastY = null
      lastEndX = null
    }
  }

  flush()
  if (!raw.length) return []

  const minX = Math.min(...raw.map((line) => line.x))
  const indentStep = 18

  return raw.map((line) => {
    const indent = Math.max(0, Math.round((line.x - minX) / indentStep))
    return parsePlainListLine(line.text, indent)
  })
}

function errorMessage(err: unknown): string {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String(err.name)
      : ''

  if (name === 'PasswordException') {
    return 'Este PDF está protegido con contraseña.'
  }

  if (name === 'InvalidPDFException' || name === 'ResponseException') {
    return 'El PDF no es válido o no se pudo leer.'
  }

  return 'No se pudo extraer el texto del PDF.'
}

export async function extractPdf(file: File): Promise<ExtractedDocument> {
  ensurePdfWorker()

  const data = new Uint8Array(await file.arrayBuffer())
  const task = getDocument({ data })

  try {
    const pdf = await task.promise
    const pageCount = pdf.numPages
    const pages: PageText[] = []

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await pdf.getPage(pageNumber)
      const content = await page.getTextContent()
      pages.push({
        page: pageNumber,
        lines: pageItemsToLines(content.items),
      })
      page.cleanup()
    }

    await pdf.cleanup()

    const hasText = pages.some((page) =>
      page.lines.some((line) => line.text.length > 0),
    )

    return {
      name: file.name,
      kind: 'pdf',
      pages,
      pageCount,
      pageBreaksReliable: true,
      warning: hasText
        ? undefined
        : 'Este PDF no tiene texto extraíble. Puede ser un escaneo.',
    }
  } catch (err) {
    throw new Error(errorMessage(err), { cause: err })
  } finally {
    await task.destroy()
  }
}
