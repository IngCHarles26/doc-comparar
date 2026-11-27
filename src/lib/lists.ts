const BULLET_CHARS =
  /[\u00b7\u2022\u2023\u2043\u2219\u25aa\u25ab\u25cf\u25cb\u25e6\u25a0\u25a1\u25b6\u25b8\u204c\u204d\u30fb\u2212\u2013\u2014\uFFFD\uE000-\uF8FF]/u

export type ParsedListLine = {
  text: string
  indent: number
  marker?: string
}

export function isBulletFormat(fmt: string): boolean {
  return fmt === 'bullet' || fmt === 'none'
}

export function formatNumberMarker(fmt: string, n: number): string {
  if (fmt === 'upperRoman') return `${toRoman(n)}.`
  if (fmt === 'lowerRoman') return `${toRoman(n).toLowerCase()}.`
  if (fmt === 'upperLetter') return `${toLetters(n, true)}.`
  if (fmt === 'lowerLetter') return `${toLetters(n, false)}.`
  return `${n}.`
}

export function parsePlainListLine(text: string, indent = 0): ParsedListLine {
  const next = text.replace(/\u00a0/g, ' ').trim()
  if (!next) return { text: '', indent }

  const numbered = next.match(/^(\d+|[ivxlcdm]+|[IVXLCDM]+|[a-zA-Z])([.)])\s+(.*)$/)
  if (numbered?.[1] && numbered[3] !== undefined && isListNumber(numbered[1])) {
    return {
      text: numbered[3].trim(),
      indent,
      marker: `${normalizeListNumber(numbered[1])}.`,
    }
  }

  const bullet = next.match(new RegExp(`^(?:${BULLET_CHARS.source}|[-*+])\\s+(.*)$`, 'u'))
  if (bullet?.[1] !== undefined) {
    return { text: bullet[1].trim(), indent, marker: '-' }
  }

  const pua = next.match(/^[\uE000-\uF8FF\uFFFD]\s*(.*)$/u)
  if (pua?.[1] !== undefined) {
    return { text: pua[1].trim(), indent, marker: '-' }
  }

  return { text: next, indent }
}

function isListNumber(value: string): boolean {
  if (/^\d+$/.test(value)) return true
  if (/^[ivxlcdm]+$/i.test(value) && value.length <= 6) return true
  return /^[a-zA-Z]$/.test(value)
}

function normalizeListNumber(value: string): string {
  if (/^\d+$/.test(value)) return String(Number(value))
  return value
}

function toRoman(n: number): string {
  const map: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ]
  let rest = n
  let out = ''
  for (const [value, glyph] of map) {
    while (rest >= value) {
      out += glyph
      rest -= value
    }
  }
  return out
}

function toLetters(n: number, upper: boolean): string {
  let rest = n
  let out = ''
  while (rest > 0) {
    rest -= 1
    out = String.fromCharCode((upper ? 65 : 97) + (rest % 26)) + out
    rest = Math.floor(rest / 26)
  }
  return out
}
