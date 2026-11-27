export type SourceKind = 'pdf' | 'docx'

export type TextLine = {
  text: string
  indent: number
  marker?: string
}

export type PageText = {
  page: number
  lines: TextLine[]
}

export type ExtractedDocument = {
  name: string
  kind: SourceKind
  pages: PageText[]
  pageCount: number
  pageBreaksReliable: boolean
  warning?: string
}

export type Token = {
  word: string
  page: number
  breakBefore?: 'line' | 'page'
  indent?: number
  marker?: string
}

export type DiffHunk =
  | { type: 'equal'; left: Token[]; right: Token[] }
  | { type: 'replace'; left: Token[]; right: Token[] }
  | { type: 'remove'; left: Token[] }
  | { type: 'add'; right: Token[] }

export type CompareSummary = {
  added: number
  removed: number
  equal: number
}

export type CompareResult = {
  hunks: DiffHunk[]
  summary: CompareSummary
}

export type DocumentSlot =
  | { status: 'empty' }
  | { status: 'loading'; fileName: string }
  | { status: 'ready'; fileName: string; doc: ExtractedDocument; sourceKey: string }
  | { status: 'error'; fileName: string; error: string }
