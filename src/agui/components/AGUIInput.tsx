import React, {
  useCallback,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useAGUI } from '../hooks/useAGUI'
import { useAGUIThread } from '../hooks/useAGUIThread'

/**
 * Props passed to the render function for custom input UI
 */
export interface InputRenderProps {
  /** Current input value */
  value: string
  /** Update the input value */
  onChange: (value: string) => void
  /** Submit the current value */
  onSubmit: () => void
  /** Whether the input is disabled (e.g., during streaming) */
  disabled: boolean
  /** Whether a run is currently active */
  isStreaming: boolean
  /** Handle key down events (Enter to submit) */
  onKeyDown: (e: KeyboardEvent) => void
}

/**
 * Props for AGUIInput component
 */
export interface AGUIInputProps {
  /** Thread ID to send messages to. Uses active thread if not provided. */
  threadId?: string
  /** Placeholder text */
  placeholder?: string
  /** Whether the input is disabled */
  disabled?: boolean
  /** Custom submit handler (overrides default sendUserMessage) */
  onSubmit?: (content: string) => void
  /** Render prop for custom input UI */
  children?: (props: InputRenderProps) => ReactNode
  /** Additional CSS class name */
  className?: string
  /** Additional inline styles */
  style?: React.CSSProperties
  /** Whether to disable during streaming */
  disableWhileStreaming?: boolean
  /** Whether to clear input after submit */
  clearOnSubmit?: boolean
}

/**
 * Default input renderer
 */
function DefaultInput({
  value,
  onChange,
  onSubmit,
  disabled,
  onKeyDown,
  placeholder,
  className,
  style,
}: InputRenderProps & {
  placeholder?: string
  className?: string
  style?: React.CSSProperties
}) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={className}
      style={{
        display: 'flex',
        gap: '0.5rem',
        ...style,
      }}
    >
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={disabled}
        placeholder={placeholder}
        style={{
          flex: 1,
          padding: '0.5rem 0.75rem',
          borderRadius: '0.375rem',
          border: '1px solid #d1d5db',
          fontSize: '1rem',
          outline: 'none',
        }}
        aria-label="Message input"
      />
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        style={{
          padding: '0.5rem 1rem',
          borderRadius: '0.375rem',
          border: 'none',
          backgroundColor: disabled || !value.trim() ? '#d1d5db' : '#3b82f6',
          color: 'white',
          fontWeight: 500,
          cursor: disabled || !value.trim() ? 'not-allowed' : 'pointer',
        }}
      >
        Send
      </button>
    </form>
  )
}

/**
 * Headless component for message input
 * Handles input state, submission, and keyboard events
 *
 * @example
 * ```tsx
 * // With default UI
 * <AGUIInput placeholder="Type a message..." />
 *
 * // With custom render
 * <AGUIInput>
 *   {({ value, onChange, onSubmit, disabled }) => (
 *     <MyCustomInput
 *       value={value}
 *       onChange={onChange}
 *       onSubmit={onSubmit}
 *       disabled={disabled}
 *     />
 *   )}
 * </AGUIInput>
 * ```
 */
export function AGUIInput({
  threadId,
  placeholder = 'Type a message...',
  disabled = false,
  onSubmit: customOnSubmit,
  children,
  className,
  style,
  disableWhileStreaming = true,
  clearOnSubmit = true,
}: AGUIInputProps) {
  const [value, setValue] = useState('')
  const { actions } = useAGUI()
  const { isStreaming } = useAGUIThread(threadId)

  const isDisabled = disabled || (disableWhileStreaming && isStreaming)

  const handleSubmit = useCallback(() => {
    const trimmedValue = value.trim()
    if (!trimmedValue || isDisabled) return

    if (customOnSubmit) {
      customOnSubmit(trimmedValue)
    } else {
      actions.sendUserMessage(trimmedValue, { threadId })
    }

    if (clearOnSubmit) {
      setValue('')
    }
  }, [value, isDisabled, customOnSubmit, actions, threadId, clearOnSubmit])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSubmit()
      }
    },
    [handleSubmit],
  )

  const handleChange = useCallback((newValue: string) => {
    setValue(newValue)
  }, [])

  const renderProps: InputRenderProps = {
    value,
    onChange: handleChange,
    onSubmit: handleSubmit,
    disabled: isDisabled,
    isStreaming,
    onKeyDown: handleKeyDown,
  }

  if (children) {
    return <>{children(renderProps)}</>
  }

  return (
    <DefaultInput
      {...renderProps}
      placeholder={placeholder}
      className={className}
      style={style}
    />
  )
}
