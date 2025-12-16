// AG-UI React Client Library
// Main public exports

// Types
export type {
  AGUIClientState,
  ClientMessage,
  ClientToolCall,
  Run,
  SendUserMessageOptions,
  StartRunOptions,
  Thread,
} from './types'

// Context and Provider
export { AGUIContext, AGUIProvider } from './context'
export type { AGUIContextValue, AGUIProviderProps } from './context'

// Hooks
export { useAGUI, useAGUIThread, useAGUIToolRenderer } from './hooks'

// Headless Components
export { AGUIChat, AGUIInput, AGUIMessageList } from './components'
export type {
  AGUIChatProps,
  AGUIInputProps,
  AGUIMessageListProps,
} from './components'

// Re-export useful types from @ag-ui/core
export { EventType } from '@ag-ui/core'
export type { BaseEvent, Message, RunAgentInput, Tool } from '@ag-ui/core'
