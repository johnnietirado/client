import type { BaseEvent } from '@ag-ui/core'
import { EventType } from '@ag-ui/core'
import { applyPatch } from 'fast-json-patch'
import type { AGUIAction, AGUIClientState, ClientMessage } from './types'
import { createInitialState } from './types'

/**
 * Pure reducer for AG-UI client state
 * Handles both internal actions and AG-UI events
 */
export function aguiReducer(
  state: AGUIClientState,
  action: AGUIAction,
): AGUIClientState {
  switch (action.type) {
    case 'SET_STATUS':
      return { ...state, status: action.payload }

    case 'SET_ERROR':
      return { ...state, error: action.payload }

    case 'SET_ACTIVE_THREAD':
      return { ...state, activeThreadId: action.payload }

    case 'SET_ACTIVE_RUN':
      return { ...state, activeRunId: action.payload }

    case 'CREATE_THREAD':
      return {
        ...state,
        threads: {
          ...state.threads,
          [action.payload.id]: action.payload,
        },
      }

    case 'CREATE_RUN':
      return {
        ...state,
        runs: {
          ...state.runs,
          [action.payload.id]: action.payload,
        },
        threads: state.threads[action.payload.threadId]
          ? {
              ...state.threads,
              [action.payload.threadId]: {
                ...state.threads[action.payload.threadId],
                runs: [
                  ...state.threads[action.payload.threadId].runs,
                  action.payload.id,
                ],
              },
            }
          : state.threads,
      }

    case 'UPDATE_RUN': {
      const existingRun = state.runs[action.payload.id]
      if (!existingRun) return state
      return {
        ...state,
        runs: {
          ...state.runs,
          [action.payload.id]: { ...existingRun, ...action.payload },
        },
      }
    }

    case 'CREATE_MESSAGE':
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.payload.id]: action.payload,
        },
      }

    case 'UPDATE_MESSAGE': {
      const existingMessage = state.messages[action.payload.id]
      if (!existingMessage) return state
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.payload.id]: { ...existingMessage, ...action.payload },
        },
      }
    }

    case 'APPEND_MESSAGE_CONTENT': {
      const message = state.messages[action.payload.id]
      if (!message) return state
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.payload.id]: {
            ...message,
            content: (message.content || '') + action.payload.delta,
          },
        },
      }
    }

    case 'CREATE_TOOL_CALL':
      return {
        ...state,
        toolCalls: {
          ...state.toolCalls,
          [action.payload.id]: action.payload,
        },
      }

    case 'UPDATE_TOOL_CALL': {
      const existingToolCall = state.toolCalls[action.payload.id]
      if (!existingToolCall) return state
      return {
        ...state,
        toolCalls: {
          ...state.toolCalls,
          [action.payload.id]: { ...existingToolCall, ...action.payload },
        },
      }
    }

    case 'APPEND_TOOL_CALL_ARGS': {
      const toolCall = state.toolCalls[action.payload.id]
      if (!toolCall) return state
      return {
        ...state,
        toolCalls: {
          ...state.toolCalls,
          [action.payload.id]: {
            ...toolCall,
            arguments: (toolCall.arguments || '') + action.payload.delta,
          },
        },
      }
    }

    case 'SET_SHARED_STATE':
      return {
        ...state,
        sharedState: action.payload,
      }

    case 'PATCH_SHARED_STATE': {
      try {
        const result = applyPatch(
          state.sharedState,
          action.payload as Parameters<typeof applyPatch>[1],
          true,
          false,
        )
        return {
          ...state,
          sharedState: result.newDocument as Record<string, unknown>,
        }
      } catch (error) {
        console.warn('Failed to apply state patch:', error)
        return state
      }
    }

    case 'SET_MESSAGES_SNAPSHOT': {
      const { threadId, messages } = action.payload
      const messageIds: string[] = []
      const newMessages = { ...state.messages }

      for (const message of messages) {
        newMessages[message.id] = message
        messageIds.push(message.id)
      }

      return {
        ...state,
        messages: newMessages,
        threads: {
          ...state.threads,
          [threadId]: {
            ...(state.threads[threadId] || {
              id: threadId,
              runs: [],
              createdAt: Date.now(),
            }),
            messages: messageIds,
          },
        },
      }
    }

    case 'ADD_MESSAGE_TO_THREAD': {
      const { threadId, messageId } = action.payload
      const thread = state.threads[threadId]
      if (!thread) return state

      // Don't add duplicate message IDs
      if (thread.messages.includes(messageId)) return state

      return {
        ...state,
        threads: {
          ...state.threads,
          [threadId]: {
            ...thread,
            messages: [...thread.messages, messageId],
          },
        },
      }
    }

    case 'RESET':
      return createInitialState()

    default:
      return state
  }
}

/**
 * Convert an AG-UI event to reducer actions
 * This function maps AG-UI protocol events to our internal action types
 */
export function eventToActions(
  event: BaseEvent,
  state: AGUIClientState,
): AGUIAction[] {
  const actions: AGUIAction[] = []
  const eventType = event.type as EventType

  switch (eventType) {
    case EventType.RUN_STARTED: {
      const { threadId, runId } = event as BaseEvent & {
        threadId: string
        runId: string
      }

      // Ensure thread exists
      if (!state.threads[threadId]) {
        actions.push({
          type: 'CREATE_THREAD',
          payload: {
            id: threadId,
            messages: [],
            runs: [],
            createdAt: Date.now(),
          },
        })
      }

      // Create run
      actions.push({
        type: 'CREATE_RUN',
        payload: {
          id: runId,
          threadId,
          status: 'running',
          startedAt: Date.now(),
        },
      })

      actions.push({ type: 'SET_ACTIVE_THREAD', payload: threadId })
      actions.push({ type: 'SET_ACTIVE_RUN', payload: runId })
      actions.push({ type: 'SET_STATUS', payload: 'streaming' })
      break
    }

    case EventType.RUN_FINISHED: {
      const { runId } = event as BaseEvent & { runId: string }
      actions.push({
        type: 'UPDATE_RUN',
        payload: {
          id: runId,
          status: 'completed',
          finishedAt: Date.now(),
        },
      })
      actions.push({ type: 'SET_ACTIVE_RUN', payload: undefined })
      actions.push({ type: 'SET_STATUS', payload: 'idle' })
      break
    }

    case EventType.RUN_ERROR: {
      const { runId, message } = event as BaseEvent & {
        runId?: string
        message: string
      }
      if (runId) {
        actions.push({
          type: 'UPDATE_RUN',
          payload: {
            id: runId,
            status: 'error',
            error: message,
            finishedAt: Date.now(),
          },
        })
      }
      actions.push({ type: 'SET_ERROR', payload: message })
      actions.push({ type: 'SET_STATUS', payload: 'error' })
      break
    }

    case EventType.TEXT_MESSAGE_START: {
      const { messageId, role } = event as BaseEvent & {
        messageId: string
        role: string
      }
      const threadId = state.activeThreadId

      actions.push({
        type: 'CREATE_MESSAGE',
        payload: {
          id: messageId,
          role: role as 'assistant' | 'user' | 'system' | 'tool',
          content: '',
          isStreaming: true,
          createdAt: Date.now(),
        },
      })

      if (threadId) {
        actions.push({
          type: 'ADD_MESSAGE_TO_THREAD',
          payload: { threadId, messageId },
        })
      }
      break
    }

    case EventType.TEXT_MESSAGE_CONTENT: {
      const { messageId, delta } = event as BaseEvent & {
        messageId: string
        delta: string
      }
      actions.push({
        type: 'APPEND_MESSAGE_CONTENT',
        payload: { id: messageId, delta },
      })
      break
    }

    case EventType.TEXT_MESSAGE_END: {
      const { messageId } = event as BaseEvent & { messageId: string }
      actions.push({
        type: 'UPDATE_MESSAGE',
        payload: { id: messageId, isStreaming: false },
      })
      break
    }

    case EventType.TOOL_CALL_START: {
      const { toolCallId, toolCallName, parentMessageId } =
        event as BaseEvent & {
          toolCallId: string
          toolCallName: string
          parentMessageId?: string
        }
      actions.push({
        type: 'CREATE_TOOL_CALL',
        payload: {
          id: toolCallId,
          name: toolCallName,
          arguments: '',
          status: 'pending',
          parentMessageId,
        },
      })
      break
    }

    case EventType.TOOL_CALL_ARGS: {
      const { toolCallId, delta } = event as BaseEvent & {
        toolCallId: string
        delta: string
      }
      // First update to streaming if still pending
      if (state.toolCalls[toolCallId]?.status === 'pending') {
        actions.push({
          type: 'UPDATE_TOOL_CALL',
          payload: { id: toolCallId, status: 'streaming' },
        })
      }
      actions.push({
        type: 'APPEND_TOOL_CALL_ARGS',
        payload: { id: toolCallId, delta },
      })
      break
    }

    case EventType.TOOL_CALL_END: {
      const { toolCallId } = event as BaseEvent & { toolCallId: string }
      actions.push({
        type: 'UPDATE_TOOL_CALL',
        payload: { id: toolCallId, status: 'completed' },
      })
      break
    }

    case EventType.TOOL_CALL_RESULT: {
      const { toolCallId, result, error } = event as BaseEvent & {
        toolCallId: string
        result?: string
        error?: string
      }
      actions.push({
        type: 'UPDATE_TOOL_CALL',
        payload: {
          id: toolCallId,
          result,
          error,
          status: error ? 'error' : 'completed',
        },
      })
      break
    }

    case EventType.STATE_SNAPSHOT: {
      const { snapshot } = event as BaseEvent & {
        snapshot: Record<string, unknown>
      }
      actions.push({
        type: 'SET_SHARED_STATE',
        payload: snapshot,
      })
      break
    }

    case EventType.STATE_DELTA: {
      const { delta } = event as BaseEvent & {
        delta: Array<{ op: string; path: string; value?: unknown }>
      }
      actions.push({
        type: 'PATCH_SHARED_STATE',
        payload: delta,
      })
      break
    }

    case EventType.MESSAGES_SNAPSHOT: {
      const { messages } = event as BaseEvent & {
        messages: Array<{
          id: string
          role: string
          content: string
          toolCalls?: Array<{
            id: string
            type: string
            function: { name: string; arguments: string }
          }>
          toolCallId?: string
        }>
      }
      const threadId = state.activeThreadId
      if (threadId) {
        const clientMessages: ClientMessage[] = messages.map((msg) => ({
          id: msg.id,
          role: msg.role as 'assistant' | 'user' | 'system' | 'tool',
          content: msg.content,
          toolCalls: msg.toolCalls?.map((tc) => ({
            id: tc.id,
            name: tc.function.name,
            arguments: tc.function.arguments,
            status: 'completed' as const,
          })),
          toolCallId: msg.toolCallId,
          isStreaming: false,
        }))
        actions.push({
          type: 'SET_MESSAGES_SNAPSHOT',
          payload: { threadId, messages: clientMessages },
        })
      }
      break
    }

    // Handle step events (optional, for tracking)
    case EventType.STEP_STARTED:
    case EventType.STEP_FINISHED:
      // These can be tracked if needed for UI purposes
      break

    // Handle raw and custom events
    case EventType.RAW:
    case EventType.CUSTOM:
      // These can be handled by subscribers if needed
      break

    default:
      // Unknown event type - log for debugging
      console.debug('Unhandled AG-UI event type:', eventType)
  }

  return actions
}

/**
 * Apply multiple actions to state in sequence
 */
export function applyActions(
  state: AGUIClientState,
  actions: AGUIAction[],
): AGUIClientState {
  return actions.reduce((currentState, action) => {
    return aguiReducer(currentState, action)
  }, state)
}

/**
 * Process an AG-UI event and return the new state
 */
export function processEvent(
  state: AGUIClientState,
  event: BaseEvent,
): AGUIClientState {
  const actions = eventToActions(event, state)
  return applyActions(state, actions)
}
