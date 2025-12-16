import { EventType } from '@ag-ui/core'
import { describe, expect, it } from 'vitest'
import {
  aguiReducer,
  applyActions,
  eventToActions,
  processEvent,
} from './reducer'
import type { AGUIAction, AGUIClientState } from './types'
import { createInitialState } from './types'

describe('aguiReducer', () => {
  describe('SET_STATUS', () => {
    it('should update status', () => {
      const state = createInitialState()
      const action: AGUIAction = { type: 'SET_STATUS', payload: 'streaming' }
      const result = aguiReducer(state, action)
      expect(result.status).toBe('streaming')
    })
  })

  describe('SET_ERROR', () => {
    it('should set error message', () => {
      const state = createInitialState()
      const action: AGUIAction = { type: 'SET_ERROR', payload: 'Test error' }
      const result = aguiReducer(state, action)
      expect(result.error).toBe('Test error')
    })

    it('should clear error when undefined', () => {
      const state = createInitialState({ error: 'Existing error' })
      const action: AGUIAction = { type: 'SET_ERROR', payload: undefined }
      const result = aguiReducer(state, action)
      expect(result.error).toBeUndefined()
    })
  })

  describe('CREATE_THREAD', () => {
    it('should create a new thread', () => {
      const state = createInitialState()
      const thread = {
        id: 'thread-1',
        messages: [],
        runs: [],
        createdAt: Date.now(),
      }
      const action: AGUIAction = { type: 'CREATE_THREAD', payload: thread }
      const result = aguiReducer(state, action)
      expect(result.threads['thread-1']).toEqual(thread)
    })
  })

  describe('CREATE_RUN', () => {
    it('should create a new run and add to thread', () => {
      const state = createInitialState({
        threads: {
          'thread-1': {
            id: 'thread-1',
            messages: [],
            runs: [],
            createdAt: Date.now(),
          },
        },
      })
      const run = {
        id: 'run-1',
        threadId: 'thread-1',
        status: 'running' as const,
        startedAt: Date.now(),
      }
      const action: AGUIAction = { type: 'CREATE_RUN', payload: run }
      const result = aguiReducer(state, action)
      expect(result.runs['run-1']).toEqual(run)
      expect(result.threads['thread-1'].runs).toContain('run-1')
    })
  })

  describe('CREATE_MESSAGE', () => {
    it('should create a new message', () => {
      const state = createInitialState()
      const message = {
        id: 'msg-1',
        role: 'user' as const,
        content: 'Hello',
        isStreaming: false,
      }
      const action: AGUIAction = { type: 'CREATE_MESSAGE', payload: message }
      const result = aguiReducer(state, action)
      expect(result.messages['msg-1']).toEqual(message)
    })
  })

  describe('APPEND_MESSAGE_CONTENT', () => {
    it('should append content to existing message', () => {
      const state = createInitialState({
        messages: {
          'msg-1': {
            id: 'msg-1',
            role: 'assistant',
            content: 'Hello',
            isStreaming: true,
          },
        },
      })
      const action: AGUIAction = {
        type: 'APPEND_MESSAGE_CONTENT',
        payload: { id: 'msg-1', delta: ' World' },
      }
      const result = aguiReducer(state, action)
      expect(result.messages['msg-1'].content).toBe('Hello World')
    })

    it('should return unchanged state for non-existent message', () => {
      const state = createInitialState()
      const action: AGUIAction = {
        type: 'APPEND_MESSAGE_CONTENT',
        payload: { id: 'non-existent', delta: 'test' },
      }
      const result = aguiReducer(state, action)
      expect(result).toEqual(state)
    })
  })

  describe('CREATE_TOOL_CALL', () => {
    it('should create a new tool call', () => {
      const state = createInitialState()
      const toolCall = {
        id: 'tc-1',
        name: 'get_weather',
        arguments: '',
        status: 'pending' as const,
      }
      const action: AGUIAction = { type: 'CREATE_TOOL_CALL', payload: toolCall }
      const result = aguiReducer(state, action)
      expect(result.toolCalls['tc-1']).toEqual(toolCall)
    })
  })

  describe('APPEND_TOOL_CALL_ARGS', () => {
    it('should append args to tool call', () => {
      const state = createInitialState({
        toolCalls: {
          'tc-1': {
            id: 'tc-1',
            name: 'get_weather',
            arguments: '{"loc',
            status: 'streaming',
          },
        },
      })
      const action: AGUIAction = {
        type: 'APPEND_TOOL_CALL_ARGS',
        payload: { id: 'tc-1', delta: 'ation":"NYC"}' },
      }
      const result = aguiReducer(state, action)
      expect(result.toolCalls['tc-1'].arguments).toBe('{"location":"NYC"}')
    })
  })

  describe('SET_SHARED_STATE', () => {
    it('should replace shared state', () => {
      const state = createInitialState({ sharedState: { old: 'value' } })
      const action: AGUIAction = {
        type: 'SET_SHARED_STATE',
        payload: { new: 'state' },
      }
      const result = aguiReducer(state, action)
      expect(result.sharedState).toEqual({ new: 'state' })
    })
  })

  describe('PATCH_SHARED_STATE', () => {
    it('should apply JSON patch operations', () => {
      const state = createInitialState({
        sharedState: { count: 1, name: 'test' },
      })
      const action: AGUIAction = {
        type: 'PATCH_SHARED_STATE',
        payload: [
          { op: 'replace', path: '/count', value: 2 },
          { op: 'add', path: '/newField', value: 'hello' },
        ],
      }
      const result = aguiReducer(state, action)
      expect(result.sharedState).toEqual({
        count: 2,
        name: 'test',
        newField: 'hello',
      })
    })
  })

  describe('ADD_MESSAGE_TO_THREAD', () => {
    it('should add message ID to thread', () => {
      const state = createInitialState({
        threads: {
          'thread-1': {
            id: 'thread-1',
            messages: ['msg-1'],
            runs: [],
            createdAt: Date.now(),
          },
        },
      })
      const action: AGUIAction = {
        type: 'ADD_MESSAGE_TO_THREAD',
        payload: { threadId: 'thread-1', messageId: 'msg-2' },
      }
      const result = aguiReducer(state, action)
      expect(result.threads['thread-1'].messages).toEqual(['msg-1', 'msg-2'])
    })

    it('should not add duplicate message ID', () => {
      const state = createInitialState({
        threads: {
          'thread-1': {
            id: 'thread-1',
            messages: ['msg-1'],
            runs: [],
            createdAt: Date.now(),
          },
        },
      })
      const action: AGUIAction = {
        type: 'ADD_MESSAGE_TO_THREAD',
        payload: { threadId: 'thread-1', messageId: 'msg-1' },
      }
      const result = aguiReducer(state, action)
      expect(result.threads['thread-1'].messages).toEqual(['msg-1'])
    })
  })

  describe('RESET', () => {
    it('should reset to initial state', () => {
      const state: AGUIClientState = {
        threads: { t1: { id: 't1', messages: [], runs: [], createdAt: 0 } },
        runs: { r1: { id: 'r1', threadId: 't1', status: 'completed' } },
        messages: { m1: { id: 'm1', role: 'user', content: 'hi' } },
        toolCalls: {},
        sharedState: { key: 'value' },
        activeThreadId: 't1',
        activeRunId: 'r1',
        status: 'streaming',
        error: 'some error',
      }
      const action: AGUIAction = { type: 'RESET' }
      const result = aguiReducer(state, action)
      expect(result).toEqual(createInitialState())
    })
  })
})

describe('eventToActions', () => {
  describe('RUN_STARTED', () => {
    it('should create thread, run, and set active state', () => {
      const state = createInitialState()
      const event = {
        type: EventType.RUN_STARTED,
        threadId: 'thread-1',
        runId: 'run-1',
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'CREATE_THREAD',
        payload: expect.objectContaining({ id: 'thread-1' }),
      })
      expect(actions).toContainEqual({
        type: 'CREATE_RUN',
        payload: expect.objectContaining({
          id: 'run-1',
          threadId: 'thread-1',
          status: 'running',
        }),
      })
      expect(actions).toContainEqual({
        type: 'SET_ACTIVE_THREAD',
        payload: 'thread-1',
      })
      expect(actions).toContainEqual({
        type: 'SET_STATUS',
        payload: 'streaming',
      })
    })
  })

  describe('RUN_FINISHED', () => {
    it('should update run and reset status', () => {
      const state = createInitialState({
        runs: {
          'run-1': {
            id: 'run-1',
            threadId: 'thread-1',
            status: 'running',
          },
        },
      })
      const event = {
        type: EventType.RUN_FINISHED,
        threadId: 'thread-1',
        runId: 'run-1',
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'UPDATE_RUN',
        payload: expect.objectContaining({
          id: 'run-1',
          status: 'completed',
        }),
      })
      expect(actions).toContainEqual({
        type: 'SET_STATUS',
        payload: 'idle',
      })
    })
  })

  describe('TEXT_MESSAGE events', () => {
    it('should handle TEXT_MESSAGE_START', () => {
      const state = createInitialState({ activeThreadId: 'thread-1' })
      const event = {
        type: EventType.TEXT_MESSAGE_START,
        messageId: 'msg-1',
        role: 'assistant',
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'CREATE_MESSAGE',
        payload: expect.objectContaining({
          id: 'msg-1',
          role: 'assistant',
          isStreaming: true,
        }),
      })
    })

    it('should handle TEXT_MESSAGE_CONTENT', () => {
      const state = createInitialState()
      const event = {
        type: EventType.TEXT_MESSAGE_CONTENT,
        messageId: 'msg-1',
        delta: 'Hello',
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'APPEND_MESSAGE_CONTENT',
        payload: { id: 'msg-1', delta: 'Hello' },
      })
    })

    it('should handle TEXT_MESSAGE_END', () => {
      const state = createInitialState()
      const event = {
        type: EventType.TEXT_MESSAGE_END,
        messageId: 'msg-1',
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'UPDATE_MESSAGE',
        payload: { id: 'msg-1', isStreaming: false },
      })
    })
  })

  describe('TOOL_CALL events', () => {
    it('should handle TOOL_CALL_START', () => {
      const state = createInitialState()
      const event = {
        type: EventType.TOOL_CALL_START,
        toolCallId: 'tc-1',
        toolCallName: 'get_weather',
        parentMessageId: 'msg-1',
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'CREATE_TOOL_CALL',
        payload: expect.objectContaining({
          id: 'tc-1',
          name: 'get_weather',
          status: 'pending',
        }),
      })
    })

    it('should handle TOOL_CALL_ARGS', () => {
      const state = createInitialState({
        toolCalls: {
          'tc-1': {
            id: 'tc-1',
            name: 'get_weather',
            arguments: '',
            status: 'pending',
          },
        },
      })
      const event = {
        type: EventType.TOOL_CALL_ARGS,
        toolCallId: 'tc-1',
        delta: '{"location"',
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'UPDATE_TOOL_CALL',
        payload: { id: 'tc-1', status: 'streaming' },
      })
      expect(actions).toContainEqual({
        type: 'APPEND_TOOL_CALL_ARGS',
        payload: { id: 'tc-1', delta: '{"location"' },
      })
    })

    it('should handle TOOL_CALL_END', () => {
      const state = createInitialState()
      const event = {
        type: EventType.TOOL_CALL_END,
        toolCallId: 'tc-1',
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'UPDATE_TOOL_CALL',
        payload: { id: 'tc-1', status: 'completed' },
      })
    })
  })

  describe('STATE events', () => {
    it('should handle STATE_SNAPSHOT', () => {
      const state = createInitialState()
      const event = {
        type: EventType.STATE_SNAPSHOT,
        snapshot: { theme: 'dark', count: 42 },
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'SET_SHARED_STATE',
        payload: { theme: 'dark', count: 42 },
      })
    })

    it('should handle STATE_DELTA', () => {
      const state = createInitialState()
      const event = {
        type: EventType.STATE_DELTA,
        delta: [{ op: 'add', path: '/newKey', value: 'newValue' }],
      }
      const actions = eventToActions(event, state)

      expect(actions).toContainEqual({
        type: 'PATCH_SHARED_STATE',
        payload: [{ op: 'add', path: '/newKey', value: 'newValue' }],
      })
    })
  })
})

describe('processEvent', () => {
  it('should process a complete message streaming flow', () => {
    let state = createInitialState()

    // Run started
    state = processEvent(state, {
      type: EventType.RUN_STARTED,
      threadId: 'thread-1',
      runId: 'run-1',
    })
    expect(state.status).toBe('streaming')
    expect(state.activeThreadId).toBe('thread-1')
    expect(state.activeRunId).toBe('run-1')

    // Message start
    state = processEvent(state, {
      type: EventType.TEXT_MESSAGE_START,
      messageId: 'msg-1',
      role: 'assistant',
    })
    expect(state.messages['msg-1']).toBeDefined()
    expect(state.messages['msg-1'].isStreaming).toBe(true)

    // Message content
    state = processEvent(state, {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId: 'msg-1',
      delta: 'Hello',
    })
    state = processEvent(state, {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId: 'msg-1',
      delta: ' World!',
    })
    expect(state.messages['msg-1'].content).toBe('Hello World!')

    // Message end
    state = processEvent(state, {
      type: EventType.TEXT_MESSAGE_END,
      messageId: 'msg-1',
    })
    expect(state.messages['msg-1'].isStreaming).toBe(false)

    // Run finished
    state = processEvent(state, {
      type: EventType.RUN_FINISHED,
      threadId: 'thread-1',
      runId: 'run-1',
    })
    expect(state.status).toBe('idle')
    expect(state.runs['run-1'].status).toBe('completed')
  })

  it('should process tool calls correctly', () => {
    let state = createInitialState({ activeThreadId: 'thread-1' })

    // Tool call start
    state = processEvent(state, {
      type: EventType.TOOL_CALL_START,
      toolCallId: 'tc-1',
      toolCallName: 'get_weather',
      parentMessageId: 'msg-1',
    })
    expect(state.toolCalls['tc-1']).toBeDefined()
    expect(state.toolCalls['tc-1'].status).toBe('pending')

    // Tool call args
    state = processEvent(state, {
      type: EventType.TOOL_CALL_ARGS,
      toolCallId: 'tc-1',
      delta: '{"location": "NYC"}',
    })
    expect(state.toolCalls['tc-1'].arguments).toBe('{"location": "NYC"}')
    expect(state.toolCalls['tc-1'].status).toBe('streaming')

    // Tool call end
    state = processEvent(state, {
      type: EventType.TOOL_CALL_END,
      toolCallId: 'tc-1',
    })
    expect(state.toolCalls['tc-1'].status).toBe('completed')

    // Tool call result
    state = processEvent(state, {
      type: EventType.TOOL_CALL_RESULT,
      toolCallId: 'tc-1',
      result: '{"temperature": 72}',
    })
    expect(state.toolCalls['tc-1'].result).toBe('{"temperature": 72}')
  })
})

describe('applyActions', () => {
  it('should apply multiple actions in sequence', () => {
    const state = createInitialState()
    const actions: AGUIAction[] = [
      { type: 'SET_STATUS', payload: 'connecting' },
      { type: 'SET_ACTIVE_THREAD', payload: 'thread-1' },
      {
        type: 'CREATE_THREAD',
        payload: {
          id: 'thread-1',
          messages: [],
          runs: [],
          createdAt: Date.now(),
        },
      },
    ]

    const result = applyActions(state, actions)

    expect(result.status).toBe('connecting')
    expect(result.activeThreadId).toBe('thread-1')
    expect(result.threads['thread-1']).toBeDefined()
  })
})
