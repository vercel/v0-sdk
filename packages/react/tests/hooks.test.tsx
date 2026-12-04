import { afterEach, describe, expect, test } from 'bun:test'
import { act, type ReactTestRenderer } from 'react-test-renderer'

import { V0ResponseError } from '../src'
import {
  createV0Key,
  useChat,
  useChats,
  useCreateChatFromVercelProjectWithMessageAsync,
  useDeleteDesignSystem,
  useDesignSystems,
  useDownloadChatFiles,
  useMessagesInfinite,
  useSendMessage,
  useSendMessageBlocking,
  useStopMessage,
  useUsageEventsInfinite,
} from '../src/swr'
import { flush, message, renderV0Hook } from './helpers'

describe('v0 React hooks', () => {
  let renderer: ReactTestRenderer | undefined

  afterEach(async () => {
    await act(async () => renderer?.unmount())
    renderer = undefined
  })

  test('disables queries with null URLs and includes the full URL in keys', async () => {
    let calls = 0

    function Fixture() {
      useChat(null, {
        request: {
          fetch: async () => {
            calls += 1
            return Response.json({})
          },
        },
      })
      return null
    }

    renderer = await renderV0Hook(<Fixture />)
    await flush()

    expect(calls).toBe(0)
    expect(createV0Key('chats.get', '/proxy-a/chat_1', undefined)).not.toEqual(
      createV0Key('chats.get', '/proxy-b/chat_1', undefined),
    )
  })

  test('calls the full URL, serializes deep query objects, and sends no authorization', async () => {
    let request: Request | undefined
    let state: ReturnType<typeof useChats> | undefined

    function Fixture() {
      const result = useChats(
        'http://localhost/api/v0/chats',
        { limit: 10, metadata: { environment: 'production' } },
        {
          request: {
            fetch: async (input) => {
              request = input instanceof Request ? input : new Request(input)
              return Response.json({ chats: [], cursor: null })
            },
          },
        },
      )
      void result.data
      state = result
      return null
    }

    renderer = await renderV0Hook(<Fixture />)
    await flush()

    expect(state?.data).toEqual({ chats: [], cursor: null })
    expect(request?.url).toStartWith('http://localhost/api/v0/chats?')
    const url = new URL(request!.url)
    expect(url.searchParams.get('limit')).toBe('10')
    expect(url.searchParams.get('metadata[environment]')).toBe('production')
    expect(request?.headers.has('authorization')).toBe(false)
  })

  test('preserves existing URL query values and applies generated date transformers', async () => {
    let requestedUrl = ''
    let state: ReturnType<typeof useChat> | undefined

    function Fixture() {
      const result = useChat('http://localhost/custom/chat_1?workspace=acme', {
        request: {
          fetch: async (input) => {
            const request = input instanceof Request ? input : new Request(input)
            requestedUrl = request.url
            return Response.json({
              id: 'chat_1',
              title: 'Demo',
              privacy: 'private',
              createdAt: '2026-01-02T03:04:05.000Z',
              authorId: 'user_1',
              metadata: {},
              writePermission: true,
            })
          },
        },
      })
      void result.data
      state = result
      return null
    }

    renderer = await renderV0Hook(<Fixture />)
    await flush()

    expect(new URL(requestedUrl).searchParams.get('workspace')).toBe('acme')
    expect(state?.data?.createdAt).toBeInstanceOf(Date)
  })

  test('uses the URL at hook creation and the body at trigger time', async () => {
    let request: Request | undefined
    let state: ReturnType<typeof useSendMessageBlocking> | undefined

    function Fixture() {
      state = useSendMessageBlocking('http://localhost/proxy/chats/chat_1/messages', {
        request: {
          fetch: async (input) => {
            request = input instanceof Request ? input : new Request(input)
            return Response.json(message('assistant_1'))
          },
        },
      })
      return null
    }

    renderer = await renderV0Hook(<Fixture />)

    await act(async () => {
      await state!.trigger({ message: 'Hello' })
    })

    expect(request?.method).toBe('POST')
    expect(request?.url).toBe('http://localhost/proxy/chats/chat_1/messages')
    expect(await request?.clone().json()).toEqual({ message: 'Hello' })
    expect(state?.data?.id).toBe('assistant_1')
  })

  test('creates a chat from a Vercel project with an async first message', async () => {
    let request: Request | undefined
    let state: ReturnType<typeof useCreateChatFromVercelProjectWithMessageAsync> | undefined
    const response = { chatId: 'chat_1', messageId: 'assistant_1' }

    function Fixture() {
      state = useCreateChatFromVercelProjectWithMessageAsync(
        'http://localhost/api/v0/chats/from-vercel-project/async',
        {
          request: {
            fetch: async (input) => {
              request = input instanceof Request ? input : new Request(input)
              return Response.json(response, { status: 202 })
            },
          },
        },
      )
      return null
    }

    renderer = await renderV0Hook(<Fixture />)
    expect(request).toBeUndefined()

    const body = { vercelProjectId: `prj_${'a'.repeat(28)}`, message: 'Build a dashboard' }
    await act(async () => {
      expect(await state!.trigger(body)).toEqual(response)
    })

    expect(request?.method).toBe('POST')
    expect(request?.url).toBe('http://localhost/api/v0/chats/from-vercel-project/async')
    expect(await request?.clone().json()).toEqual(body)
    expect(state?.data).toEqual(response)
  })

  test('returns an unconsumed raw response for streaming mutations', async () => {
    const response = new Response('data: {"type":"done"}\n\n', {
      headers: { 'Content-Type': 'text/event-stream' },
    })
    let state: ReturnType<typeof useSendMessage> | undefined

    function Fixture() {
      state = useSendMessage('http://localhost/proxy/chats/chat_1/messages/stream', {
        request: { fetch: async () => response },
      })
      return null
    }

    renderer = await renderV0Hook(<Fixture />)

    let result!: Response
    await act(async () => {
      result = await state!.trigger({ message: 'Stream this' })
    })

    expect(result).toBe(response)
    expect(result.bodyUsed).toBe(false)
    expect(await result.text()).toContain('data:')
  })

  test('stops server-side generation through its full URL', async () => {
    let request: Request | undefined
    let state: ReturnType<typeof useStopMessage> | undefined

    function Fixture() {
      state = useStopMessage('http://localhost/api/v0/chats/chat_1/messages/assistant_1/stop', {
        request: {
          fetch: async (input) => {
            request = input instanceof Request ? input : new Request(input)
            return Response.json({ success: true })
          },
        },
      })
      return null
    }

    renderer = await renderV0Hook(<Fixture />)
    await act(async () => {
      await state!.trigger()
    })

    expect(request?.method).toBe('POST')
    expect(request?.url).toBe('http://localhost/api/v0/chats/chat_1/messages/assistant_1/stop')
    expect(await request?.clone().text()).toBe('')
  })

  test('deletes a design system with scope in the URL and refreshes the list', async () => {
    const designSystem = {
      type: 'memory',
      scope: 'team',
      skillName: 'acme',
      description: 'Acme UI',
    } as const
    const listUrl = 'http://localhost/api/v0/design-systems'
    const deleteUrl = `${listUrl}/acme?scope=team`
    let request: Request | undefined
    let list: ReturnType<typeof useDesignSystems> | undefined
    let remove: ReturnType<typeof useDeleteDesignSystem> | undefined

    function Fixture() {
      const result = useDesignSystems(listUrl, {
        request: { fetch: async () => Response.json(request ? [] : [designSystem]) },
      })
      void result.data
      list = result
      remove = useDeleteDesignSystem(deleteUrl, {
        request: {
          fetch: async (input) => {
            request = input instanceof Request ? input : new Request(input)
            return Response.json({ success: true })
          },
        },
      })
      return null
    }

    renderer = await renderV0Hook(<Fixture />)
    await flush()
    expect(list?.data).toEqual([designSystem])

    await act(async () => {
      expect(await remove!.trigger()).toEqual({ success: true })
    })
    await flush()

    expect(request?.method).toBe('DELETE')
    expect(request?.url).toBe(deleteUrl)
    expect(await request?.text()).toBe('')
    expect(list?.data).toEqual([])
  })

  test('downloads ZIP responses imperatively as Blob values', async () => {
    let calls = 0
    let state: ReturnType<typeof useDownloadChatFiles> | undefined

    function Fixture() {
      state = useDownloadChatFiles('http://localhost/proxy/chats/chat_1/files.zip', {
        request: {
          fetch: async () => {
            calls += 1
            return new Response('zip bytes', {
              headers: { 'Content-Type': 'application/zip' },
            })
          },
        },
      })
      return null
    }

    renderer = await renderV0Hook(<Fixture />)

    expect(calls).toBe(0)
    let blob!: Blob
    await act(async () => {
      blob = await state!.trigger()
    })
    expect(calls).toBe(1)
    expect(await blob.text()).toBe('zip bytes')
  })

  test('throws typed proxy response errors', async () => {
    let state: ReturnType<typeof useSendMessageBlocking> | undefined

    function Fixture() {
      state = useSendMessageBlocking('http://localhost/proxy/messages', {
        request: {
          fetch: async () => Response.json({ message: 'denied' }, { status: 403 }),
        },
      })
      return null
    }

    renderer = await renderV0Hook(<Fixture />)

    let error: unknown
    await act(async () => {
      try {
        await state!.trigger({ message: 'Hello' })
      } catch (nextError) {
        error = nextError
      }
    })

    expect(error).toBeInstanceOf(V0ResponseError)
    expect(error).toMatchObject({ status: 403, body: { message: 'denied' } })
  })

  test('follows nested response cursors for infinite usage queries', async () => {
    const urls: string[] = []
    let state: ReturnType<typeof useUsageEventsInfinite> | undefined

    function Fixture() {
      const result = useUsageEventsInfinite(
        'http://localhost/proxy/usage/events',
        { limit: 1 },
        {
          request: {
            fetch: async (input) => {
              const request = input instanceof Request ? input : new Request(input)
              urls.push(request.url)
              const cursor = new URL(request.url).searchParams.get('cursor')
              return Response.json({
                object: 'list',
                range: {
                  start: '2026-08-01T00:00:00.000Z',
                  end: '2026-08-08T00:00:00.000Z',
                },
                scope: { id: 'team_1', type: 'team', isTeamWide: true },
                data: [],
                pagination: { hasMore: !cursor, cursor: cursor ? null : 'next_cursor' },
              })
            },
          },
        },
      )
      void result.data
      state = result
      return null
    }

    renderer = await renderV0Hook(<Fixture />)
    await flush()

    await act(async () => {
      await state!.setSize(2)
    })

    expect(urls.some((url) => new URL(url).searchParams.get('cursor') === 'next_cursor')).toBe(true)
    expect(state?.data?.map((page) => page.pagination.cursor)).toEqual(['next_cursor', null])
  })

  test('follows response cursors for infinite message queries', async () => {
    const urls: string[] = []
    let state: ReturnType<typeof useMessagesInfinite> | undefined

    function Fixture() {
      const result = useMessagesInfinite(
        'http://localhost/proxy/chats/chat_1/messages',
        { limit: 1 },
        {
          request: {
            fetch: async (input) => {
              const request = input instanceof Request ? input : new Request(input)
              urls.push(request.url)
              const cursor = new URL(request.url).searchParams.get('cursor')
              return Response.json({
                messages: [message(cursor ? 'message_2' : 'message_1')],
                cursor: cursor ? null : 'next_cursor',
              })
            },
          },
        },
      )
      void result.data
      state = result
      return null
    }

    renderer = await renderV0Hook(<Fixture />)
    await flush()

    await act(async () => {
      await state!.setSize(2)
    })

    expect(urls.length).toBeGreaterThanOrEqual(2)
    expect(urls.some((url) => new URL(url).searchParams.get('cursor') === 'next_cursor')).toBe(true)
    expect(state?.data?.map((page) => page.messages[0]?.id)).toEqual(['message_1', 'message_2'])
  })
})
