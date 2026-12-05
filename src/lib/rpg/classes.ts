// Classes (RPG-20, direção §13): três modelos jogáveis para o Caio escolher depois de jogar, sem fixar nomes
// antes do playtest. Nos três, o ofício dá o mesmo tipo de vantagem (+1 na skill do ofício, que vale na
// bancada e em toda rota que pede skill) e nada se perde ao trocar: skills ficam (direção: "explorar
// especialidades sem perder competências"). O que muda é como o jogador chega ao ofício:
// - A "pelo que você faz" (Ultima Online, Skyrim): sem escolha; o ofício é a skill que você mais praticou.
// - B "aprendiz de um mestre" (Ragnarok, troca de classe): você pede ao mestre, faz o teste dele e vira
//   aprendiz; o Job Lv sobe com ações do ofício; dá para trocar de mestre a qualquer hora.
// - C "origem" (Disco Elysium, Pentiment): escolhe de onde vem ao começar; vale na hora e não muda.
// Nomes provisórios. Nada paga XP (D-84); o euro não entra (D-91).
import type { SkillLog } from './skills'

export type Modelo = 'uso' | 'mestre' | 'origem'

export interface Oficio {
  id: string
  nome: string // provisório
  skill: string // skill que recebe +1
  mestre: { npc: string; nome: string; lugar: string }
  teste: { texto: string; conta: (s: Progresso) => number; precisa: number } // modelo B
  origem: { nome: string; texto: string } // modelo C
}

// O que o teste do mestre mede: só ações já registradas no jogo (pareceres, skills).
export interface Progresso { skills: SkillLog; pareceresCertos: number }

export const OFICIOS: Oficio[] = [
  {
    id: 'antiquario', nome: 'Antiquário', skill: 'avaliacao',
    mestre: { npc: 'herr-brandt', nome: 'Herr Brandt', lugar: 'Antiquariat Brandt' },
    teste: { texto: 'acertar 3 objetos na bancada', conta: p => p.pareceresCertos, precisa: 3 },
    origem: { nome: 'Família de relojoeiros', texto: 'cresceu entre relógios e caixas de peças; olha um objeto e já desconfia' },
  },
  {
    id: 'investigador', nome: 'Investigador', skill: 'investigacao',
    mestre: { npc: 'dr-lenz', nome: 'Dr. Lenz', lugar: 'arquivo da cidade' },
    teste: { texto: 'ler 4 documentos, marcas ou etiquetas diferentes', conta: p => p.skills.investigacao?.length || 0, precisa: 4 },
    origem: { nome: 'Ex-repórter', texto: 'trabalhou num jornal; sabe onde procurar e o que perguntar' },
  },
  {
    id: 'comerciante', nome: 'Comerciante', skill: 'barganha',
    mestre: { npc: 'frau-yilmaz', nome: 'Frau Yilmaz', lugar: 'banca de frutas do Münstermarkt' },
    teste: { texto: 'fechar 2 negócios (comprar com desconto ou vender ao Brandt)', conta: p => p.skills.barganha?.length || 0, precisa: 2 },
    origem: { nome: 'Família de feirantes', texto: 'passou as férias atrás de uma banca; preço é conversa' },
  },
]

export interface Classe {
  modelo: Modelo
  mestre?: string // id do ofício (B): aprendiz de quem
  origem?: string // id do ofício (C): escolhida uma vez
}

export const emptyClasse = (): Classe => ({ modelo: 'mestre' })
export const oficioById = (id: string | undefined) => OFICIOS.find(o => o.id === id)

// A: o ofício é a skill com mais ações distintas (empate: ordem de OFICIOS); precisa de ao menos 2 ações.
export function oficioPorUso(skills: SkillLog): Oficio | null {
  let best: Oficio | null = null, n = 1
  for (const o of OFICIOS) { const k = skills[o.skill]?.length || 0; if (k > n) { best = o; n = k } }
  return best
}

export function oficioAtual(c: Classe, skills: SkillLog): Oficio | null {
  if (c.modelo === 'uso') return oficioPorUso(skills)
  if (c.modelo === 'mestre') return oficioById(c.mestre) || null
  return oficioById(c.origem) || null
}

// Job Lv do ofício (B, e A por consequência): 1 + ações distintas da skill do ofício / 3, até 5.
export const jobLv = (o: Oficio | null, skills: SkillLog) => (o ? Math.min(5, 1 + Math.floor((skills[o.skill]?.length || 0) / 3)) : 0)

// Bônus de skill que o ofício dá agora (soma aos níveis em skills.efetivos).
export function bonusClasse(c: Classe, skills: SkillLog): Record<string, number> {
  const o = oficioAtual(c, skills)
  return o ? { [o.skill]: 1 } : {}
}

// B: virar aprendiz. O teste do mestre precisa estar cumprido; trocar de mestre não tira nada.
export function virarAprendiz(c: Classe, oficio: string, p: Progresso): { ok: true; c: Classe } | { ok: false; motivo: string } {
  const o = oficioById(oficio)
  if (!o) return { ok: false, motivo: 'ofício desconhecido' }
  const tem = o.teste.conta(p)
  if (tem < o.teste.precisa) return { ok: false, motivo: `${o.mestre.nome} pede: ${o.teste.texto} (${tem}/${o.teste.precisa})` }
  return { ok: true, c: { ...c, modelo: 'mestre', mestre: o.id } }
}

// C: a origem se escolhe uma vez só.
export function escolherOrigem(c: Classe, oficio: string): { ok: true; c: Classe } | { ok: false; motivo: string } {
  if (c.origem) return { ok: false, motivo: 'a origem já foi escolhida' }
  if (!oficioById(oficio)) return { ok: false, motivo: 'origem desconhecida' }
  return { ok: true, c: { ...c, modelo: 'origem', origem: oficio } }
}

// Trocar de modelo é só do protótipo (para o Caio comparar): nada do que foi feito se perde.
export const trocarModelo = (c: Classe, modelo: Modelo): Classe => ({ ...c, modelo })

export function cleanClasse(x: unknown): Classe {
  const v = x as Classe | null
  if (!v || typeof v !== 'object' || !['uso', 'mestre', 'origem'].includes(v.modelo)) return emptyClasse()
  return { modelo: v.modelo, mestre: oficioById(v.mestre)?.id, origem: oficioById(v.origem)?.id }
}
