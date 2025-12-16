import { HttpAgent } from '@ag-ui/client'
import type { BaseEvent, Message } from '@ag-ui/core'
import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react'
import { aguiReducer, processEvent } from './reducer'
import type {
  AGUIAction,
  AGUIClientState,
  ClientMessage,
  SendUserMessageOptions,
  StartRunOptions,
  ToolRenderer,
  ToolRendererRegistry,
} from './types'
import { createInitialState, generateId } from './types'

/**
 * Props for the AGUIProvider component
 */
export interface AGUIProviderProps {
  children: React.ReactNode
  /** The AG-UI endpoint URL (e.g., "http://localhost:8000") */
  endpoint: string
  /** Optional default thread ID to use */
  defaultThreadId?: string
  /** Optional initial state overrides */
  initialState?: Partial<AGUIClientState>
  /** Optional custom headers for HTTP requests */
  headers?: Record<string, string>
  /** Optional tool renderers for custom tool UI */
  toolRenderers?: ToolRendererRegistry
  /** Optional callback when a tool action is triggered by the user */
  onToolAction?: (toolCallId: string, action: unknown) => void
  /** Optional callback for all events (for debugging/logging) */
  onEvent?: (event: BaseEvent) => void
}

/**
 * Context value exposed by AGUIProvider
 */
export interface AGUIContextValue {
  /** Current state */
  state: AGUIClientState
  /** Actions to interact with the agent */
  actions: {
    /** Start a new agent run */
    startRun: (options?: StartRunOptions) => Promise<void>
    /** Send a user message (convenience wrapper around startRun) */
    sendUserMessage: (
      content: string,
      options?: SendUserMessageOptions,
    ) => Promise<void>
    /** Cancel the current run */
    cancelRun: (runId?: string) => void
    /** Set the active thread */
    setActiveThread: (threadId: string) => void
    /** Clear error state */
    clearError: () => void
    /** Reset all state */
    reset: () => void
  }
  /** Tool rendering utilities */
  tools: {
    /** Get a renderer for a specific tool */
    getToolRenderer: (toolName: string) => ToolRenderer | undefined
    /** Send an action from a tool UI back to the agent */
    sendToolAction: (toolCallId: string, action: unknown) => void
  }
}

/**
 * React context for AG-UI
 */
export const AGUIContext = createContext<AGUIContextValue | null>(null)

/**
 * AGUIProvider component
 * Provides AG-UI state and actions to the component tree
 */
export function AGUIProvider({
  children,
  endpoint,
  defaultThreadId,
  initialState,
  headers,
  toolRenderers = {},
  onToolAction,
  onEvent,
}: AGUIProviderProps) {
  // Initialize state with defaults and any overrides
  const [state, dispatch] = useReducer(
    aguiReducer,
    createInitialState({
      activeThreadId: defaultThreadId,
      ...initialState,
    }),
  )

  // Keep refs for stable callbacks
  const agentRef = useRef<HttpAgent | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  // Initialize the HttpAgent
  useEffect(() => {
    agentRef.current = new HttpAgent({
      url: endpoint,
      headers,
      threadId: defaultThreadId,
      agentId: 'proverbs-agent',
      initialMessages: [
        {
          id: generateId(),
          role: 'user',
          content: 'Generate 3 proverbs for me',
        },
      ],
      initialState: {},
      debug: true,
      description: 'A proverbs agent that can generate proverbs',
    })

    return () => {
      // Cleanup: abort any running requests
      agentRef.current?.abortRun()
    }
  }, [endpoint, headers])

  // Helper to dispatch actions
  const dispatchAction = useCallback((action: AGUIAction) => {
    dispatch(action)
  }, [])

  // Start a new run
  const startRun = useCallback(
    async (options: StartRunOptions = {}) => {
      const agent = agentRef.current
      if (!agent) {
        console.error('Agent not initialized')
        return
      }

      const currentState = stateRef.current

      // Determine thread ID
      const threadId =
        options.threadId || currentState.activeThreadId || generateId()
      const runId = generateId()

      // Set connecting status
      dispatchAction({ type: 'SET_STATUS', payload: 'connecting' })
      dispatchAction({ type: 'SET_ERROR', payload: undefined })

      // Ensure thread exists
      if (!(threadId in currentState.threads)) {
        dispatchAction({
          type: 'CREATE_THREAD',
          payload: {
            id: threadId,
            messages: [],
            runs: [],
            createdAt: Date.now(),
          },
        })
      }

      // Set active thread
      dispatchAction({ type: 'SET_ACTIVE_THREAD', payload: threadId })

      // Gather existing messages for the thread
      const thread = currentState.threads[threadId]
      const existingMessages: Message[] = thread
        ? thread.messages
            .map((msgId) => currentState.messages[msgId])
            .filter(Boolean)
            .map((msg) => ({
              id: msg.id,
              role: msg.role,
              content: msg.content || '',
              ...(msg.toolCalls
                ? {
                    toolCalls: msg.toolCalls.map((tc) => ({
                      id: tc.id,
                      type: 'function' as const,
                      function: {
                        name: tc.name,
                        arguments: tc.arguments,
                      },
                    })),
                  }
                : {}),
            }))
        : []

      // Add any new messages from options
      const allMessages = [
        ...existingMessages,
        ...(options.messages?.map((msg) => ({
          id: msg.id,
          role: msg.role,
          content: msg.content || '',
        })) || []),
      ]

      try {
        // Run the agent
        await agent.runAgent(
          {
            runId,
            tools: options.tools || [],
            context: options.context || [],
            forwardedProps: {
              invocationId: runId,
              newMessages: allMessages,
            },
          },
          {
            // Event handler - process each event through our reducer
            onEvent: ({ event }) => {
              // Call external event handler if provided
              onEvent?.(event)

              // Process the event and update state
              const newState = processEvent(stateRef.current, event)
              console.log('newState', newState)

              // Apply the state changes by dispatching the derived actions
              // We need to compute the diff, but for simplicity we'll use a direct approach
              // by re-processing through our reducer
              const actions = eventToActionsForDispatch(event, stateRef.current)
              actions.forEach(dispatchAction)
            },
          },
        )
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error'
        dispatchAction({ type: 'SET_ERROR', payload: message })
        dispatchAction({ type: 'SET_STATUS', payload: 'error' })
      }
    },
    [dispatchAction, onEvent],
  )

  // Send a user message (convenience method)
  const sendUserMessage = useCallback(
    async (content: string, options: SendUserMessageOptions = {}) => {
      const currentState = stateRef.current

      // Determine thread ID:
      // 1. Use explicit threadId from options
      // 2. If createNewThread is true, force a new thread
      // 3. Use existing activeThreadId
      // 4. Auto-generate a new thread if none exists
      const threadId = options.createNewThread
        ? generateId()
        : options.threadId || currentState.activeThreadId || generateId()

      // Create the user message locally first
      const userMessage: ClientMessage = {
        id: generateId(),
        role: 'user',
        content,
        isStreaming: false,
        createdAt: Date.now(),
      }

      // Add message to state
      dispatchAction({ type: 'CREATE_MESSAGE', payload: userMessage })

      // Ensure thread exists
      if (!(threadId in currentState.threads)) {
        dispatchAction({
          type: 'CREATE_THREAD',
          payload: {
            id: threadId,
            messages: [],
            runs: [],
            createdAt: Date.now(),
          },
        })
      }

      dispatchAction({
        type: 'ADD_MESSAGE_TO_THREAD',
        payload: { threadId, messageId: userMessage.id },
      })

      // Start a run with the new message
      await startRun({
        threadId,
        messages: [userMessage],
      })
    },
    [dispatchAction, startRun],
  )

  // Cancel the current run
  const cancelRun = useCallback(
    (runId?: string) => {
      const agent = agentRef.current
      if (agent) {
        agent.abortRun()
      }

      const targetRunId = runId || stateRef.current.activeRunId
      if (targetRunId) {
        dispatchAction({
          type: 'UPDATE_RUN',
          payload: {
            id: targetRunId,
            status: 'error',
            error: 'Cancelled by user',
            finishedAt: Date.now(),
          },
        })
      }

      dispatchAction({ type: 'SET_ACTIVE_RUN', payload: undefined })
      dispatchAction({ type: 'SET_STATUS', payload: 'idle' })
    },
    [dispatchAction],
  )

  // Set active thread
  const setActiveThread = useCallback(
    (threadId: string) => {
      dispatchAction({ type: 'SET_ACTIVE_THREAD', payload: threadId })
    },
    [dispatchAction],
  )

  // Clear error
  const clearError = useCallback(() => {
    dispatchAction({ type: 'SET_ERROR', payload: undefined })
    if (stateRef.current.status === 'error') {
      dispatchAction({ type: 'SET_STATUS', payload: 'idle' })
    }
  }, [dispatchAction])

  // Reset all state
  const reset = useCallback(() => {
    dispatchAction({ type: 'RESET' })
  }, [dispatchAction])

  // Tool renderer getter
  const getToolRenderer = useCallback(
    (toolName: string): ToolRenderer | undefined => {
      return toolRenderers[toolName]
    },
    [toolRenderers],
  )

  // Send tool action
  const sendToolAction = useCallback(
    (toolCallId: string, action: unknown) => {
      onToolAction?.(toolCallId, action)
    },
    [onToolAction],
  )

  // Memoize context value
  const contextValue = useMemo<AGUIContextValue>(
    () => ({
      state,
      actions: {
        startRun,
        sendUserMessage,
        cancelRun,
        setActiveThread,
        clearError,
        reset,
      },
      tools: {
        getToolRenderer,
        sendToolAction,
      },
    }),
    [
      state,
      startRun,
      sendUserMessage,
      cancelRun,
      setActiveThread,
      clearError,
      reset,
      getToolRenderer,
      sendToolAction,
    ],
  )

  return (
    <AGUIContext.Provider value={contextValue}>{children}</AGUIContext.Provider>
  )
}

// Import the eventToActions function for use in the provider
import { eventToActions } from './reducer'

/**
 * Helper to get actions for dispatch from an event
 */
function eventToActionsForDispatch(
  event: BaseEvent,
  state: AGUIClientState,
): AGUIAction[] {
  return eventToActions(event, state)
}
