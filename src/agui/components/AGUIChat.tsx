import React, { type ReactNode } from 'react'
import { useAGUIThread } from '../hooks/useAGUIThread'
import { useAGUIToolRenderer } from '../hooks/useAGUIToolRenderer'
import type { ClientMessage, ClientToolCall } from '../types'
import { AGUIInput } from './AGUIInput'
import { AGUIMessageList } from './AGUIMessageList'

/**
 * Props for AGUIChat component
 */
export interface AGUIChatProps {
  /** Thread ID to use. Uses active thread if not provided. */
  threadId?: string
  /** Custom message renderer */
  renderMessage?: (message: ClientMessage) => ReactNode
  /** Custom input renderer */
  renderInput?: (props: {
    onSubmit: (content: string) => void
    disabled: boolean
    isStreaming: boolean
  }) => ReactNode
  /** Custom tool call renderer */
  renderToolCall?: (toolCall: ClientToolCall) => ReactNode
  /** Header content */
  header?: ReactNode
  /** Footer content (in addition to input) */
  footer?: ReactNode
  /** Empty state content */
  emptyState?: ReactNode
  /** Loading indicator when streaming */
  streamingIndicator?: ReactNode
  /** Additional CSS class name */
  className?: string
  /** Additional inline styles */
  style?: React.CSSProperties
  /** Input placeholder */
  inputPlaceholder?: string
  /** Children (rendered between messages and input) */
  children?: ReactNode
}

/**
 * Default streaming indicator
 */
function DefaultStreamingIndicator() {
  return (
    <div
      style={{
        padding: '0.5rem',
        fontSize: '0.875rem',
        color: '#6b7280',
        fontStyle: 'italic',
      }}
    >
      Assistant is thinking...
    </div>
  )
}

/**
 * Default empty state
 */
function DefaultEmptyState() {
  return (
    <div
      style={{
        display: 'flex',
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        color: '#9ca3af',
        fontSize: '0.875rem',
      }}
    >
      Start a conversation by sending a message
    </div>
  )
}

/**
 * Headless chat component that composes MessageList and Input
 * Provides a complete chat interface with customizable rendering
 *
 * @example
 * ```tsx
 * // Basic usage with defaults
 * <AGUIChat />
 *
 * // With custom message rendering
 * <AGUIChat
 *   renderMessage={(message) => (
 *     <CustomMessage message={message} />
 *   )}
 *   header={<h1>Chat</h1>}
 * />
 *
 * // Fully custom
 * <AGUIChat
 *   renderMessage={(message) => <MyMessage message={message} />}
 *   renderInput={({ onSubmit, disabled }) => (
 *     <MyInput onSubmit={onSubmit} disabled={disabled} />
 *   )}
 *   streamingIndicator={<MyLoader />}
 * />
 * ```
 */
export function AGUIChat({
  threadId,
  renderMessage,
  renderInput,
  renderToolCall,
  header,
  footer,
  emptyState,
  streamingIndicator,
  className,
  style,
  inputPlaceholder,
  children,
}: AGUIChatProps) {
  const { messages, isStreaming, toolCalls } = useAGUIThread(threadId)
  const { renderToolCall: defaultRenderToolCall, hasRenderer } =
    useAGUIToolRenderer()

  // Create message renderer that includes tool calls
  const messageRenderer = (message: ClientMessage, index: number) => {
    const content = renderMessage ? (
      renderMessage(message)
    ) : (
      <DefaultMessageRenderer message={message} />
    )

    // Find tool calls for this message
    const messageToolCalls = toolCalls.filter(
      (tc) => tc.parentMessageId === message.id,
    )

    const toolCallElements = messageToolCalls.map((toolCall) => {
      if (renderToolCall) {
        return <div key={toolCall.id}>{renderToolCall(toolCall)}</div>
      }
      if (hasRenderer(toolCall.name)) {
        return <div key={toolCall.id}>{defaultRenderToolCall(toolCall)}</div>
      }
      return <DefaultToolCallRenderer key={toolCall.id} toolCall={toolCall} />
    })

    return (
      <div key={message.id}>
        {content}
        {toolCallElements.length > 0 && (
          <div style={{ marginLeft: '1rem' }}>{toolCallElements}</div>
        )}
      </div>
    )
  }

  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        ...style,
      }}
    >
      {header}

      <AGUIMessageList
        threadId={threadId}
        renderMessage={messageRenderer}
        emptyState={emptyState || <DefaultEmptyState />}
        style={{ flex: 1, padding: '1rem' }}
      />

      {isStreaming && (streamingIndicator || <DefaultStreamingIndicator />)}

      {children}

      {renderInput ? (
        renderInput({
          onSubmit: (content) => {
            // This will be handled by the parent component
          },
          disabled: isStreaming,
          isStreaming,
        })
      ) : (
        <div style={{ padding: '1rem', borderTop: '1px solid #e5e7eb' }}>
          <AGUIInput threadId={threadId} placeholder={inputPlaceholder} />
        </div>
      )}

      {footer}
    </div>
  )
}

/**
 * Default message renderer
 */
function DefaultMessageRenderer({ message }: { message: ClientMessage }) {
  const isUser = message.role === 'user'
  const isAssistant = message.role === 'assistant'
  const isSystem = message.role === 'system'
  const isTool = message.role === 'tool'

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: '0.75rem',
      }}
    >
      <div
        style={{
          maxWidth: '80%',
          padding: '0.75rem 1rem',
          borderRadius: '1rem',
          backgroundColor: isUser
            ? '#3b82f6'
            : isAssistant
              ? '#f3f4f6'
              : isSystem
                ? '#fef3c7'
                : '#e0e7ff',
          color: isUser ? 'white' : '#1f2937',
        }}
      >
        {isSystem && (
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              marginBottom: '0.25rem',
            }}
          >
            System
          </div>
        )}
        {isTool && (
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              marginBottom: '0.25rem',
            }}
          >
            Tool Result
          </div>
        )}
        <div style={{ whiteSpace: 'pre-wrap' }}>
          {message.content}
          {message.isStreaming && (
            <span
              style={{
                display: 'inline-block',
                width: '0.5em',
                height: '1em',
                backgroundColor: isUser ? 'white' : '#6b7280',
                marginLeft: '2px',
                animation: 'blink 1s infinite',
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Default tool call renderer
 */
function DefaultToolCallRenderer({ toolCall }: { toolCall: ClientToolCall }) {
  return (
    <div
      style={{
        padding: '0.5rem',
        marginBottom: '0.5rem',
        borderRadius: '0.375rem',
        backgroundColor: '#f0fdf4',
        border: '1px solid #86efac',
        fontSize: '0.875rem',
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>
        Tool: {toolCall.name}
        {toolCall.status === 'streaming' && ' (running...)'}
        {toolCall.status === 'error' && ' (error)'}
      </div>
      {toolCall.arguments && (
        <div style={{ marginBottom: '0.25rem' }}>
          <span style={{ color: '#6b7280' }}>Args: </span>
          <code style={{ fontSize: '0.75rem' }}>{toolCall.arguments}</code>
        </div>
      )}
      {toolCall.result && (
        <div>
          <span style={{ color: '#6b7280' }}>Result: </span>
          <code style={{ fontSize: '0.75rem' }}>{toolCall.result}</code>
        </div>
      )}
      {toolCall.error && (
        <div style={{ color: '#dc2626' }}>Error: {toolCall.error}</div>
      )}
    </div>
  )
}
