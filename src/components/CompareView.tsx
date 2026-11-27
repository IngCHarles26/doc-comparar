import { Fragment, type ReactNode } from 'react'
import { formatPageCount, formatWordCount } from '../lib/text.ts'
import type { CompareResult, ExtractedDocument, Token } from '../lib/types.ts'

type Props = {
  leftDoc: ExtractedDocument
  rightDoc: ExtractedDocument
  result: CompareResult
}

type CellVariant = 'equal' | 'del' | 'ins' | 'empty'

type LineBlock = {
  page: number
  showPage: boolean
  indent: number
  marker?: string
  words: string[]
}

function tokensToLines(tokens: Token[], previousPage: number | null): LineBlock[] {
  const lines: LineBlock[] = []
  let page = previousPage

  for (const token of tokens) {
    const pageChanged = token.page !== page
    const startNewLine =
      lines.length === 0 ||
      pageChanged ||
      token.breakBefore === 'page' ||
      token.breakBefore === 'line'

    if (startNewLine) {
      lines.push({
        page: token.page,
        showPage: pageChanged || token.breakBefore === 'page',
        indent: token.indent ?? 0,
        marker: token.marker,
        words: [token.word],
      })
      page = token.page
      continue
    }

    lines[lines.length - 1]!.words.push(token.word)
  }

  return lines
}

function DiffCell({
  tokens,
  variant,
  previousPage,
  side,
}: {
  tokens: Token[]
  variant: CellVariant
  previousPage: number | null
  side: 'left' | 'right'
}) {
  const sideClass = side === 'left' ? 'border-r border-slate-200' : ''

  if (variant === 'empty' || tokens.length === 0) {
    return (
      <div className={`min-h-8 border-b border-slate-200 bg-slate-50/90 ${sideClass}`} />
    )
  }

  const lines = tokensToLines(tokens, previousPage)
  const nodes: ReactNode[] = []
  let key = 0

  for (const line of lines) {
    if (line.showPage) {
      nodes.push(
        <div key={key++} className="mt-4 mb-1 first:mt-0">
          <span className="page-chip inline-flex rounded-full bg-slate-700 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
            Pág. {line.page}
          </span>
        </div>,
      )
    }

    nodes.push(
      <div
        key={key++}
        className="flex gap-2"
        style={{ paddingLeft: `${Math.min(line.indent, 8) * 1.25}rem` }}
      >
        {line.marker ? (
          <span className="min-w-7 shrink-0 tabular-nums">{line.marker}</span>
        ) : null}
        <span className="min-w-0 flex-1">{line.words.join(' ')}</span>
      </div>,
    )
  }

  const variantClass =
    variant === 'del'
      ? 'diff-cell-del bg-red-50 text-red-950'
      : variant === 'ins'
        ? 'diff-cell-ins bg-emerald-50 text-emerald-950'
        : 'bg-white text-slate-800'

  return (
    <div
      className={`border-b border-slate-200 px-4 py-2 text-[15px] leading-7 break-words ${variantClass} ${sideClass}`}
    >
      {nodes}
    </div>
  )
}

function lastPage(tokens: Token[], fallback: number | null): number | null {
  return tokens.length ? tokens[tokens.length - 1]!.page : fallback
}

function prepareHunks(hunks: CompareResult['hunks']) {
  let previousLeftPage: number | null = null
  let previousRightPage: number | null = null

  return hunks.map((hunk, index) => {
    const leftTokens = hunk.type === 'add' ? [] : hunk.left
    const rightTokens = hunk.type === 'remove' ? [] : hunk.right
    const leftVariant: CellVariant =
      hunk.type === 'equal' ? 'equal' : hunk.type === 'add' ? 'empty' : 'del'
    const rightVariant: CellVariant =
      hunk.type === 'equal' ? 'equal' : hunk.type === 'remove' ? 'empty' : 'ins'

    const row = {
      index,
      leftTokens,
      rightTokens,
      leftVariant,
      rightVariant,
      previousLeftPage,
      previousRightPage,
    }

    previousLeftPage = lastPage(leftTokens, previousLeftPage)
    previousRightPage = lastPage(rightTokens, previousRightPage)
    return row
  })
}

export function CompareView({ leftDoc, rightDoc, result }: Props) {
  const { summary, hunks } = result
  const identical =
    summary.added === 0 && summary.removed === 0 && summary.equal > 0
  const empty = summary.added === 0 && summary.removed === 0 && summary.equal === 0
  const rows = prepareHunks(hunks)

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-4 py-3">
        {empty ? (
          <p className="text-sm text-slate-600">No hay texto para comparar.</p>
        ) : identical ? (
          <p className="text-sm font-medium text-emerald-700">
            El texto de ambos documentos coincide.
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-emerald-700">
              +{formatWordCount(summary.added)} añadidas
            </span>
            <span className="mx-2 text-slate-300">·</span>
            <span className="font-semibold text-red-700">
              −{formatWordCount(summary.removed)} eliminadas
            </span>
            <span className="mx-2 text-slate-300">·</span>
            <span>{formatWordCount(summary.equal)} iguales</span>
          </p>
        )}
        <p className="text-xs text-slate-400">Comparación por palabra</p>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <div className="grid grid-cols-2">
          <div className="sticky top-0 z-10 border-r border-b border-slate-200 bg-slate-50 px-4 py-3">
            <p className="truncate font-medium text-slate-900">{leftDoc.name}</p>
            <p className="text-xs text-slate-500">
              {formatPageCount(leftDoc.pageCount)}
              {leftDoc.pageBreaksReliable ? '' : ' · paginación no fiable'}
            </p>
          </div>
          <div className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <p className="truncate font-medium text-slate-900">{rightDoc.name}</p>
            <p className="text-xs text-slate-500">
              {formatPageCount(rightDoc.pageCount)}
              {rightDoc.pageBreaksReliable ? '' : ' · paginación no fiable'}
            </p>
          </div>

          {rows.map((row) => (
            <Fragment key={row.index}>
              <DiffCell
                tokens={row.leftTokens}
                variant={row.leftVariant}
                previousPage={row.previousLeftPage}
                side="left"
              />
              <DiffCell
                tokens={row.rightTokens}
                variant={row.rightVariant}
                previousPage={row.previousRightPage}
                side="right"
              />
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  )
}
