// D-93: verificador editorial determinístico das conversas com NPCs. Não diz se a conversa foi boa;
// acha os vícios que denunciam conversa ruim de IA (pergunta genérica no fim, saudação repetida, elogio de
// professor, fala longa demais para o nível, idioma errado, frase repetida). Roda em cada conversa real
// (log do servidor) e nos testes simulados (scripts/audio/convai_eval.mjs).

const GENERIC = [
  // alemão
  /kann ich (dir|ihnen|euch) (sonst )?(noch )?(irgendwie |bei etwas |mit etwas )?(anderem )?(weiter)?helfen\??$/i,
  /(hast du|haben sie) (sonst )?noch (weitere |andere )?fragen\??$/i,
  /was (kann ich|darf ich) (sonst )?noch für (dich|sie) tun\??$/i,
  /(möchtest du|möchten sie|willst du|wollen sie) (sonst )?noch (etwas|mehr) (wissen|erfahren)\??$/i,
  /gibt es (sonst )?noch etwas,? (das|was) (ich|du|sie)/i,
  // francês
  /(puis-je|est-ce que je peux) (vous|t)'?\s?aider (à|a) autre chose\s?\??$/i,
  /(avez-vous|as-tu|vous avez|tu as) d'autres questions\s?\??$/i,
  /(voulez-vous|veux-tu) savoir autre chose\s?\??$/i,
  // inglês (vazamento)
  /(anything else|any other questions|how else can i help)/i,
]
const GREET = /^(\[[^\]]+\]\s*)?(hallo|hi|guten (morgen|tag|abend)|grüß (gott|dich)|servus|moin|bonjour|bonsoir|salut|coucou)\b/i
const PRAISE = /^(\[[^\]]+\]\s*)?(sehr gut|super|toll|prima|perfekt|gut gemacht|wunderbar|ausgezeichnet|bravo|très bien|parfait|excellent|bien joué|génial)[!.,]/i
const TEACHER = /\b(grammatik|vokabel\w*|wortschatz|niveau|übung\w*|deutsch lernen|lernst du|aussprache|grammaire|vocabulaire|exercice\w*|apprendre le français|prononciation)\b/i
const AI = /\b(ki|künstliche intelligenz|sprachmodell|chatbot|assistent(in)?|intelligence artificielle|modèle de langage|ia|als ai|language model)\b/i
const FOREIGN = /\b(você|voce|obrigad[oa]|não|então|porque|the|and|you|what|please|thanks|yes)\b/gi
const TAG = /\[[^\]]{1,60}\]/g

const words = (t) => t.replace(TAG, ' ').split(/\s+/).filter(w => /\p{L}/u.test(w))
const sent = (t) => t.replace(TAG, ' ').split(/(?<=[.!?…])\s+/).map(s => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim()).filter(s => s.split(' ').length >= 4)

/**
 * @param {{ role: string, text: string }[]} transcript
 * @param {{ level?: string, lang?: string, maxWords?: number, maxSentence?: number }} o
 * @returns {{ kind: string, turn: number, text: string }[]}
 */
export function checkTalk(transcript, o = {}) {
  const out = []
  const max = o.maxWords ?? 30
  const seen = new Map()
  let greets = 0
  const agent = transcript.map((t, i) => ({ ...t, i })).filter(t => t.role === 'agent' && t.text?.trim())
  agent.forEach((t, n) => {
    const text = t.text.trim(), w = words(text)
    const last = n === agent.length - 1
    const flag = (kind) => out.push({ kind, turn: t.i, text: text.slice(0, 160) })
    if (GENERIC.some(r => r.test(text.replace(TAG, '').trim()))) flag('pergunta_generica')
    if (GREET.test(text) && ++greets > 1) flag('saudacao_repetida')
    if (PRAISE.test(text)) flag('elogio_de_professor')
    if (TEACHER.test(text)) flag('fala_de_professor')
    if (AI.test(text)) flag('menciona_ia')
    if (w.length > Math.ceil(max * 1.3)) flag('longa_para_o_nivel')
    // no A1/A2 o que pesa é a frase longa, não o turno com três frases curtas
    if (o.maxSentence && text.replace(TAG, ' ').split(/(?<=[.!?…–])\s+/).some(x => words(x).length > o.maxSentence)) flag('frase_longa_para_o_nivel')
    // pergunta curta retórica ("Nein?") não conta
    if (text.replace(TAG, ' ').split(/(?<=[.!?…])\s+/).filter(x => x.endsWith('?') && words(x).length >= 3).length > 1) flag('varias_perguntas')
    if ((text.match(TAG) || []).length > 1) flag('tags_demais')
    if (w.length >= 4 && (text.match(FOREIGN) || []).length / w.length > 0.25) flag('idioma_errado')
    if (w.length < 3 && !last && n > 0) flag('turno_vazio')
    for (const s of sent(text)) {
      if (seen.has(s)) flag('frase_repetida')
      seen.set(s, t.i)
    }
  })
  return out
}

/** Nota simples para comparar rodadas: 100 menos 10 por achado, mínimo 0. */
export const scoreTalk = (findings) => Math.max(0, 100 - 10 * findings.length)
