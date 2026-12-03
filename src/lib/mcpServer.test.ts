// Servidor MCP do magalu (W19, D-75): sem token só o ping; com token, idiomas_sync.
import { describe, it, expect } from 'vitest'
// @ts-ignore módulo .mjs do servidor, sem tipos
import { handleRpc } from '../../server/mcp.mjs'
// @ts-ignore módulo .mjs do servidor, sem tipos
import { runSync, memStore } from '../../server/sync.mjs'

const call = (name: unknown, args: unknown = {}, info: any = {}) => handleRpc({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name, arguments: args } }, info)

describe('servidor MCP (W19)', () => {
  it('initialize devolve servidor e ferramentas', async () => {
    const r = await handleRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })
    expect(r.result.serverInfo.name).toBe('idiomas')
    expect(r.result.capabilities.tools).toBeTruthy()
  })
  it('notificação não tem resposta', async () => {
    expect(await handleRpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull()
  })
  it('sem token lista só a sonda, marcada como leitura', async () => {
    const r = await handleRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    expect(r.result.tools.map((t: { name: string }) => t.name)).toEqual(['idiomas_ping'])
    expect(r.result.tools[0].annotations.readOnlyHint).toBe(true)
    expect((await call('idiomas_sync')).error.code).toBe(-32602)
  })
  it('ping responde commit e hora', async () => {
    const r = await call('idiomas_ping', {}, { commit: 'abc1234', now: 0 })
    expect(r.result.structuredContent).toEqual({ ok: true, server: '0.2.0', commit: 'abc1234', sync: false, now: '1970-01-01T00:00:00.000Z' })
  })
  it('recusa ferramenta e método desconhecidos', async () => {
    expect((await call('cards_dump')).error.code).toBe(-32602)
    expect((await handleRpc({ jsonrpc: '2.0', id: 5, method: 'resources/list' })).error.code).toBe(-32601)
    expect((await handleRpc({ id: 6, method: 'x' })).error.code).toBe(-32600)
  })
  it('nome que não é texto vira erro de parâmetro, sem lançar (achado do Codex)', async () => {
    expect((await call({ toString: null })).error.code).toBe(-32602)
  })
  it('com token, idiomas_sync grava e devolve as mudanças', async () => {
    const st = memStore()
    const info = { sync: (b: unknown) => runSync(st, b) }
    const list = await handleRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, info)
    expect(list.result.tools.map((t: { name: string }) => t.name)).toEqual(['idiomas_ping', 'idiomas_sync'])
    const r = await call('idiomas_sync', { device: 'artifact', since: 0, push: [{ path: 'global', data: { current: 'de' }, t: 1 }] }, info)
    expect(r.result.isError).toBe(false)
    expect(r.result.structuredContent.changes).toEqual([{ path: 'global', data: { current: 'de' }, deleted: false, rev: 1 }])
    const bad = await call('idiomas_sync', { push: [{ path: '../x', data: {} }] }, info)
    expect(bad.result.isError).toBe(true)
  })
})
