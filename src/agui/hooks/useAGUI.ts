import { useContext } from 'react'
import type { AGUIContextValue } from '../context'
import { AGUIContext } from '../context'

/**
 * Hook to access the AG-UI context
 * Returns the full context value with state and actions
 *
 * @throws Error if used outside of AGUIProvider
 *
 * @example
 * ```tsx
 * function ChatComponent() {
 *   const { state, actions } = useAGUI()
 *
 *   const handleSend = () => {
 *     actions.sendUserMessage('Hello!')
 *   }
 *
 *   return (
 *     <div>
 *       <p>Status: {state.status}</p>
 *       <button onClick={handleSend}>Send</button>
 *     </div>
 *   )
 * }
 * ```
 */
export function useAGUI(): AGUIContextValue {
  const context = useContext(AGUIContext)

  if (!context) {
    throw new Error(
      'useAGUI must be used within an AGUIProvider. ' +
        'Make sure to wrap your component tree with <AGUIProvider>.',
    )
  }

  return context
}
