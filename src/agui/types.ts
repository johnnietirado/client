import type { Message } from '@ag-ui/core'

/**
 * Client-side tool call with execution status tracking
 */
export interface ClientToolCall {
  id: string
  name: string
  arguments: string
  result?: string
  status: 'pending' | 'streaming' | 'completed' | 'error'
  error?: string
  parentMessageId?: string
}

/**
 * Client-side extended message with streaming state
 */
export interface ClientMessage extends Omit<Message, 'toolCalls'> {
  isStreaming?: boolean
  toolCalls?: ClientToolCall[]
  createdAt?: number
}

/**
 * Thread aggregates messages for a conversation
 */
export interface Thread {
  id: string
  messages: string[] // Message IDs in order
  runs: string[] // Run IDs
  createdAt: number
}

/**
 * Run represents a single agent execution
 */
export interface Run {
  id: string
  threadId: string
  status: 'pending' | 'running' | 'completed' | 'error'
  error?: string
  startedAt?: number
  finishedAt?: number
}

/**
 * Complete client state for AG-UI
 */
export interface AGUIClientState {
  threads: Record<string, Thread>
  runs: Record<string, Run>
  messages: Record<string, ClientMessage>
  toolCalls: Record<string, ClientToolCall>
  sharedState: Record<string, unknown>
  activeThreadId?: string
  activeRunId?: string
  status: 'idle' | 'connecting' | 'streaming' | 'error'
  error?: string
}

/**
 * Options for starting a new run
 */
export interface StartRunOptions {
  threadId?: string
  messages?: ClientMessage[]
  tools?: Array<{
    name: string
    description: string
    parameters?: Record<string, unknown>
  }>
  state?: Record<string, unknown>
  context?: Array<{
    description: string
    value: string
  }>
}

/**
 * Options for sending a user message
 */
export interface SendUserMessageOptions {
  threadId?: string
  createNewThread?: boolean
}

/**
 * Tool renderer function type
 */
export type ToolRenderer = (toolCall: ClientToolCall) => React.ReactNode

/**
 * Tool renderer registry mapping tool names to renderers
 */
export type ToolRendererRegistry = Record<string, ToolRenderer>

/**
 * Action types for the reducer
 */
export type AGUIAction =
  | { type: 'SET_STATUS'; payload: AGUIClientState['status'] }
  | { type: 'SET_ERROR'; payload: string | undefined }
  | { type: 'SET_ACTIVE_THREAD'; payload: string }
  | { type: 'SET_ACTIVE_RUN'; payload: string | undefined }
  | { type: 'CREATE_THREAD'; payload: Thread }
  | { type: 'CREATE_RUN'; payload: Run }
  | { type: 'UPDATE_RUN'; payload: Partial<Run> & { id: string } }
  | { type: 'CREATE_MESSAGE'; payload: ClientMessage }
  | { type: 'UPDATE_MESSAGE'; payload: Partial<ClientMessage> & { id: string } }
  | { type: 'APPEND_MESSAGE_CONTENT'; payload: { id: string; delta: string } }
  | { type: 'CREATE_TOOL_CALL'; payload: ClientToolCall }
  | {
      type: 'UPDATE_TOOL_CALL'
      payload: Partial<ClientToolCall> & { id: string }
    }
  | { type: 'APPEND_TOOL_CALL_ARGS'; payload: { id: string; delta: string } }
  | { type: 'SET_SHARED_STATE'; payload: Record<string, unknown> }
  | {
      type: 'PATCH_SHARED_STATE'
      payload: Array<{ op: string; path: string; value?: unknown }>
    }
  | {
      type: 'SET_MESSAGES_SNAPSHOT'
      payload: { threadId: string; messages: Array<ClientMessage> }
    }
  | {
      type: 'ADD_MESSAGE_TO_THREAD'
      payload: { threadId: string; messageId: string }
    }
  | { type: 'RESET' }

/**
 * Initial state factory
 */
export function createInitialState(
  overrides?: Partial<AGUIClientState>,
): AGUIClientState {
  return {
    threads: {},
    runs: {},
    messages: {},
    toolCalls: {},
    sharedState: {},
    activeThreadId: undefined,
    activeRunId: undefined,
    status: 'idle',
    error: undefined,
    ...overrides,
  }
}

/**
 * Generate a unique ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}
