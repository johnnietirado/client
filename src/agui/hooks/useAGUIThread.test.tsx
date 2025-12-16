import { renderHook } from '@testing-library/react'
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { AGUIContextValue } from '../context'
import { AGUIContext } from '../context'
import type { AGUIClientState } from '../types'
import { createInitialState } from '../types'
import { useAGUIThread } from './useAGUIThread'

// Helper to create a wrapper with context
function createWrapper(state: AGUIClientState) {
  const contextValue: AGUIContextValue = {
    state,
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

  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <AGUIContext.Provider value={contextValue}>
        {children}
      </AGUIContext.Provider>
    )
  }
}

describe('useAGUIThread', () => {
  it('should return undefined thread when no threads exist', () => {
    const state = createInitialState()
    const { result } = renderHook(() => useAGUIThread('thread-1'), {
      wrapper: createWrapper(state),
    })

    expect(result.current.thread).toBeUndefined()
    expect(result.current.messages).toEqual([])
    expect(result.current.runs).toEqual([])
    expect(result.current.isStreaming).toBe(false)
  })

  it('should return thread data when thread exists', () => {
    const state = createInitialState({
      threads: {
        'thread-1': {
          id: 'thread-1',
          messages: ['msg-1', 'msg-2'],
          runs: ['run-1'],
          createdAt: Date.now(),
        },
      },
      messages: {
        'msg-1': { id: 'msg-1', role: 'user', content: 'Hello' },
        'msg-2': { id: 'msg-2', role: 'assistant', content: 'Hi there!' },
      },
      runs: {
        'run-1': { id: 'run-1', threadId: 'thread-1', status: 'completed' },
      },
    })

    const { result } = renderHook(() => useAGUIThread('thread-1'), {
      wrapper: createWrapper(state),
    })

    expect(result.current.thread).toBeDefined()
    expect(result.current.thread?.id).toBe('thread-1')
    expect(result.current.messages).toHaveLength(2)
    expect(result.current.messages[0].content).toBe('Hello')
    expect(result.current.messages[1].content).toBe('Hi there!')
    expect(result.current.runs).toHaveLength(1)
  })

  it('should use active thread when no threadId provided', () => {
    const state = createInitialState({
      activeThreadId: 'thread-1',
      threads: {
        'thread-1': {
          id: 'thread-1',
          messages: ['msg-1'],
          runs: [],
          createdAt: Date.now(),
        },
      },
      messages: {
        'msg-1': { id: 'msg-1', role: 'user', content: 'Test' },
      },
    })

    const { result } = renderHook(() => useAGUIThread(), {
      wrapper: createWrapper(state),
    })

    expect(result.current.thread?.id).toBe('thread-1')
    expect(result.current.messages).toHaveLength(1)
  })

  it('should correctly identify streaming state', () => {
    const state = createInitialState({
      activeThreadId: 'thread-1',
      activeRunId: 'run-1',
      status: 'streaming',
      threads: {
        'thread-1': {
          id: 'thread-1',
          messages: [],
          runs: ['run-1'],
          createdAt: Date.now(),
        },
      },
      runs: {
        'run-1': { id: 'run-1', threadId: 'thread-1', status: 'running' },
      },
    })

    const { result } = renderHook(() => useAGUIThread('thread-1'), {
      wrapper: createWrapper(state),
    })

    expect(result.current.isStreaming).toBe(true)
    expect(result.current.activeRun).toBeDefined()
    expect(result.current.activeRun?.id).toBe('run-1')
  })

  it('should not be streaming if active run is for different thread', () => {
    const state = createInitialState({
      activeThreadId: 'thread-2',
      activeRunId: 'run-1',
      status: 'streaming',
      threads: {
        'thread-1': {
          id: 'thread-1',
          messages: [],
          runs: [],
          createdAt: Date.now(),
        },
        'thread-2': {
          id: 'thread-2',
          messages: [],
          runs: ['run-1'],
          createdAt: Date.now(),
        },
      },
      runs: {
        'run-1': { id: 'run-1', threadId: 'thread-2', status: 'running' },
      },
    })

    const { result } = renderHook(() => useAGUIThread('thread-1'), {
      wrapper: createWrapper(state),
    })

    expect(result.current.isStreaming).toBe(false)
    expect(result.current.activeRun).toBeUndefined()
  })

  it('should collect tool calls from state', () => {
    const state = createInitialState({
      activeThreadId: 'thread-1',
      threads: {
        'thread-1': {
          id: 'thread-1',
          messages: ['msg-1'],
          runs: [],
          createdAt: Date.now(),
        },
      },
      messages: {
        'msg-1': { id: 'msg-1', role: 'assistant', content: 'Let me check...' },
      },
      toolCalls: {
        'tc-1': {
          id: 'tc-1',
          name: 'get_weather',
          arguments: '{"location": "NYC"}',
          status: 'completed',
          result: '{"temp": 72}',
          parentMessageId: 'msg-1',
        },
      },
    })

    const { result } = renderHook(() => useAGUIThread('thread-1'), {
      wrapper: createWrapper(state),
    })

    expect(result.current.toolCalls).toHaveLength(1)
    expect(result.current.toolCalls[0].name).toBe('get_weather')
  })

  it('should filter out messages not in the thread', () => {
    const state = createInitialState({
      threads: {
        'thread-1': {
          id: 'thread-1',
          messages: ['msg-1'],
          runs: [],
          createdAt: Date.now(),
        },
      },
      messages: {
        'msg-1': { id: 'msg-1', role: 'user', content: 'In thread 1' },
        'msg-2': { id: 'msg-2', role: 'user', content: 'In thread 2' },
      },
    })

    const { result } = renderHook(() => useAGUIThread('thread-1'), {
      wrapper: createWrapper(state),
    })

    expect(result.current.messages).toHaveLength(1)
    expect(result.current.messages[0].id).toBe('msg-1')
  })
})
