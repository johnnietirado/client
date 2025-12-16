import { renderHook } from '@testing-library/react'
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { AGUIContextValue } from '../context'
import { AGUIContext } from '../context'
import { createInitialState } from '../types'
import { useAGUI } from './useAGUI'

describe('useAGUI', () => {
  it('should throw error when used outside provider', () => {
    // Suppress console.error for this test
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => {
      renderHook(() => useAGUI())
    }).toThrow('useAGUI must be used within an AGUIProvider')

    consoleSpy.mockRestore()
  })

  it('should return context value when used inside provider', () => {
    const mockContextValue: AGUIContextValue = {
      state: createInitialState(),
      actions: {
        startRun: vi.fn(),
        sendUserMessage: vi.fn(),
        cancelRun: vi.fn(),
        setActiveThread: vi.fn(),
        clearError: vi.fn(),
        reset: vi.fn(),
      },
      tools: {
        getToolRenderer: vi.fn(),
        sendToolAction: vi.fn(),
      },
    }

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AGUIContext.Provider value={mockContextValue}>
        {children}
      </AGUIContext.Provider>
    )

    const { result } = renderHook(() => useAGUI(), { wrapper })

    expect(result.current).toBe(mockContextValue)
    expect(result.current.state).toBeDefined()
    expect(result.current.actions).toBeDefined()
    expect(result.current.tools).toBeDefined()
  })

  it('should provide access to all actions', () => {
    const mockActions = {
      startRun: vi.fn(),
      sendUserMessage: vi.fn(),
      cancelRun: vi.fn(),
      setActiveThread: vi.fn(),
      clearError: vi.fn(),
      reset: vi.fn(),
    }

    const mockContextValue: AGUIContextValue = {
      state: createInitialState(),
      actions: mockActions,
      tools: {
        getToolRenderer: vi.fn(),
        sendToolAction: vi.fn(),
      },
    }

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AGUIContext.Provider value={mockContextValue}>
        {children}
      </AGUIContext.Provider>
    )

    const { result } = renderHook(() => useAGUI(), { wrapper })

    expect(result.current.actions.startRun).toBe(mockActions.startRun)
    expect(result.current.actions.sendUserMessage).toBe(
      mockActions.sendUserMessage,
    )
    expect(result.current.actions.cancelRun).toBe(mockActions.cancelRun)
    expect(result.current.actions.setActiveThread).toBe(
      mockActions.setActiveThread,
    )
    expect(result.current.actions.clearError).toBe(mockActions.clearError)
    expect(result.current.actions.reset).toBe(mockActions.reset)
  })

  it('should provide access to tool utilities', () => {
    const mockGetToolRenderer = vi
      .fn()
      .mockReturnValue(() => <div>Tool UI</div>)
    const mockSendToolAction = vi.fn()

    const mockContextValue: AGUIContextValue = {
      state: createInitialState(),
      actions: {
        startRun: vi.fn(),
        sendUserMessage: vi.fn(),
        cancelRun: vi.fn(),
        setActiveThread: vi.fn(),
        clearError: vi.fn(),
        reset: vi.fn(),
      },
      tools: {
        getToolRenderer: mockGetToolRenderer,
        sendToolAction: mockSendToolAction,
      },
    }

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AGUIContext.Provider value={mockContextValue}>
        {children}
      </AGUIContext.Provider>
    )

    const { result } = renderHook(() => useAGUI(), { wrapper })

    expect(result.current.tools.getToolRenderer).toBe(mockGetToolRenderer)
    expect(result.current.tools.sendToolAction).toBe(mockSendToolAction)
  })
})
