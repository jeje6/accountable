import { CircleAlert, CircleCheck } from 'lucide-react'
import { Toast } from 'radix-ui'
import { useSyncExternalStore } from 'react'

interface Message {
  id: number
  text: string
  kind: 'done' | 'error'
}

let messages: Message[] = []
let nextId = 1
const listeners = new Set<() => void>()

function set(next: Message[]) {
  messages = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function toast(text: string, kind: Message['kind'] = 'done') {
  set([...messages.slice(-2), { id: nextId++, text, kind }])
}

export function Toaster() {
  const shown = useSyncExternalStore(subscribe, () => messages)
  return (
    <Toast.Provider label="Message" duration={4000} swipeDirection="right">
      {shown.map(({ id, text, kind }) => (
        <Toast.Root
          key={id}
          className={`toast ${kind}`}
          type={kind === 'error' ? 'foreground' : 'background'}
          duration={kind === 'error' ? 8000 : undefined}
          onOpenChange={(open) => !open && set(messages.filter((m) => m.id !== id))}
        >
          {kind === 'error' ? (
            <CircleAlert size={18} aria-hidden />
          ) : (
            <CircleCheck size={18} aria-hidden />
          )}
          <Toast.Description>{text}</Toast.Description>
        </Toast.Root>
      ))}
      <Toast.Viewport className="toasts" label="Messages ({hotkey})" />
    </Toast.Provider>
  )
}
