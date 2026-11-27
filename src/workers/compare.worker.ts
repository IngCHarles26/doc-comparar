import { compareTokens } from '../lib/diffWords.ts'
import type { Token } from '../lib/types.ts'

type Request = {
  left: Token[]
  right: Token[]
}

addEventListener('message', (event: MessageEvent<Request>) => {
  postMessage(compareTokens(event.data.left, event.data.right))
})
