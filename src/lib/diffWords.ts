import { diffArrays } from 'diff'
import type { CompareResult, DiffHunk, Token } from './types.ts'

export function buildHunks(left: Token[], right: Token[]): DiffHunk[] {
  const parts = diffArrays(
    left.map((token) => token.word),
    right.map((token) => token.word),
  )

  const hunks: DiffHunk[] = []
  let i = 0
  let j = 0

  for (const part of parts) {
    const count = part.value.length

    if (part.added) {
      const tokens = right.slice(j, j + count)
      j += count
      const previous = hunks[hunks.length - 1]
      if (previous?.type === 'remove') {
        hunks[hunks.length - 1] = {
          type: 'replace',
          left: previous.left,
          right: tokens,
        }
      } else if (tokens.length) {
        hunks.push({ type: 'add', right: tokens })
      }
      continue
    }

    if (part.removed) {
      const tokens = left.slice(i, i + count)
      i += count
      if (tokens.length) hunks.push({ type: 'remove', left: tokens })
      continue
    }

    const leftTokens = left.slice(i, i + count)
    const rightTokens = right.slice(j, j + count)
    i += count
    j += count
    if (leftTokens.length || rightTokens.length) {
      hunks.push({ type: 'equal', left: leftTokens, right: rightTokens })
    }
  }

  return hunks
}

export function compareTokens(left: Token[], right: Token[]): CompareResult {
  const hunks = buildHunks(left, right)
  const summary = { added: 0, removed: 0, equal: 0 }

  for (const hunk of hunks) {
    if (hunk.type === 'equal') summary.equal += hunk.left.length
    else if (hunk.type === 'add') summary.added += hunk.right.length
    else if (hunk.type === 'remove') summary.removed += hunk.left.length
    else {
      summary.removed += hunk.left.length
      summary.added += hunk.right.length
    }
  }

  return { hunks, summary }
}
