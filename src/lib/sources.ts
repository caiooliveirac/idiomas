// Textos reais da internet. A página do Artifact não acessa a web (a rede dela é bloqueada), então há três caminhos:
// 1) Biblioteca: textos reais indicados por uma sessão do Claude e gravados em data/users/<uid>/l-<lang>/library/<id>
//    com título, link, fonte, licença, nível estimado e resumo. As ferramentas de busca do Claude não devolvem o texto
//    literal, então o texto em si chega pelo leitor (navegador do app desktop ou colado) e fica guardado no item.
// 2) Pedidos: o leitor pede um assunto e o pedido fica em l-<lang>/library-req/<id>; a busca diária do Claude atende.
// 3) Link direto: no app desktop do Claude, a página abre a URL no navegador embutido (host:claude_browser) e lê o texto.
import * as db from './store'

export interface LibItem {
  id: string; title: string; url: string; source: string; license: string; author?: string
  topic: string; level: string; words: number; paragraphs: string[]; full: boolean
  summary_pt?: string; date: string; published?: string; req?: string; read?: string
  needsReview?: boolean   // trazido por agente pela caixa de entrada (W12, text.add)
}
export interface LibReq { id: string; topic: string; note: string; created: number; status: 'fila' | 'pronto' | 'falhou'; done?: number; items?: string[]; msg?: string }

export const SRC_TOPICS: Record<string, string> = {
  medicina: 'Medicina e saúde', ia: 'Tecnologia e IA', noticias: 'Notícias', viagem: 'Viagem e cultura', ciencia: 'Ciência', prova: 'Sociedade (temas de prova)',
}

const lp = (c: string, n: string) => `l-${c}/${n}`
export const listLib = (code: string) => db.list<LibItem>(lp(code, 'library')).then(a => a.sort((x, y) => (y.date || '').localeCompare(x.date || '') || x.title.localeCompare(y.title)))
export const listReqs = (code: string) => db.list<LibReq>(lp(code, 'library-req')).then(a => a.sort((x, y) => y.created - x.created))
export const saveReq = (code: string, r: LibReq) => db.put(lp(code, 'library-req/' + r.id), r)
export const delReq = (code: string, id: string) => db.del(lp(code, 'library-req/' + id))
export const markRead = (code: string, it: LibItem) => { it.read = new Date().toISOString().slice(0, 10); db.put(lp(code, 'library/' + it.id), it) }
/** Guarda o texto que o leitor trouxe (navegador ou colado) no próprio item: uso pessoal, banco privado dele. */
export const cacheText = (code: string, it: LibItem, paragraphs: string[]) => { Object.assign(it, { paragraphs, full: true, words: paragraphs.join(' ').split(/\s+/).length }); db.put(lp(code, 'library/' + it.id), it) }
export const delItem = (code: string, id: string) => db.del(lp(code, 'library/' + id))

/** Fontes boas por idioma: abertas (texto integral) e de qualidade para abrir pelo link. */
export function sourcesFor(code: string): { open: { name: string; url: string; note: string }[]; links: { name: string; url: string; note: string }[] } {
  const wp = { name: 'Wikipédia', url: `https://${code === 'no' ? 'no' : code === 'sr' ? 'sh' : code}.wikipedia.org`, note: 'enciclopédia, CC BY-SA, nível B2–C1' }
  const open = [wp]
  if (code === 'de') open.push({ name: 'Klexikon', url: 'https://klexikon.zum.de', note: 'enciclopédia infantil, CC BY-SA, A2–B1' })
  if (code === 'en') open.push({ name: 'Simple English Wikipedia', url: 'https://simple.wikipedia.org', note: 'inglês simplificado, CC BY-SA, A2–B1' })
  if (['fr', 'es', 'it', 'ru', 'el'].includes(code)) open.push({ name: 'Vikidia', url: `https://${code}.vikidia.org`, note: 'enciclopédia juvenil, CC BY-SA, A2–B1' })
  open.push({ name: 'Project Gutenberg', url: 'https://www.gutenberg.org', note: 'literatura em domínio público, B2+' })
  const L: Record<string, [string, string, string][]> = {
    de: [['nachrichtenleicht (Deutschlandfunk)', 'https://www.nachrichtenleicht.de', 'notícias em alemão simples, A2–B1'], ['DW Deutsch lernen: Langsam gesprochene Nachrichten', 'https://learngerman.dw.com', 'notícias lentas com texto, B1–B2'], ['Tagesschau', 'https://www.tagesschau.de', 'notícias, B2–C1'], ['Ärzteblatt', 'https://www.aerzteblatt.de', 'medicina, C1'], ['heise online', 'https://www.heise.de', 'tecnologia e IA, B2–C1'], ['gesund.bund.de', 'https://gesund.bund.de', 'saúde para pacientes, B1–B2']],
    en: [['BBC News', 'https://www.bbc.com/news', 'notícias'], ['NHS Health A–Z', 'https://www.nhs.uk/conditions/', 'saúde para pacientes, B1–B2'], ['Ars Technica', 'https://arstechnica.com', 'tecnologia'], ['Simon Willison’s blog', 'https://simonwillison.net', 'programação com IA']],
    es: [['BBC Mundo', 'https://www.bbc.com/mundo', 'notícias'], ['MedlinePlus en español', 'https://medlineplus.gov/spanish/', 'saúde, B1'], ['Xataka', 'https://www.xataka.com', 'tecnologia']],
    fr: [['RFI Français facile', 'https://francaisfacile.rfi.fr', 'notícias fáceis, A2–B1'], ['TV5Monde Apprendre', 'https://apprendre.tv5monde.com', 'por nível'], ['Le Monde Sciences', 'https://www.lemonde.fr/sciences/', 'ciência']],
    it: [['Il Post', 'https://www.ilpost.it', 'notícias claras'], ['Rai News', 'https://www.rainews.it', 'notícias']],
    ru: [['Meduza', 'https://meduza.io', 'notícias'], ['N+1', 'https://nplus1.ru', 'ciência']],
    nl: [['NOS Nieuws', 'https://nos.nl', 'notícias'], ['Wablieft', 'https://www.wablieft.be', 'notícias fáceis, A2–B1']],
    sv: [['8 Sidor', 'https://8sidor.se', 'notícias fáceis, A2–B1'], ['SVT Nyheter', 'https://www.svt.se', 'notícias']],
    no: [['Klar Tale', 'https://www.klartale.no', 'notícias fáceis, A2–B1'], ['NRK', 'https://www.nrk.no', 'notícias']],
    da: [['DR Nyheder', 'https://www.dr.dk/nyheder', 'notícias']],
    fi: [['Yle Selkouutiset', 'https://yle.fi/selkouutiset', 'notícias fáceis, A2–B1']],
    ja: [['NHK News Web Easy', 'https://www3.nhk.or.jp/news/easy/', 'notícias fáceis com furigana, A2–B1']],
    zh: [['The Chairman’s Bao', 'https://www.thechairmansbao.com', 'notícias graduadas por HSK'], ['BBC 中文', 'https://www.bbc.com/zhongwen/simp', 'notícias']],
    ko: [['KBS World 한국어', 'https://world.kbs.co.kr', 'notícias']],
    ar: [['BBC عربي', 'https://www.bbc.com/arabic', 'notícias'], ['Al Jazeera', 'https://www.aljazeera.net', 'notícias']],
    tr: [['BBC Türkçe', 'https://www.bbc.com/turkce', 'notícias']],
    pl: [['Polskie Radio', 'https://www.polskieradio.pl', 'notícias']],
    cs: [['ČT24', 'https://ct24.ceskatelevize.cz', 'notícias']],
    hu: [['Telex', 'https://telex.hu', 'notícias']],
    el: [['Kathimerini', 'https://www.kathimerini.gr', 'notícias']],
    id: [['Kompas', 'https://www.kompas.com', 'notícias']],
    vi: [['VnExpress', 'https://vnexpress.net', 'notícias']],
    th: [['Thai PBS', 'https://www.thaipbs.or.th', 'notícias']],
    sr: [['BBC na srpskom', 'https://www.bbc.com/serbian/lat', 'notícias']],
  }
  return { open, links: (L[code] || []).map(([name, url, note]) => ({ name, url, note })) }
}

// ---------- link direto pelo navegador embutido do app desktop ----------
const C: any = (globalThis as any).claude
const BROWSER = 'host:claude_browser'
let mcpP: Promise<any> | null = null
// oxlint-disable-next-line react-hooks/rules-of-hooks -- C.use é a API de capacidades do Artifact, não o hook use() do React
const mcp = () => (mcpP ||= C?.use ? C.use('mcp').catch(() => null) : Promise.resolve(null))

/** true quando a página está no app desktop do Claude com o navegador embutido disponível. */
export async function browserReady(): Promise<boolean> {
  const m = await mcp(); if (!m) return false
  try { const r = await m.listTools(); return (r?.servers || []).some((x: any) => x.server === BROWSER) } catch { return false }
}

const textOf = (r: any) => typeof r?.payload === 'string' ? r.payload : (r?.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n') || (r?.payload ? JSON.stringify(r.payload) : '')

/** Abre a URL no navegador embutido e devolve o texto principal da página. */
export async function fetchViaBrowser(url: string): Promise<{ title: string; text: string }> {
  const m = await mcp(); if (!m) throw { code: 'unavailable' }
  const open = await m.callTool(BROWSER, 'preview_start', { url })
  const p: any = open?.payload, raw = textOf(open)
  const tabId = p?.tabId ?? p?.tab_id ?? p?.tab?.id ?? (raw.match(/tab\s*_?id["':\s]*(\d+)/i)?.[1] ? +raw.match(/tab\s*_?id["':\s]*(\d+)/i)![1] : undefined)
  await new Promise(r => setTimeout(r, 1500))
  const page = await m.callTool(BROWSER, 'get_page_text', tabId != null ? { tabId } : {})
  const txt = textOf(page)
  const title = (txt.match(/^(?:Title|Titel)\s*:\s*(.+)$/im)?.[1] || p?.title || '').trim()
  return { title, text: mainText(txt) }
}

/** Heurística de "modo leitura": fica com parágrafos de verdade e descarta menus, botões, rodapés e repetidos. */
export function mainText(raw: string) {
  const seen = new Set<string>(), out: string[] = []
  for (let l of raw.replace(/\r/g, '').split(/\n+/)) {
    l = l.replace(/\s+/g, ' ').trim()
    if (!l || /^(Title|URL|Titel)\s*:/i.test(l)) continue
    const words = l.split(' ').length, cjk = /[぀-ヿ一-鿿가-힯฀-๿]/.test(l)
    if (cjk ? l.length < 25 : words < 8) continue
    if (/cookie|newsletter|abonn|subscribe|anmelden|datenschutz|privacy policy|©|alle rechte/i.test(l) && words < 40) continue
    if (seen.has(l)) continue
    seen.add(l); out.push(l)
  }
  return out.join('\n\n')
}

export const errBrowser = (e: any) => ({
  unavailable: 'O link direto só funciona com a página aberta no app desktop do Claude. Aqui, abra o link, copie o texto e cole abaixo, ou peça o assunto à busca diária.',
  server_not_connected: 'O navegador embutido não respondeu. Abra esta página no app desktop do Claude (Mac ou Windows).',
  not_granted: 'Você não permitiu o navegador para esta página. Ative em Permissões do artefato.',
  consent_required: 'Permita o navegador embutido para esta página e tente de novo.',
  blocked_by_policy: 'Este site está bloqueado no navegador do Claude.',
  tool_error: 'O navegador não conseguiu abrir essa página (pode exigir login ou bloquear leitura automática).',
} as Record<string, string>)[e?.code] || 'Não consegui ler a página' + (e?.code ? ` (${e.code})` : '') + '.'
