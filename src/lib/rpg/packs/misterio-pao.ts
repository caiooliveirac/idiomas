// Mistério em capítulos: "O pão que encolheu" (frente de mistérios e histórias da cidade).
// Atividade que diverte até quem já fala alemão: uma acusação na feira da Münsterplatz, pistas que se
// cruzam (peso, saco de papel, placa, mosaico, receita), a decisão de como defender alguém, e um objeto
// antigo que liga a confusão de hoje às medidas de pão gravadas no Münster há 700 anos.
//   1. O pão que encolheu: o Herr Gruber acusa a padeira Frau Hug de vender pão leve; o Marktmeister
//      ameaça uma advertência. Pesar, ler o saco, ouvir a padeira, ver as medidas do Münster, decidir.
//   2. O saco da Gerberau: quem ainda usa os sacos da padaria fechada? A pista leva ao jovem Jonas Kern,
//      que pesa a massa crua e não o pão assado. Explicar o erro e decidir o que fazer com ele.
//   3. A forma de 1317: no inventário da padaria velha há uma forma de madeira entalhada. Comparar com a
//      pedra do Münster, ouvir a historiadora e decidir para onde vai a forma.
// Escolhas viram memória dos NPCs (aba Pessoas) e itens que abrem rotas a mais no capítulo seguinte;
// nenhuma é exigida (o validador explora cada capítulo com o inventário vazio).
// Fatos reais: as medidas de pão no contraforte noroeste da torre do Münster (datas 1270, 1317 e 1320),
// os mosaicos de seixos do Reno nas calçadas diante das lojas, o Münstermarkt diário, a Gerberau e o
// Augustinermuseum. Ficção: as pessoas, a padaria Hug, a forma de 1911 e as datas da família.
// Falas pelas regras de docs/rpg-arquiteto-falas.md (A0 e B1, unidades do currículo, porquê por opção).
//
// Desde 05/12/2026 o conteúdo mora em DADO: src/data/rpg/historias/misterio-pao.json (formato "historia/1",
// com o arco em "arcos"). Este arquivo só reexporta o pacote compilado com os nomes antigos. Para mudar fala,
// passo, item ou gancho, edite o JSON (skills criar-historia e escrever-falas: 28 falas têm mp3 pago).
import { pacoteJson, PACOTES_JSON } from '../conteudo/registro'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'
import type { ArcDef } from '../arcos'
import type { Fala, Npc, StoryPack } from '../stories'
import type { ItemDef } from '../items'

export const MISTERIO_PAO: StoryPack = pacoteJson('misterio-pao')
export const PAO_ARC: ArcDef = MISTERIO_PAO.arcos![0]
export const PAO_NPCS: Record<string, Npc> = MISTERIO_PAO.npcs
export const PAO_ITEMS: ItemDef[] = [...MISTERIO_PAO.items]
export const PAO_FATOS: Record<string, string> = MISTERIO_PAO.fatos!
export const PAO_MEMORIA: Record<string, Record<string, Fala>> = MISTERIO_PAO.memoria!
const quest = (id: string) => (): QuestDef => structuredClone(MISTERIO_PAO.story(id, 'A0')!.def)
export const paoQuest1 = quest('pao-1')
export const paoQuest2 = quest('pao-2')
export const paoQuest3 = quest('pao-3')
export const PAO_LINES: PilotLine[] = PACOTES_JSON['misterio-pao'].historias.flatMap(h => h.falas.map(f => MISTERIO_PAO.story(h.id, 'A0')!.lineFor(f.id)!))
export const paoLineFor = (edgeId: string): PilotLine | undefined => PAO_LINES.find(l => l.id === edgeId.replace(/-ajuda$/, ''))
