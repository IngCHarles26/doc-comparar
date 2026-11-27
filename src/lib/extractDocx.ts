import JSZip from 'jszip'
import {
  formatNumberMarker,
  isBulletFormat,
  parsePlainListLine,
} from './lists.ts'
import { normalizeWhitespace } from './text.ts'
import type { ExtractedDocument, PageText, TextLine } from './types.ts'

const WORD_NS =
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

const SKIP_TAGS = new Set([
  'del',
  'instrText',
  'drawing',
  'pict',
  'footnote',
  'endnote',
  'comment',
  'header',
  'footer',
  'sectPr',
  'pPr',
  'rPr',
  'tblPr',
  'trPr',
  'tcPr',
])

type LevelStyle = {
  fmt: string
  start: number
}

type NumberingMap = Map<number, Map<number, LevelStyle>>

function attr(el: Element | undefined | null, name: string): string | null {
  if (!el) return null
  return (
    el.getAttributeNS(WORD_NS, name) ??
    el.getAttribute(`w:${name}`) ??
    el.getAttribute(name)
  )
}

function byTag(root: ParentNode, local: string): Element[] {
  const owner = root as Document | Element
  if ('getElementsByTagNameNS' in owner) {
    const found = owner.getElementsByTagNameNS(WORD_NS, local)
    if (found.length) return Array.from(found)
  }
  return Array.from(owner.getElementsByTagName(`w:${local}`))
}

function firstTag(root: ParentNode | undefined | null, local: string): Element | undefined {
  if (!root) return undefined
  return byTag(root, local)[0]
}

function parseNumbering(xml: Document): NumberingMap {
  const abstracts = new Map<number, Map<number, LevelStyle>>()

  for (const abs of byTag(xml, 'abstractNum')) {
    const id = Number(attr(abs, 'abstractNumId') ?? '')
    const levels = new Map<number, LevelStyle>()
    for (const lvl of byTag(abs, 'lvl')) {
      const ilvl = Number(attr(lvl, 'ilvl') ?? '0')
      levels.set(ilvl, {
        fmt: attr(firstTag(lvl, 'numFmt'), 'val') ?? 'bullet',
        start: Number(attr(firstTag(lvl, 'start'), 'val') ?? '1') || 1,
      })
    }
    abstracts.set(id, levels)
  }

  const result: NumberingMap = new Map()
  for (const num of byTag(xml, 'num')) {
    const numId = Number(attr(num, 'numId') ?? '')
    const absId = Number(attr(firstTag(num, 'abstractNumId'), 'val') ?? '')
    const levels = abstracts.get(absId)
    if (Number.isFinite(numId) && levels) result.set(numId, levels)
  }
  return result
}

function nextMarker(
  numbering: NumberingMap,
  counters: Map<number, number[]>,
  numId: number,
  ilvl: number,
): string {
  const style = numbering.get(numId)?.get(ilvl)
  const fmt = style?.fmt ?? 'bullet'
  const start = style?.start ?? 1

  if (isBulletFormat(fmt)) return '-'

  let counts = counters.get(numId)
  if (!counts) {
    counts = []
    counters.set(numId, counts)
  }
  counts.length = ilvl + 1
  counts[ilvl] = (counts[ilvl] ?? start - 1) + 1
  return formatNumberMarker(fmt, counts[ilvl]!)
}

function listFromParagraph(
  p: Element,
  numbering: NumberingMap,
  counters: Map<number, number[]>,
): { indent: number; marker?: string } {
  const numPr = firstTag(firstTag(p, 'pPr'), 'numPr')
  if (!numPr) return { indent: 0 }

  const ilvl = Number(attr(firstTag(numPr, 'ilvl'), 'val') ?? '0')
  const numId = Number(attr(firstTag(numPr, 'numId'), 'val') ?? '0')
  if (!numId) return { indent: 0 }

  return {
    indent: Math.max(0, ilvl),
    marker: nextMarker(numbering, counters, numId, ilvl),
  }
}

function createBuilder() {
  const pages: TextLine[][] = [[]]
  let foundBreak = false
  let lineOpen = false
  let lineText = ''
  let lineIndent = 0
  let lineMarker: string | undefined

  const flushLine = () => {
    if (!lineOpen) return
    const parsed = parsePlainListLine(
      normalizeWhitespace(lineText.replace(/\n+/g, ' ')),
      lineIndent,
    )
    const marker = lineMarker ?? parsed.marker
    if (parsed.text || marker) {
      pages[pages.length - 1]!.push({
        text: parsed.text,
        indent: lineIndent || parsed.indent,
        marker,
      })
    }
    lineOpen = false
    lineText = ''
    lineIndent = 0
    lineMarker = undefined
  }

  return {
    get foundBreak() {
      return foundBreak
    },
    get pages() {
      return pages
    },
    startLine(indent: number, marker?: string) {
      flushLine()
      lineOpen = true
      lineIndent = indent
      lineMarker = marker
      lineText = ''
    },
    push(value: string) {
      if (!lineOpen) {
        lineOpen = true
      }
      lineText += value
    },
    breakPage() {
      foundBreak = true
      const indent = lineIndent
      flushLine()
      pages.push([])
      lineOpen = true
      lineIndent = indent
      lineMarker = undefined
      lineText = ''
    },
    endLine() {
      flushLine()
    },
    finish() {
      flushLine()
    },
  }
}

type Builder = ReturnType<typeof createBuilder>

function collectText(node: Node, ctx: Builder): void {
  if (node.nodeType !== Node.ELEMENT_NODE) return

  const el = node as Element
  const name = el.localName

  if (SKIP_TAGS.has(name)) return

  if (name === 'lastRenderedPageBreak') {
    ctx.breakPage()
    return
  }

  if (name === 'br') {
    if (attr(el, 'type') === 'page') ctx.breakPage()
    else ctx.push('\n')
    return
  }

  if (name === 'tab') {
    ctx.push('\t')
    return
  }

  if (name === 'cr') {
    ctx.push('\n')
    return
  }

  if (name === 't') {
    ctx.push(el.textContent ?? '')
    return
  }

  for (const child of el.childNodes) {
    collectText(child, ctx)
  }
}

function processBlock(
  node: Node,
  ctx: Builder,
  numbering: NumberingMap,
  counters: Map<number, number[]>,
): void {
  if (node.nodeType !== Node.ELEMENT_NODE) return

  const el = node as Element
  const name = el.localName

  if (SKIP_TAGS.has(name)) return

  if (name === 'p') {
    const list = listFromParagraph(el, numbering, counters)
    ctx.startLine(list.indent, list.marker)
    for (const child of el.childNodes) {
      collectText(child, ctx)
    }
    ctx.endLine()
    return
  }

  if (name === 'lastRenderedPageBreak') {
    ctx.breakPage()
    return
  }

  for (const child of el.childNodes) {
    processBlock(child, ctx, numbering, counters)
  }
}

export async function extractDocx(file: File): Promise<ExtractedDocument> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const docFile = zip.file('word/document.xml')

  if (!docFile) {
    throw new Error('El archivo .docx no es válido: falta word/document.xml.')
  }

  const xmlText = await docFile.async('text')
  const xml = new DOMParser().parseFromString(xmlText, 'application/xml')

  if (xml.querySelector('parsererror')) {
    throw new Error('No se pudo leer el XML del documento Word.')
  }

  let numbering: NumberingMap = new Map()
  const numberingFile = zip.file('word/numbering.xml')
  if (numberingFile) {
    const numberingXml = new DOMParser().parseFromString(
      await numberingFile.async('text'),
      'application/xml',
    )
    if (!numberingXml.querySelector('parsererror')) {
      numbering = parseNumbering(numberingXml)
    }
  }

  const ctx = createBuilder()
  const counters = new Map<number, number[]>()
  const body =
    xml.getElementsByTagNameNS(WORD_NS, 'body')[0] ??
    xml.getElementsByTagName('w:body')[0] ??
    xml.documentElement

  processBlock(body, ctx, numbering, counters)
  ctx.finish()

  const extracted: PageText[] = []
  for (let i = 0; i < ctx.pages.length; i++) {
    const lines = ctx.pages[i] ?? []
    if (lines.length) extracted.push({ page: i + 1, lines })
  }

  if (extracted.length === 0) {
    extracted.push({ page: 1, lines: [] })
  }

  const hasText = extracted.some((page) =>
    page.lines.some((line) => line.text.length > 0),
  )
  let warning: string | undefined

  if (!hasText) {
    warning = 'No se encontró texto en el documento Word.'
  } else if (!ctx.foundBreak) {
    warning =
      'No se encontraron saltos de página en el Word. Se muestra como una sola página.'
  }

  return {
    name: file.name,
    kind: 'docx',
    pages: extracted,
    pageCount: ctx.foundBreak ? ctx.pages.length : 1,
    pageBreaksReliable: ctx.foundBreak,
    warning,
  }
}
