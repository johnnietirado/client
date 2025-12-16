import { useMemo } from 'react'
import type { ClientMessage, ClientToolCall, Run, Thread } from '../types'
import { useAGUI } from './useAGUI'

/**
 * Return type for useAGUIThread hook
 */
export interface UseAGUIThreadResult {
  /** The thread object, or undefined if not found */
  thread: Thread | undefined
  /** Ordered array of messages for this thread */
  messages: ClientMessage[]
  /** Array of runs for this thread */
  runs: Run[]
  /** The currently active run, if any */
  activeRun: Run | undefined
  /** Whether the thread is currently streaming a response */
  isStreaming: boolean
  /** All tool calls associated with messages in this thread */
  toolCalls: ClientToolCall[]
  /** The thread ID being used */
  threadId: string | undefined
}

/**
 * Hook to access data for a specific thread
 * Provides derived state for messages, runs, and streaming status
 *
 * @param threadId - Optional thread ID. If not provided, uses the active thread.
 *
 * @example
 * ```tsx
 * function ThreadView({ threadId }: { threadId?: string }) {
 *   const { messages, isStreaming, activeRun } = useAGUIThread(threadId)
 *
 *   return (
 *     <div>
 *       {messages.map(msg => (
 *         <div key={msg.id}>{msg.content}</div>
 *       ))}
 *       {isStreaming && <div>Assistant is typing...</div>}
 *     </div>
 *   )
 * }
 * ```
 */
export function useAGUIThread(threadId?: string): UseAGUIThreadResult {
  const { state } = useAGUI()

  // Determine which thread to use
  const effectiveThreadId = threadId || state.activeThreadId

  return useMemo(() => {
    const thread = effectiveThreadId
      ? state.threads[effectiveThreadId]
      : undefined

    // Get messages for this thread in order
    const messages: ClientMessage[] = thread
      ? thread.messages
          .map((msgId) => state.messages[msgId])
          .filter((msg): msg is ClientMessage => msg !== undefined)
      : []

    // Get runs for this thread
    const runs: Run[] = thread
      ? thread.runs
          .map((runId) => state.runs[runId])
          .filter((run): run is Run => run !== undefined)
      : []

    // Get the active run if it belongs to this thread
    const activeRun = state.activeRunId
      ? state.runs[state.activeRunId]
      : undefined

    const isActiveRunForThread =
      activeRun && effectiveThreadId && activeRun.threadId === effectiveThreadId

    // Determine if streaming (active run for this thread and status is streaming)
    const isStreaming = isActiveRunForThread && state.status === 'streaming'

    // Collect all tool calls from messages in this thread
    const toolCalls: ClientToolCall[] = []
    for (const message of messages) {
      if (message.toolCalls) {
        toolCalls.push(...message.toolCalls)
      }
    }

    // Also include any standalone tool calls from state that might not be in messages yet
    const messageToolCallIds = new Set(toolCalls.map((tc) => tc.id))
    for (const toolCall of Object.values(state.toolCalls)) {
      if (!messageToolCallIds.has(toolCall.id)) {
        // Check if this tool call's parent message is in our thread
        if (
          toolCall.parentMessageId &&
          messages.some((msg) => msg.id === toolCall.parentMessageId)
        ) {
          toolCalls.push(toolCall)
        }
      }
    }

    return {
      thread,
      messages,
      runs,
      activeRun: isActiveRunForThread ? activeRun : undefined,
      isStreaming: isStreaming ?? false,
      toolCalls,
      threadId: effectiveThreadId,
    }
  }, [
    effectiveThreadId,
    state.threads,
    state.messages,
    state.runs,
    state.toolCalls,
    state.activeRunId,
    state.status,
  ])
}
