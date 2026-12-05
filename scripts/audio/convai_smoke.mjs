// D-93: teste de ponta a ponta de uma conversa por texto com um NPC, pelo mesmo caminho do site
// (startSession/endSession do servidor + SDK da ElevenLabs no Node). Mede o tempo até a primeira fala e
// entre turnos, mostra a legenda (ferramenta legenda) e o que o verificador acha. Gasta poucos segundos de agente.
//
//   node scripts/audio/convai_smoke.mjs de herr-brandt A1 --env /home/ubuntu/idiomas/.env
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Conversation } from '@elevenlabs/client'
import { convaiConfig, endSession, levelRules, startSession } from '../../server/convai.mjs'
import { checkTalk } from '../../server/convaiQuality.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const args = process.argv.slice(2)
const envI = args.indexOf('--env')
const envFile = envI >= 0 ? args[envI + 1] : join(root, '.env')
const [lang = 'de', npc = 'herr-brandt', level = 'A1'] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--env')
const env = { ...process.env }
try {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
} catch { /* sem .env */ }

const PLAYER = {
  de: ['Guten Tag. Ich suche ein Stück von eine Karte.', 'Wie bitte? Langsamer, bitte.', 'Wann wurde das Münster gebaut?', 'Danke, tschüss!'],
  fr: ['Bonjour. Je cherche un morceau de carte.', "Pardon ? Plus lentement, s'il vous plaît.", "Quand l'église a été construite ?", 'Merci, au revoir !'],
}
const cfg = convaiConfig(env, root)
if (!cfg.on) { console.error('desligado:', cfg.why); process.exit(2) }
const st = await startSession(cfg, { lang, npc, level, ctx: { cena: 'teste', missao: '' }, text: true })
if (st.status !== 200) { console.error(st.status, st.body); process.exit(1) }
console.log(`abertura: ${st.body.dynamicVariables.abertura}`)

const turns = []
const pts = []
let waiting = null, t0 = Date.now()
const lat = []
const conv = await Conversation.startSession({
  signedUrl: st.body.signedUrl, connectionType: 'websocket', textOnly: true,
  overrides: st.body.overrides, dynamicVariables: st.body.dynamicVariables,
  clientTools: { legenda: ({ pt }) => { pts.push(pt) } },
  onMessage: ({ message, role }) => {
    turns.push({ role, text: message })
    if (role === 'agent') { lat.push(Date.now() - t0); if (waiting) { const w = waiting; waiting = null; w() } }
    console.log(`${role === 'agent' ? 'NPC' : 'EU '}: ${message}`)
  },
  onError: (m) => console.error('erro:', m),
})
const next = () => new Promise(r => { waiting = r; setTimeout(() => { if (waiting === r) { waiting = null; r() } }, 20000) })
await next()
for (const say of PLAYER[lang] ?? PLAYER.de) {
  t0 = Date.now()
  turns.push({ role: 'user', text: say })
  console.log(`EU : ${say}`)
  conv.sendUserMessage(say)
  await next()
}
await conv.endSession()
const end = await endSession(cfg, { sid: st.body.sid, conversationId: conv.getId() })
await end.done
const f = checkTalk(turns, { maxWords: levelRules(level).maxWords })
console.log('\nlatência até a fala do NPC (ms):', lat.join(', '))
console.log('legendas recebidas:', pts.length, pts.slice(0, 3))
console.log('vícios:', f.length ? f.map(x => `${x.kind}: ${x.text}`).join(' | ') : 'nenhum')
