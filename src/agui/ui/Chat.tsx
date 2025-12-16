import { cn } from '@/lib/utils'
import React, { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useAGUI } from '../hooks/useAGUI'
import { useAGUIThread } from '../hooks/useAGUIThread'
import { useAGUIToolRenderer } from '../hooks/useAGUIToolRenderer'
import type { ClientMessage, ClientToolCall } from '../types'

/**
 * Props for the styled Chat component
 */
export interface ChatProps {
  /** Thread ID to use. Uses active thread if not provided. */
  threadId?: string
  /** Additional CSS class name */
  className?: string
  /** Title displayed in the header */
  title?: string
  /** Subtitle displayed in the header */
  subtitle?: string
  /** Input placeholder text */
  placeholder?: string
  /** Whether to show the header */
  showHeader?: boolean
  /** Custom message renderer */
  renderMessage?: (message: ClientMessage) => React.ReactNode
  /** Custom tool call renderer */
  renderToolCall?: (toolCall: ClientToolCall) => React.ReactNode
}

/**
 * Styled chat component with Tailwind CSS
 * A batteries-included chat UI that uses the headless primitives under the hood
 *
 * @example
 * ```tsx
 * import { AGUIProvider } from '@/agui'
 * import { Chat } from '@/agui/ui'
 *
 * function App() {
 *   return (
 *     <AGUIProvider endpoint="http://localhost:8000">
 *       <Chat className="h-[600px]" title="AI Assistant" />
 *     </AGUIProvider>
 *   )
 * }
 * ```
 */
export function Chat({
  threadId,
  className,
  title = 'Chat',
  subtitle,
  placeholder = 'Type a message...',
  showHeader = true,
  renderMessage: customRenderMessage,
  renderToolCall: customRenderToolCall,
}: ChatProps) {
  const [input, setInput] = useState('')
  const { actions, state } = useAGUI()
  const { messages, isStreaming, toolCalls } = useAGUIThread(threadId)
  const { renderToolCall: defaultRenderToolCall, hasRenderer } =
    useAGUIToolRenderer()
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleSubmit = () => {
    const trimmed = input.trim()
    if (!trimmed || isStreaming) return

    actions.sendUserMessage(trimmed, { threadId })
    setInput('')
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const renderMessage = (message: ClientMessage) => {
    if (customRenderMessage) {
      return customRenderMessage(message)
    }

    const isUser = message.role === 'user'
    const isAssistant = message.role === 'assistant'
    const isSystem = message.role === 'system'

    return (
      <div
        className={cn('flex w-full', isUser ? 'justify-end' : 'justify-start')}
      >
        <div
          className={cn(
            'max-w-[80%] rounded-2xl px-4 py-2.5',
            isUser
              ? 'bg-primary text-primary-foreground'
              : isAssistant
                ? 'bg-muted text-foreground'
                : 'bg-accent text-accent-foreground border border-border',
          )}
        >
          {isSystem && (
            <div className="text-xs font-semibold mb-1 opacity-70">System</div>
          )}
          <div className="whitespace-pre-wrap break-words">
            {message.content}
            {message.isStreaming && (
              <span className="inline-block w-2 h-4 ml-0.5 bg-current animate-pulse" />
            )}
          </div>
        </div>
      </div>
    )
  }

  const renderToolCallItem = (toolCall: ClientToolCall) => {
    if (customRenderToolCall) {
      return customRenderToolCall(toolCall)
    }

    if (hasRenderer(toolCall.name)) {
      return defaultRenderToolCall(toolCall)
    }

    // Default tool call display
    return (
      <div className="flex justify-start">
        <div className="max-w-[85%] bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2 text-sm">
          <div className="flex items-center gap-2 font-medium text-green-800 dark:text-green-200 mb-1">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <span>{toolCall.name}</span>
            {toolCall.status === 'streaming' && (
              <span className="text-xs opacity-70">(running...)</span>
            )}
          </div>
          {toolCall.arguments && (
            <div className="text-xs text-muted-foreground mb-1">
              <span className="opacity-70">Args: </span>
              <code className="bg-black/5 dark:bg-white/5 px-1 rounded">
                {toolCall.arguments.length > 100
                  ? `${toolCall.arguments.slice(0, 100)}...`
                  : toolCall.arguments}
              </code>
            </div>
          )}
          {toolCall.result && (
            <div className="text-xs">
              <span className="opacity-70">Result: </span>
              <code className="bg-black/5 dark:bg-white/5 px-1 rounded">
                {toolCall.result.length > 200
                  ? `${toolCall.result.slice(0, 200)}...`
                  : toolCall.result}
              </code>
            </div>
          )}
          {toolCall.error && (
            <div className="text-xs text-red-600 dark:text-red-400">
              Error: {toolCall.error}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Group tool calls by parent message
  const getToolCallsForMessage = (messageId: string) =>
    toolCalls.filter((tc) => tc.parentMessageId === messageId)

  return (
    <div
      className={cn(
        'flex flex-col bg-background border border-border rounded-lg overflow-hidden',
        className,
      )}
    >
      {/* Header */}
      {showHeader && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
          <div>
            <h2 className="font-semibold text-foreground">{title}</h2>
            {subtitle && (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isStreaming && (
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <span>Responding...</span>
              </div>
            )}
            {state.status === 'error' && (
              <div className="flex items-center gap-1.5 text-sm text-destructive">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
                <span>Error</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <svg
              className="w-12 h-12 mb-3 opacity-50"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
            <p className="text-sm">Start a conversation</p>
            <p className="text-xs opacity-70">
              Send a message to begin chatting
            </p>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <div key={message.id} className="space-y-2">
                {renderMessage(message)}
                {getToolCallsForMessage(message.id).map((toolCall) => (
                  <div key={toolCall.id} className="ml-4">
                    {renderToolCallItem(toolCall)}
                  </div>
                ))}
              </div>
            ))}
            {isStreaming && messages.every((m) => !m.isStreaming) && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-2xl px-4 py-2.5">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce" />
                    <span
                      className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce"
                      style={{ animationDelay: '0.1s' }}
                    />
                    <span
                      className="w-2 h-2 bg-foreground/40 rounded-full animate-bounce"
                      style={{ animationDelay: '0.2s' }}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Error message */}
      {state.error && (
        <div className="px-4 py-2 bg-destructive/10 border-t border-destructive/20">
          <div className="flex items-center justify-between">
            <p className="text-sm text-destructive">{state.error}</p>
            <button
              onClick={() => actions.clearError()}
              className="text-xs text-destructive hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-4 border-t border-border bg-card">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isStreaming}
            placeholder={isStreaming ? 'Waiting for response...' : placeholder}
            className={cn(
              'flex-1 px-4 py-2.5 rounded-full',
              'bg-muted border border-input',
              'text-foreground placeholder:text-muted-foreground',
              'focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'transition-colors',
            )}
          />
          <button
            onClick={handleSubmit}
            disabled={isStreaming || !input.trim()}
            className={cn(
              'px-4 py-2.5 rounded-full',
              'bg-primary text-primary-foreground',
              'font-medium',
              'hover:bg-primary/90',
              'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'transition-colors',
            )}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
          </button>
          {isStreaming && (
            <button
              onClick={() => actions.cancelRun()}
              className={cn(
                'px-4 py-2.5 rounded-full',
                'bg-destructive text-destructive-foreground',
                'font-medium',
                'hover:bg-destructive/90',
                'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
                'transition-colors',
              )}
              title="Cancel"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
