import React, { useEffect, useRef, type ReactNode } from 'react'
import { useAGUIThread } from '../hooks/useAGUIThread'
import type { ClientMessage } from '../types'

/**
 * Default message renderer
 */
function DefaultMessageRenderer({
  message,
}: {
  message: ClientMessage
  index: number
}) {
  const isUser = message.role === 'user'
  const isAssistant = message.role === 'assistant'

  return (
    <div
      data-role={message.role}
      data-streaming={message.isStreaming}
      style={{
        padding: '0.5rem',
        marginBottom: '0.5rem',
        borderRadius: '0.5rem',
        backgroundColor: isUser ? '#e3f2fd' : isAssistant ? '#f5f5f5' : '#fff',
      }}
    >
      <div
        style={{
          fontSize: '0.75rem',
          fontWeight: 600,
          marginBottom: '0.25rem',
          textTransform: 'capitalize',
        }}
      >
        {message.role}
      </div>
      <div style={{ whiteSpace: 'pre-wrap' }}>
        {message.content}
        {message.isStreaming && (
          <span
            style={{
              display: 'inline-block',
              width: '0.5rem',
              height: '1rem',
              backgroundColor: '#666',
              marginLeft: '2px',
              animation: 'blink 1s infinite',
            }}
          />
        )}
      </div>
    </div>
  )
}

/**
 * Props for AGUIMessageList component
 */
export interface AGUIMessageListProps {
  /** Thread ID to display messages for. Uses active thread if not provided. */
  threadId?: string
  /** Custom message renderer */
  renderMessage?: (message: ClientMessage, index: number) => ReactNode
  /** Whether to auto-scroll to bottom on new messages */
  autoScroll?: boolean
  /** Additional CSS class name */
  className?: string
  /** Additional inline styles */
  style?: React.CSSProperties
  /** Render when there are no messages */
  emptyState?: ReactNode
}

/**
 * Headless component for rendering a list of messages
 * Provides auto-scroll and customizable message rendering
 *
 * @example
 * ```tsx
 * // With default rendering
 * <AGUIMessageList />
 *
 * // With custom message renderer
 * <AGUIMessageList
 *   renderMessage={(message, index) => (
 *     <MyCustomMessage key={message.id} message={message} />
 *   )}
 * />
 * ```
 */
export function AGUIMessageList({
  threadId,
  renderMessage,
  autoScroll = true,
  className,
  style,
  emptyState,
}: AGUIMessageListProps) {
  const { messages, isStreaming } = useAGUIThread(threadId)
  const containerRef = useRef<HTMLDivElement>(null)
  const shouldScrollRef = useRef(true)

  // Track if user has scrolled up
  const handleScroll = () => {
    if (containerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current
      // Consider "at bottom" if within 100px of the bottom
      shouldScrollRef.current = scrollHeight - scrollTop - clientHeight < 100
    }
  }

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (autoScroll && shouldScrollRef.current && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight
    }
  }, [messages, autoScroll])

  // Also scroll when streaming starts
  useEffect(() => {
    if (
      isStreaming &&
      autoScroll &&
      shouldScrollRef.current &&
      containerRef.current
    ) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight
    }
  }, [isStreaming, autoScroll])

  const messageRenderer =
    renderMessage ||
    ((msg, idx) => (
      <DefaultMessageRenderer key={msg.id} message={msg} index={idx} />
    ))

  if (messages.length === 0 && emptyState) {
    return <>{emptyState}</>
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className={className}
      style={{
        overflowY: 'auto',
        flex: 1,
        ...style,
      }}
      role="log"
      aria-live="polite"
      aria-label="Chat messages"
    >
      {messages.map((message, index) => messageRenderer(message, index))}
    </div>
  )
}
