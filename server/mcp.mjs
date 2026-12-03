// Sonda MCP do idiomas (W19, D-75). Prova que o Artifact alcança este servidor como conector
// personalizado do claude.ai, pela capacidade `mcp`, antes de qualquer dado de progresso passar por aqui.
// Só tem a ferramenta `idiomas_ping`, que não lê nem grava nada do aluno. Rotas de progresso nascem
// com login (D-74, gatilho para rever) e não entram neste arquivo sem ele.
// Transporte: MCP Streamable HTTP, só a resposta JSON (sem SSE), JSON-RPC 2.0.

const PROTOCOL = '2025-06-18'
const SERVER = { name: 'idiomas', version: '0.1.0' }

const TOOLS = [
  {
    name: 'idiomas_ping',
    description: 'Responde com a versão do servidor do idiomas e a hora. Não lê nem grava progresso. Serve para testar a ligação do Artifact com o site.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
]

function ok(id, result) {
  return { jsonrpc: '2.0', id, result }
}

function fail(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } }
}

/** Uma mensagem JSON-RPC → resposta, ou null para notificação. Pura, para os testes. */
export function handleRpc(msg, info = {}) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return fail(msg?.id, -32600, 'pedido inválido')
  }
  const isNote = msg.id === undefined || msg.id === null
  if (isNote) return null
  const { id, method, params } = msg
  switch (method) {
    case 'initialize':
      return ok(id, {
        protocolVersion: typeof params?.protocolVersion === 'string' ? params.protocolVersion : PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER,
        instructions: 'Servidor do app idiomas. Por ora só a sonda idiomas_ping.',
      })
    case 'ping':
      return ok(id, {})
    case 'tools/list':
      return ok(id, { tools: TOOLS })
    case 'tools/call': {
      const name = params?.name
      if (typeof name !== 'string') return fail(id, -32602, 'nome da ferramenta tem de ser texto')
      if (name !== 'idiomas_ping') return fail(id, -32602, `ferramenta desconhecida: ${name.slice(0, 80)}`)
      const payload = { ok: true, server: SERVER.version, commit: info.commit || null, now: new Date(info.now ?? Date.now()).toISOString() }
      return ok(id, { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload, isError: false })
    }
    default:
      return fail(id, -32601, `método desconhecido: ${method}`)
  }
}

const MAX = 64 * 1024

/** Rota /mcp do servidor estático. */
export function mcpRoute(req, res, info) {
  const head = { 'cache-control': 'no-store' }
  if (req.method === 'GET' || req.method === 'DELETE') {
    // sem stream do servidor nem sessão: o cliente segue só com POST
    res.writeHead(405, { ...head, allow: 'POST' })
    return res.end()
  }
  if (req.method !== 'POST') {
    res.writeHead(405, { ...head, allow: 'POST' })
    return res.end()
  }
  let size = 0
  const chunks = []
  req.on('data', c => {
    size += c.length
    if (size > MAX) req.destroy()
    else chunks.push(c)
  })
  req.on('error', () => {})
  req.on('end', () => {
    let body
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
    catch {
      res.writeHead(400, { ...head, 'content-type': 'application/json' })
      return res.end(JSON.stringify(fail(null, -32700, 'JSON inválido')))
    }
    const list = Array.isArray(body) ? body : [body]
    // nenhum pedido derruba o processo, que é o mesmo da página e do /health
    const out = list.map(m => {
      try { return handleRpc(m, info) }
      catch { return fail(typeof m?.id === 'string' || typeof m?.id === 'number' ? m.id : null, -32603, 'erro interno') }
    }).filter(Boolean)
    if (!out.length) {
      res.writeHead(202, head)
      return res.end()
    }
    res.writeHead(200, { ...head, 'content-type': 'application/json', 'mcp-protocol-version': PROTOCOL })
    res.end(JSON.stringify(Array.isArray(body) ? out : out[0]))
  })
}
