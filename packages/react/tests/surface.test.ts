import { describe, expect, test } from 'bun:test'
import openapi from '../../v0-sdk/openapi.json'

import { V0_REACT_OPERATION_HOOKS } from '../src/generated/swr'

const methods = new Set(['get', 'post', 'put', 'patch', 'delete'])

// Billing records have no hooks: hook caches aren't scoped to the signed-in account.
const hasNoHook = (operationId: string) => operationId.startsWith('poolCreditLimits.')

describe('generated hook surface', () => {
  test('maps every OpenAPI operation exactly once', () => {
    const operationIds = Object.values(openapi.paths).flatMap((pathItem) =>
      Object.entries(pathItem)
        .filter(([method]) => methods.has(method))
        .map(([, operation]) => (operation as { operationId: string }).operationId)
        .filter((operationId) => !hasNoHook(operationId)),
    )

    expect(Object.keys(V0_REACT_OPERATION_HOOKS).sort()).toEqual(operationIds.sort())
    expect(new Set(Object.values(V0_REACT_OPERATION_HOOKS)).size).toBe(operationIds.length)
  })

  test('has no hooks for billing records', () => {
    expect(Object.keys(V0_REACT_OPERATION_HOOKS).filter(hasNoHook)).toEqual([])
  })

  test('uses semantic names for design system hooks', () => {
    expect(V0_REACT_OPERATION_HOOKS['designSystems.list']).toBe('useDesignSystems')
    expect(V0_REACT_OPERATION_HOOKS['designSystems.import']).toBe('useImportDesignSystem')
    expect(V0_REACT_OPERATION_HOOKS['designSystems.delete']).toBe('useDeleteDesignSystem')
  })

  test('uses the confirmed semantic names and streaming defaults', () => {
    expect(V0_REACT_OPERATION_HOOKS['chats.getPreview']).toBe('usePreview')
    expect(V0_REACT_OPERATION_HOOKS['chats.getFiles']).toBe('useFiles')
    expect(V0_REACT_OPERATION_HOOKS['chats.getConnectStatus']).toBe('useConnectStatus')
    expect(V0_REACT_OPERATION_HOOKS['chats.restoreMessage']).toBe('useRestoreMessage')
    expect(V0_REACT_OPERATION_HOOKS['chats.createVercelProject']).toBe('useCreateProject')
    expect(V0_REACT_OPERATION_HOOKS['chats.createFromVercelProject']).toBe(
      'useCreateChatFromVercelProject',
    )
    expect(V0_REACT_OPERATION_HOOKS['chats.createFromVercelProjectWithMessageAsync']).toBe(
      'useCreateChatFromVercelProjectWithMessageAsync',
    )
    expect(V0_REACT_OPERATION_HOOKS['chats.createStream']).toBe('useCreateChat')
    expect(V0_REACT_OPERATION_HOOKS['chats.create']).toBe('useCreateChatBlocking')
    expect(V0_REACT_OPERATION_HOOKS['messages.sendStream']).toBe('useSendMessage')
    expect(V0_REACT_OPERATION_HOOKS['messages.resolveStream']).toBe('useResolveTask')
    expect(V0_REACT_OPERATION_HOOKS['settings.getPreviewHosts']).toBe('usePreviewHosts')
    expect(V0_REACT_OPERATION_HOOKS['settings.setPreviewHosts']).toBe('useSetPreviewHosts')
    expect(V0_REACT_OPERATION_HOOKS['settings.appendPreviewHosts']).toBe('useAppendPreviewHosts')
    expect(V0_REACT_OPERATION_HOOKS['settings.deletePreviewHosts']).toBe('useDeletePreviewHosts')
    expect(V0_REACT_OPERATION_HOOKS['usage.getActivity']).toBe('useUsageActivity')
    expect(V0_REACT_OPERATION_HOOKS['usage.getSummary']).toBe('useUsageSummary')
    expect(V0_REACT_OPERATION_HOOKS['usage.listEvents']).toBe('useUsageEvents')
  })
})
