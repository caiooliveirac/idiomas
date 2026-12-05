// Ofício do RPG para o HUD (frente de skills): o retrato mostra "Antiquário · nv 2 no ofício" (o "Job" do HUD é outro sistema: a árvore de skills de idioma do levels.ts) quando o jogador é
// aprendiz de um mestre (classes.ts). Lê o salvo e escuta 'idiomas:rpg-classe' (aba Ofício) e
// 'idiomas:rpg-skills' (quando uma skill sobe), para atualizar sem recarregar.
import { useEffect, useState } from 'react'
import { jobLv, oficioAtual, type Classe } from '../../lib/rpg/classes'
import { loadClasse } from '../../lib/rpg/bancadaSave'
import { loadSkills } from '../../lib/rpg/save'
import type { SkillLog } from '../../lib/rpg/skills'

export function useOficio(): string | null {
  const [c, setC] = useState<Classe>({})
  const [s, setS] = useState<SkillLog>({})
  useEffect(() => {
    loadClasse().then(setC).catch(() => {})
    loadSkills().then(setS).catch(() => {})
    const fc = (e: Event) => setC((e as CustomEvent<Classe>).detail)
    const fs = (e: Event) => setS((e as CustomEvent<SkillLog>).detail)
    addEventListener('idiomas:rpg-classe', fc)
    addEventListener('idiomas:rpg-skills', fs)
    return () => { removeEventListener('idiomas:rpg-classe', fc); removeEventListener('idiomas:rpg-skills', fs) }
  }, [])
  const o = oficioAtual(c)
  return o ? `${o.nome} · nv ${jobLv(o, s)} no ofício` : null
}
