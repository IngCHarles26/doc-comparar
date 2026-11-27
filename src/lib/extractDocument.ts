import type { ExtractedDocument, SourceKind } from './types.ts'

const MAX_BYTES = 50 * 1024 * 1024

export function kindFromFile(file: File): SourceKind | null {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return 'pdf'
  if (
    name.endsWith('.docx') ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx'
  }
  return null
}

export async function extractDocument(file: File): Promise<ExtractedDocument> {
  if (file.size > MAX_BYTES) {
    throw new Error('El archivo supera 50 MB.')
  }

  const kind = kindFromFile(file)
  if (!kind) {
    if (file.name.toLowerCase().endsWith('.doc')) {
      throw new Error(
        'El formato .doc no está soportado. Guarda el archivo como .docx.',
      )
    }
    throw new Error('Solo se aceptan archivos PDF o Word (.docx).')
  }

  if (kind === 'pdf') {
    const { extractPdf } = await import('./extractPdf.ts')
    return extractPdf(file)
  }

  const { extractDocx } = await import('./extractDocx.ts')
  return extractDocx(file)
}
