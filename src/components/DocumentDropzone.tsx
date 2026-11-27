import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { formatPageCount } from '../lib/text.ts'
import type { DocumentSlot } from '../lib/types.ts'

type Props = {
  label: string
  slot: DocumentSlot
  onFile: (file: File) => void
  onClear: () => void
}

export function DocumentDropzone({ label, slot, onFile, onClear }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const openPicker = () => inputRef.current?.click()

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPicker()
    }
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) onFile(file)
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={openPicker}
      onKeyDown={handleKeyDown}
      onDragEnter={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`rounded-xl border-2 border-dashed bg-white p-5 text-left transition-colors ${
        dragging
          ? 'border-blue-500 bg-blue-50'
          : slot.status === 'error'
            ? 'border-red-300'
            : 'border-slate-300 hover:border-slate-400'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ''
        }}
      />

      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        {label}
      </p>

      {slot.status === 'empty' ? (
        <div className="mt-3">
          <p className="font-medium text-slate-800">Arrastra un PDF o Word (.docx)</p>
          <p className="mt-1 text-sm text-slate-500">o haz clic para elegir un archivo</p>
        </div>
      ) : null}

      {slot.status === 'loading' ? (
        <div className="mt-3 flex items-center gap-3">
          <span className="size-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
          <div>
            <p className="font-medium text-slate-800">{slot.fileName}</p>
            <p className="text-sm text-slate-500">Extrayendo texto…</p>
          </div>
        </div>
      ) : null}

      {slot.status === 'ready' ? (
        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{slot.fileName}</p>
            <p className="mt-1 text-sm text-slate-500">
              {slot.doc.kind === 'pdf' ? 'PDF' : 'Word'} · {formatPageCount(slot.doc.pageCount)}
            </p>
            {slot.doc.warning ? (
              <p className="mt-2 text-sm text-amber-700">{slot.doc.warning}</p>
            ) : null}
          </div>
          <button
            type="button"
            className="shrink-0 rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            onClick={(event) => {
              event.stopPropagation()
              onClear()
            }}
          >
            Quitar
          </button>
        </div>
      ) : null}

      {slot.status === 'error' ? (
        <div className="mt-3">
          <p className="truncate font-medium text-slate-900">{slot.fileName}</p>
          <p className="mt-1 text-sm text-red-600">{slot.error}</p>
          <p className="mt-2 text-sm text-slate-500">Haz clic para elegir otro archivo</p>
        </div>
      ) : null}
    </div>
  )
}
