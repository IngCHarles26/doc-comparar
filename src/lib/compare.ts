import { compareTokens } from './diffWords.ts'
import type { CompareResult, Token } from './types.ts'

export function compareInWorker(
  left: Token[],
  right: Token[],
  signal?: AbortSignal,
): Promise<CompareResult> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(compareTokens(left, right))
  }

  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'))
  }

  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('../workers/compare.worker.ts', import.meta.url),
      { type: 'module' },
    )

    let settled = false

    const finish = () => {
      worker.terminate()
      signal?.removeEventListener('abort', onAbort)
    }

    const settle = (action: () => void) => {
      if (settled) return
      settled = true
      finish()
      action()
    }

    const onAbort = () => {
      settle(() => reject(new DOMException('Aborted', 'AbortError')))
    }

    signal?.addEventListener('abort', onAbort)

    worker.onmessage = (event: MessageEvent<CompareResult>) => {
      settle(() => resolve(event.data))
    }

    worker.onerror = () => {
      settle(() => {
        try {
          resolve(compareTokens(left, right))
        } catch (err) {
          reject(err)
        }
      })
    }

    worker.postMessage({ left, right })
  })
}
