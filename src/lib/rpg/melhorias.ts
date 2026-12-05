// Melhorias e metas de longo prazo da casa (frente "casa, imóveis e patrimônio", DC-11/DC-12).
// Melhoria = item de inventário (protegido, único) instalado por uma operação idempotente; o efeito se lê
// do inventário, sem estado paralelo.
// - Balkonkraftwerk: o módulo que o laboratório solar dá (sol-balkonmodul, packs/solar.ts) vai na varanda.
//   Só onde a casa deixa: o Neubau tem varanda, a mansarda tem a janela do telhado; no Altbau tombado a
//   proteção do patrimônio não deixa, e na WG o dono do prédio não quer. Na Alemanha é preciso registrar o
//   módulo no Marktstammdatenregister: o jogador lê o formulário e acerta o que se pede. Em dia de sol,
//   economiza 1 € na conta de luz (o euro entra na Bolsa).
// - Telhado da Laube: com papel asfáltico (4 €) ou com Fabricação 1 (reaproveita o material do Herr Schwörer);
//   a casinha vedada guarda as ferramentas e abre um quarto canteiro (imoveis.ts).
// - Metas: a lista do que dá para conquistar na casa e nos negócios, com o que já foi feito.
// Puro e determinístico. Euro só por ação (D-91); zero XP (D-84).
import { applyOp, count, type Catalog, type Inventory, type ItemDef, type OpResult } from './items'
import type { CasaState } from './casa'
import type { StoryPack } from './stories'
import { certasDe, inquilinoDe } from './casa'
import { eDono } from './banca'
import { GARTEN_SCHLUESSEL, LAUBENDACH, lojistaDe, temGarten } from './imoveis'

export const SOLAR_MODUL = 'sol-balkonmodul'
export const SOLAR = 'casa-melhoria-solar'

export const MELHORIA_ITEMS: ItemDef[] = [
  { id: SOLAR, kind: 'objeto', nome: 'Balkonkraftwerk (angemeldet)', glosa: 'módulo solar instalado na sua casa', origem: 'sol-hartmann', usos: ['casa'], raridade: 'raro', protegido: true, unico: true },
  { id: LAUBENDACH, kind: 'objeto', nome: 'Neues Laubendach', glosa: 'telhado novo da casinha do jardim', origem: 'casa-garten', usos: ['casa'], raridade: 'comum', protegido: true, unico: true },
]

// Onde o módulo pode ir, e por quê não, em cada moradia.
export const SOLAR_ONDE: Record<string, { pode: boolean; porque: string }> = {
  wg: { pode: false, porque: 'Na WG, o dono do prédio não autoriza nada na fachada.' },
  altbau: { pode: false, porque: 'O Altbau é tombado (Denkmalschutz): nada na fachada sem licença do patrimônio.' },
  neubau: { pode: true, porque: 'O Neubau tem varanda virada para o sul.' },
  dach: { pode: true, porque: 'Na mansarda, o módulo vai preso na janela do telhado.' },
}

// O formulário do registro (lido no idioma-alvo). A resposta certa é sempre a primeira; a UI embaralha.
export const ANMELDUNG = {
  de: 'Marktstammdatenregister – Anmeldung Steckersolargerät: Bitte geben Sie die Leistung des Wechselrichters in Watt an (höchstens 800 W) und das Datum der Inbetriebnahme. Die Anmeldung ist kostenlos und muss innerhalb eines Monats erfolgen.',
  pt: 'Registro de dados do mercado de energia, cadastro de módulo solar de tomada: informe a potência do inversor em watts (no máximo 800 W) e a data em que começou a usar. O cadastro é gratuito e deve ser feito em até um mês.',
  pergunta: 'O que o formulário pede?',
  opcoes: ['A potência do inversor (até 800 W) e a data de início; é grátis', 'O número de painéis e uma taxa de 80 €', 'A potência do inversor e a assinatura do vizinho'],
  porque: ['Isso: "Leistung des Wechselrichters in Watt" (até 800 W), "Datum der Inbetriebnahme" e "kostenlos".', '"kostenlos" = gratuito, e o que se pede é a potência, não o número de painéis.', 'O formulário não fala em vizinho, só em potência e data.'],
}

export function instalarSolar(inv: Inventory, cat: Catalog, moradia: string, resposta: number): OpResult {
  if (count(inv, SOLAR) > 0) return { ok: true, inv, repetida: true }
  if (count(inv, SOLAR_MODUL) === 0) return { ok: false, inv, motivo: 'Você ainda não tem um módulo solar (o laboratório solar da universidade tem um velho de testes).' }
  const onde = SOLAR_ONDE[moradia] || SOLAR_ONDE.wg
  if (!onde.pode) return { ok: false, inv, motivo: onde.porque }
  if (resposta !== 0) return { ok: false, inv, motivo: ANMELDUNG.porque[resposta] || 'Leia o formulário de novo.' }
  return applyOp(inv, { id: 'casa:solar:instalar', kind: 'usar', remove: { [SOLAR_MODUL]: 1 }, add: { [SOLAR]: 1 } }, cat)
}

const diaIx = (dia: string) => Math.floor(Date.parse(`${dia}T00:00:00Z`) / 864e5)
// Tempo determinístico (não é previsão real): dois dias de sol a cada três.
export const ensolarado = (dia: string) => diaIx(dia) % 3 !== 0

// O módulo vai junto na mudança, mas só gera onde a casa deixa instalar (SOLAR_ONDE).
export type Strom = { estado: 'sem-modulo' | 'guardado' | 'nublado' | 'recebido' | 'a-receber'; valor: number }
export function stromDoDia(inv: Inventory, dia: string, moradia: string): Strom {
  if (count(inv, SOLAR) === 0) return { estado: 'sem-modulo', valor: 0 }
  if (!(SOLAR_ONDE[moradia] || SOLAR_ONDE.wg).pode) return { estado: 'guardado', valor: 0 }
  if (inv.ops.includes(`casa:strom:${dia}`)) return { estado: 'recebido', valor: 1 }
  return ensolarado(dia) ? { estado: 'a-receber', valor: 1 } : { estado: 'nublado', valor: 0 }
}
export function receberStrom(inv: Inventory, cat: Catalog, dia: string, moradia: string): OpResult {
  const s = stromDoDia(inv, dia, moradia)
  if (s.estado === 'recebido') return { ok: true, inv, repetida: true }
  if (s.estado !== 'a-receber') return { ok: false, inv, motivo: s.estado === 'nublado' ? 'Hoje está nublado: o módulo quase não gera.' : s.estado === 'guardado' ? (SOLAR_ONDE[moradia] || SOLAR_ONDE.wg).porque + ' O módulo fica guardado.' : 'Sem módulo instalado.' }
  return applyOp(inv, { id: `casa:strom:${dia}`, kind: 'obter', add: { euro: 1 } }, cat)
}

export const PRECO_DACHPAPPE = 4
export function repararLaube(inv: Inventory, cat: Catalog, fabricacao: number): OpResult {
  if (count(inv, LAUBENDACH) > 0) return { ok: true, inv, repetida: true }
  if (count(inv, GARTEN_SCHLUESSEL) === 0) return { ok: false, inv, motivo: 'Você ainda não tem o jardim.' }
  const remove = fabricacao >= 1 ? undefined : { euro: PRECO_DACHPAPPE }
  if (remove && count(inv, 'euro') < PRECO_DACHPAPPE) return { ok: false, inv, motivo: `O papel asfáltico custa ${PRECO_DACHPAPPE} €.` }
  return applyOp(inv, { id: 'casa:laube:dach', kind: 'usar', remove, add: { [LAUBENDACH]: 1 } }, cat)
}

export interface Meta { id: string; nome: string; feito: boolean; dica: string }
export function metas(inv: Inventory, st: CasaState): Meta[] {
  const expostos = Object.values(st.expostos).reduce((n, l) => n + l.length, 0)
  const visitasCertas = certasDe(st)
  return [
    { id: 'apartamento', nome: 'Sair da WG', feito: st.moradia !== 'wg', dica: 'Diário: "Um apartamento só seu".' },
    { id: 'inquilino', nome: 'Sublocar o quarto', feito: !!inquilinoDe(inv), dica: 'Diário: "Sublocar o quarto da WG".' },
    { id: 'ponto', nome: 'Ser dono do ponto no mercado', feito: eDono(inv), dica: 'Cubra turnos na banca da Frau Yilmaz.' },
    { id: 'jardim', nome: 'Ter um jardim', feito: temGarten(inv), dica: 'Diário: "Um jardim no Dietenbach".' },
    { id: 'loja', nome: 'Abrir uma loja na Altstadt', feito: !!lojistaDe(inv), dica: 'Diário: "Uma loja na Altstadt".' },
    { id: 'solar', nome: 'Gerar a própria luz', feito: count(inv, SOLAR) > 0, dica: 'O laboratório solar da universidade tem um módulo velho.' },
    { id: 'laube', nome: 'Consertar o telhado da Laube', feito: count(inv, LAUBENDACH) > 0, dica: 'No jardim, com papel asfáltico ou com Fabricação.' },
    { id: 'vitrine', nome: 'Expor cinco objetos com história', feito: expostos >= 5, dica: `Você tem ${expostos} à vista.` },
    { id: 'visitas', nome: 'Responder bem a cinco visitas', feito: visitasCertas >= 5, dica: `Até agora: ${visitasCertas}.` },
  ]
}

export const melhoriasPack: StoryPack = { id: 'casa-melhorias', items: MELHORIA_ITEMS, npcs: {}, story: () => null }
