import { useEffect, useState } from 'react'
import { CompareView } from './components/CompareView.tsx'
import { DocumentDropzone } from './components/DocumentDropzone.tsx'
import { compareInWorker } from './lib/compare.ts'
import { extractDocument } from './lib/extractDocument.ts'
import { tokenizeDocument } from './lib/tokenize.ts'
import type { CompareResult, DocumentSlot } from './lib/types.ts'

type CompareState =
  | { status: 'ready'; key: string; result: CompareResult }
  | { status: 'error'; key: string; error: string }

const emptySlot: DocumentSlot = { status: 'empty' }

function sourceKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`
}

function pairKey(left: DocumentSlot, right: DocumentSlot): string | null {
  if (left.status !== 'ready' || right.status !== 'ready') return null
  return `${left.sourceKey}|${right.sourceKey}`
}

async function loadSlot(
  file: File,
  setSlot: (slot: DocumentSlot) => void,
): Promise<void> {
  setSlot({ status: 'loading', fileName: file.name })
  try {
    const doc = await extractDocument(file)
    setSlot({
      status: 'ready',
      fileName: file.name,
      doc,
      sourceKey: sourceKey(file),
    })
  } catch (err) {
    setSlot({
      status: 'error',
      fileName: file.name,
      error:
        err instanceof Error ? err.message : 'No se pudo leer el archivo.',
    })
  }
}

function App() {
  const [left, setLeft] = useState<DocumentSlot>(emptySlot)
  const [right, setRight] = useState<DocumentSlot>(emptySlot)
  const [compare, setCompare] = useState<CompareState | null>(null)
  const currentKey = pairKey(left, right)

  useEffect(() => {
    if (
      currentKey === null ||
      left.status !== 'ready' ||
      right.status !== 'ready'
    ) {
      return
    }

    const controller = new AbortController()
    const leftTokens = tokenizeDocument(left.doc)
    const rightTokens = tokenizeDocument(right.doc)

    compareInWorker(leftTokens, rightTokens, controller.signal)
      .then((result) => {
        setCompare({ status: 'ready', key: currentKey, result })
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setCompare({
          status: 'error',
          key: currentKey,
          error:
            err instanceof Error
              ? err.message
              : 'No se pudo comparar el texto.',
        })
      })

    return () => controller.abort()
  }, [currentKey, left, right])

  return (
    <div className="flex min-h-svh min-w-[1100px] flex-col bg-slate-100 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-7xl px-6 py-4">
          <h1 className="text-xl font-semibold text-slate-900">
            Comparar documentos
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Los archivos se procesan solo en tu navegador. No se envían a ningún
            servidor.
          </p>
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-4 px-6 py-4">
        <div className="grid grid-cols-2 gap-4">
          <DocumentDropzone
            label="Documento A"
            slot={left}
            onFile={(file) => void loadSlot(file, setLeft)}
            onClear={() => setLeft(emptySlot)}
          />
          <DocumentDropzone
            label="Documento B"
            slot={right}
            onFile={(file) => void loadSlot(file, setRight)}
            onClear={() => setRight(emptySlot)}
          />
        </div>

        {currentKey === null ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/70 px-6 text-slate-500">
            Elige dos documentos para ver las diferencias.
          </div>
        ) : null}

        {currentKey !== null &&
        (compare === null || compare.key !== currentKey) ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center gap-3 text-slate-600">
              <span className="size-5 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
              Comparando texto…
            </div>
          </div>
        ) : null}

        {currentKey !== null &&
        compare?.status === 'error' &&
        compare.key === currentKey ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-red-200 bg-white px-6 text-red-700">
            {compare.error}
          </div>
        ) : null}

        {currentKey !== null &&
        compare?.status === 'ready' &&
        compare.key === currentKey &&
        left.status === 'ready' &&
        right.status === 'ready' ? (
          <CompareView
            leftDoc={left.doc}
            rightDoc={right.doc}
            result={compare.result}
          />
        ) : null}
      </main>
    </div>
  )
}

export default App
