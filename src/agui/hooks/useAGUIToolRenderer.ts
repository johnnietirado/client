import { useCallback } from 'react'
import type { ClientToolCall, ToolRenderer } from '../types'
import { useAGUI } from './useAGUI'

/**
 * Return type for useAGUIToolRenderer hook
 */
export interface UseAGUIToolRendererResult {
  /** Get a renderer for a specific tool by name */
  getRenderer: (toolName: string) => ToolRenderer | undefined
  /** Render a tool call using its registered renderer */
  renderToolCall: (toolCall: ClientToolCall) => React.ReactNode | null
  /** Send an action from a tool UI back to the agent */
  sendToolAction: (toolCallId: string, action: unknown) => void
  /** Check if a tool has a registered renderer */
  hasRenderer: (toolName: string) => boolean
}

/**
 * Hook to access tool rendering functionality
 * Provides utilities for rendering custom tool UIs and sending tool actions
 *
 * @example
 * ```tsx
 * function ToolCallDisplay({ toolCall }: { toolCall: ClientToolCall }) {
 *   const { renderToolCall, hasRenderer } = useAGUIToolRenderer()
 *
 *   if (hasRenderer(toolCall.name)) {
 *     return <>{renderToolCall(toolCall)}</>
 *   }
 *
 *   // Fallback to default display
 *   return (
 *     <div>
 *       <strong>{toolCall.name}</strong>
 *       <pre>{toolCall.arguments}</pre>
 *       {toolCall.result && <p>Result: {toolCall.result}</p>}
 *     </div>
 *   )
 * }
 * ```
 */
export function useAGUIToolRenderer(): UseAGUIToolRendererResult {
  const { tools } = useAGUI()

  const getRenderer = useCallback(
    (toolName: string): ToolRenderer | undefined => {
      return tools.getToolRenderer(toolName)
    },
    [tools],
  )

  const renderToolCall = useCallback(
    (toolCall: ClientToolCall): React.ReactNode | null => {
      const renderer = tools.getToolRenderer(toolCall.name)
      if (renderer) {
        return renderer(toolCall)
      }
      return null
    },
    [tools],
  )

  const sendToolAction = useCallback(
    (toolCallId: string, action: unknown) => {
      tools.sendToolAction(toolCallId, action)
    },
    [tools],
  )

  const hasRenderer = useCallback(
    (toolName: string): boolean => {
      return tools.getToolRenderer(toolName) !== undefined
    },
    [tools],
  )

  return {
    getRenderer,
    renderToolCall,
    sendToolAction,
    hasRenderer,
  }
}
