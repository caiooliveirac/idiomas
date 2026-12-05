import { useEffect, useRef, useState } from 'react'
import { iso } from '../../lib/rpg/calendar'
import { efetivos } from '../../lib/rpg/skills'
import { bonusClasse, type Classe } from '../../lib/rpg/classes'
import { carregarDiretor, carregarRecursos, persistirDiretor } from '../../lib/rpg/diretor/save'
import { contextoEm, sessao, reconciliar, type EstadoDiretor, type Recursos, type Resultado } from '../../lib/rpg/diretor'
import { tick } from '../../lib/rpg/bonds'
import type { PilotLevel } from '../../lib/rpg/pilot'
import type { LearningEvent } from '../../lib/events'

interface Props {
  recursos: Recursos | null
  classe: Classe | null
  minuto: number
  nivel: PilotLevel
  superficie: 'cidade' | 'aventuras' | null
  onBusy: (v: boolean) => void
  onRecursos: (r: Recursos) => void
  onEventos: (e: LearningEvent[]) => void
}

/** Cidade e Diário compartilham a mesma visita. Trocar de superfície não rerrola o dia.
 * Uma aba ocupada com recibos não deixa outra escrever patrimônio velho. */
export function useSessaoDiretor(props: Props) {
  const [estado, setEstado] = useState<EstadoDiretor | null>(null)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const [retry, setRetry] = useState(0)
  const ref = useRef(props); ref.current = props
  const locked = useRef(false), mounted = useRef(false), visitaPendente = useRef(false)
  const dia = iso(new Date(props.minuto * 60_000))
  const skillsDe = (r: Recursos) => efetivos(r.skills, r.inv.items, ref.current.classe ? bonusClasse(ref.current.classe, r.skills) : {})
  const contexto = (r: Recursos) => contextoEm(new Date(ref.current.minuto * 60_000), r, 'de', ref.current.nivel, { skills: skillsDe(r) })

  async function executar(comando?: (w: EstadoDiretor, r: Recursos) => Resultado | null) {
    if (locked.current || !ref.current.recursos) return false
    locked.current = true; setBusy(true); ref.current.onBusy(true); setErro('')
    try {
      const [antes, r0] = await Promise.all([carregarDiretor(), carregarRecursos(ref.current.recursos)])
      const r = { ...r0, bonds: tick(r0.bonds, contexto(r0).dia) }
      const recuperado = reconciliar(antes, r)
      const c = contexto(recuperado)
      let depois = sessao(antes, c, recuperado.bonds.dia)
      if (comando) {
        const resultado = comando(depois, recuperado)
        if (resultado?.ok) {
          depois = resultado.estado
          const novos = reconciliar(depois, r)
          depois = sessao(depois, contexto(novos), novos.bonds.dia)
        } else if (resultado && resultado.ok === false) {
          if (mounted.current) setErro(resultado.motivo)
        }
      }
      // Base original: persistir também o tick civil caso a janela tenha passado da meia-noite.
      // O save central recebe o estado avançado e reconcilia recibos junto dele.
      const salvo = await persistirDiretor(antes, depois, r0, r.bonds)
      if (mounted.current) {
        ref.current.onRecursos(salvo.recursos)
        ref.current.onEventos(salvo.eventos)
        setEstado(salvo.estado)
      }
      return true
    } catch (e) {
      if (mounted.current) setErro('Não foi possível salvar o Diário. Seus recibos já gravados serão recuperados. Tente carregar novamente.')
      console.warn('Diretor de Mundo:', e)
      return false
    } finally {
      locked.current = false
      if (mounted.current) {
        setBusy(false); ref.current.onBusy(false)
        if (visitaPendente.current) { visitaPendente.current = false; setRetry(n => n + 1) }
      }
    }
  }
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; ref.current.onBusy(false) }
  }, [])
  const pronto = !!props.recursos
  // A cada mudança de dia/turno ou entrada na superfície, nunca a cada render do recurso.
  const hora = Math.floor(props.minuto / 60)
  useEffect(() => {
    if (!pronto || !props.superficie) return
    if (locked.current) visitaPendente.current = true
    else void executar()
  }, [dia, hora, retry, pronto, props.superficie])
  return { estado, busy, erro, setErro, executar, contexto, skillsDe, recarregar: () => setRetry(n => n + 1) }
}
export type SessaoDiretor = ReturnType<typeof useSessaoDiretor>
