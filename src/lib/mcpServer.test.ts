// Sonda MCP do servidor do magalu (W19, D-75): só idiomas_ping, sem dado do aluno.
import { describe, it, expect } from 'vitest'
// @ts-ignore módulo .mjs do servidor, sem tipos
import { handleRpc } from '../../server/mcp.mjs'

describe('sonda MCP (W19)', () => {
  it('initialize devolve servidor e ferramentas', () => {
    const r = handleRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })
    expect(r.result.serverInfo.name).toBe('idiomas')
    expect(r.result.capabilities.tools).toBeTruthy()
  })
  it('notificação não tem resposta', () => {
    expect(handleRpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull()
  })
  it('lista só a sonda, marcada como leitura', () => {
    const r = handleRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    expect(r.result.tools.map((t: { name: string }) => t.name)).toEqual(['idiomas_ping'])
    expect(r.result.tools[0].annotations.readOnlyHint).toBe(true)
  })
  it('ping responde commit e hora', () => {
    const r = handleRpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'idiomas_ping', arguments: {} } }, { commit: 'abc1234', now: 0 })
    expect(r.result.structuredContent).toEqual({ ok: true, server: '0.1.0', commit: 'abc1234', now: '1970-01-01T00:00:00.000Z' })
  })
  it('recusa ferramenta e método desconhecidos', () => {
    expect(handleRpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'cards_dump' } }).error.code).toBe(-32602)
    expect(handleRpc({ jsonrpc: '2.0', id: 5, method: 'resources/list' }).error.code).toBe(-32601)
    expect(handleRpc({ id: 6, method: 'x' }).error.code).toBe(-32600)
  })
  it('nome que não é texto vira erro de parâmetro, sem lançar (achado do Codex)', () => {
    const r = handleRpc({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: { toString: null } } })
    expect(r.error.code).toBe(-32602)
  })
})
