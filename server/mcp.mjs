// Servidor MCP do idiomas (W19, D-75). O Artifact o alcança como conector personalizado do claude.ai,
// pela capacidade `mcp`, que é a única rede que a página tem.
//   /mcp            só `idiomas_ping`, que não lê nem grava nada do aluno.
//   /mcp/<token>    também `idiomas_sync`, a mesma rodada de /api/sync. O token é o IDIOMAS_TOKEN do
//                   .env do servidor; o conector personalizado não manda cabeçalho, então ele vai no caminho.
// Transporte: MCP Streamable HTTP, só a resposta JSON (sem SSE), JSON-RPC 2.0.
import { SyncError } from './sync.mjs'

const PROTOCOL = '2025-06-18'
const SERVER = { name: 'idiomas', version: '0.2.0' }

const PING = {
  name: 'idiomas_ping',
  description: 'Responde com a versão do servidor do idiomas e a hora. Não lê nem grava progresso. Serve para testar a ligação do Artifact com o site.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: false },
}

const SYNC = {
  name: 'idiomas_sync',
  description: 'Uma rodada de sincronização do progresso do app idiomas: grava os documentos de `push` (fusão por tipo: card por revisões, dia por maior contador, eventos por união, resto pelo mais recente) e devolve o que mudou desde `since`. Usado pela página do app; não chame à mão.',
  inputSchema: {
    type: 'object',
    properties: {
      device: { type: 'string', description: 'Nome do aparelho (artifact ou web-<id>).' },
      since: { type: 'integer', minimum: 0, description: 'Cursor da última rodada; 0 na primeira.' },
      maxBytes: { type: 'integer', description: 'Teto do tamanho das mudanças devolvidas.' },
      push: {
        type: 'array',
        maxItems: 200,
        items: {
          type: 'object',
          properties: {
            path: { type: 'string', description: 'Caminho relativo do documento, ex. l-de/cards/abc.' },
            data: { type: 'object' },
            deleted: { type: 'boolean' },
            t: { type: 'integer', description: 'Quando o aparelho gravou, em ms.' },
          },
          required: ['path'],
        },
      },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}

function ok(id, result) {
  return { jsonrpc: '2.0', id, result }
}

function fail(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

const tool = payload => ({ content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload, isError: false })
const toolError = text => ({ content: [{ type: 'text', text }], isError: true })

/**
 * Uma mensagem JSON-RPC → resposta, ou null para notificação.
 * info: { commit?, now?, sync?(body) } — com `sync`, a ferramenta idiomas_sync aparece.
 */
export async function handleRpc(msg, info = {}) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return fail(msg?.id, -32600, 'pedido inválido')
  }
  const isNote = msg.id === undefined || msg.id === null
  if (isNote) return null
  const { id, method, params } = msg
  const tools = info.sync ? [PING, SYNC] : [PING]
  switch (method) {
    case 'initialize':
      return ok(id, {
        protocolVersion: typeof params?.protocolVersion === 'string' ? params.protocolVersion : PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER,
        instructions: info.sync ? 'Servidor do app idiomas: ping e a sincronização do progresso.' : 'Servidor do app idiomas. Sem token, só a sonda idiomas_ping.',
      })
    case 'ping':
      return ok(id, {})
    case 'tools/list':
      return ok(id, { tools })
    case 'tools/call': {
      const name = params?.name
      if (typeof name !== 'string') return fail(id, -32602, 'nome da ferramenta tem de ser texto')
      if (name === 'idiomas_ping') {
        return ok(id, tool({ ok: true, server: SERVER.version, commit: info.commit || null, sync: !!info.sync, now: new Date(info.now ?? Date.now()).toISOString() }))
      }
      if (name === 'idiomas_sync' && info.sync) {
        try { return ok(id, tool(await info.sync(params.arguments || {}))) }
        catch (e) {
          if (e instanceof SyncError) return ok(id, toolError(e.message))
          if (e?.code === 'sync_off') return ok(id, toolError('sincronização desligada no servidor'))
          return ok(id, toolError('erro no servidor ao sincronizar'))
        }
      }
      return fail(id, -32602, `ferramenta desconhecida: ${name.slice(0, 80)}`)
    }
    default:
      return fail(id, -32601, `método desconhecido: ${method}`)
  }
}

/** Lê o corpo até `max` bytes. Rejeita com 'too_big' ou 'bad_json'. */
export function readJson(req, max) {
  return new Promise((ok, no) => {
    let size = 0
    let chunks = []
    req.on('data', c => {
      size += c.length
      if (size > max) chunks = null   // continua lendo até o fim para poder responder 413
      else if (chunks) chunks.push(c)
    })
    req.on('error', () => no(new Error('aborted')))
    req.on('end', () => {
      if (!chunks) return no(new Error('too_big'))
      try { ok(JSON.parse(Buffer.concat(chunks).toString('utf8'))) }
      catch { no(new Error('bad_json')) }
    })
  })
}

/** Rota /mcp do servidor. */
export async function mcpRoute(req, res, info) {
  const head = { 'cache-control': 'no-store' }
  if (req.method !== 'POST') {
    // sem stream do servidor nem sessão: o cliente segue só com POST
    res.writeHead(405, { ...head, allow: 'POST' })
    return res.end()
  }
  let body
  try { body = await readJson(req, info.sync ? 2 * 1024 * 1024 : 64 * 1024) }
  catch (e) {
    if (e.message === 'aborted') return
    res.writeHead(e.message === 'too_big' ? 413 : 400, { ...head, 'content-type': 'application/json' })
    return res.end(JSON.stringify(fail(null, -32700, e.message === 'too_big' ? 'pedido grande demais' : 'JSON inválido')))
  }
  const list = Array.isArray(body) ? body : [body]
  // nenhum pedido derruba o processo, que é o mesmo da página e do /health
  const out = (await Promise.all(list.map(async m => {
    try { return await handleRpc(m, info) }
    catch { return fail(typeof m?.id === 'string' || typeof m?.id === 'number' ? m.id : null, -32603, 'erro interno') }
  }))).filter(Boolean)
  if (!out.length) {
    res.writeHead(202, head)
    return res.end()
  }
  res.writeHead(200, { ...head, 'content-type': 'application/json', 'mcp-protocol-version': PROTOCOL })
  res.end(JSON.stringify(Array.isArray(body) ? out : out[0]))
}
