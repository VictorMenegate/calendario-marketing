import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { diaDaSemana, segundaDe, somarDias, type Dia, type Semana } from '../core/datas.ts'
import type { Marco } from '../core/marcos.ts'
import type { Pontos } from '../core/prioridade.ts'
import { horas, type Relatorio } from '../core/relatorio.ts'
import type { Ausencia, Campanha, Cor, Pessoa, Rolagem, Tarefa } from '../core/tipos.ts'
import { api, useDados } from './kit/api.ts'
import { Icone, avisar } from './kit/ui.tsx'

export interface Lotacao { semana: Semana; pessoaId: number | null; carga: number; capacidade: number }
export interface Base { hoje: Dia; semana: Semana; pessoas: Pessoa[]; campanhas: Campanha[]; config: { folgaFacultativo: boolean } }
export interface DadosMes { hoje: Dia; mes: string; grade: { semana: Semana; dias: Dia[] }[]; tarefas: Tarefa[]; campanhas: Campanha[]; marcos: Marco[]; folgas: Dia[]; lotacoes: Lotacao[] }
export type TarefaPontuada = Tarefa & { pontos: Pontos }
export interface Alivio { pessoaId: number; excesso: number; adiar: { id: number; versao: number; titulo: string; minutos: number; semana: Semana; dia: Dia; cabe: boolean }[] }
export interface DadosSemana { hoje: Dia; semana: Semana; atual: Semana; dias: Dia[]; tarefas: TarefaPontuada[]; alivio: Alivio[]; marcos: Marco[]; folgas: Dia[]; ausencias: Ausencia[]; lotacoes: Lotacao[] }
export interface DadosRelatorio extends Relatorio { atual: Semana; texto: string; lotacoes: Lotacao[]; serie: (Pick<Relatorio, 'semana' | 'conta' | 'minutosPlanejados' | 'minutosFeitos'>)[] }
export type CampanhaContada = Campanha & { total: number; feitas: number; minutos: number; minutosFeitos: number; proxima: Dia | null }
export type TarefaAberta = Tarefa & { historico: Rolagem[] }
export interface DadosDatas { meses: string[]; hoje: Dia; datas: (Marco & { faltam: number; campanhas: { id: number; nome: string; cor: Cor }[] })[] }
export interface DadosEquipe { semanas: Semana[]; pessoas: Pessoa[]; ausencias: Ausencia[]; lotacoes: Lotacao[]; config: { folgaFacultativo: boolean } }

/** Quem está na tela se inscreve; toda gravação chama `mudou` e cada um busca de novo. */
const ouvintes = new Set<() => Promise<void>>()
export const aoMudar = (f: () => Promise<void>) => { ouvintes.add(f); return () => { ouvintes.delete(f) } }
export const mudou = () => Promise.all([...ouvintes].map((f) => f()))
/** Como useDados, mas acompanha as gravações e mantém o conteúdo anterior enquanto troca de mês ou semana. */
export function useTela<T>(url: string) {
  const { recarregar, ...r } = useDados<T>(url)
  const ultimo = useRef<T | undefined>(undefined)
  if (r.dados) ultimo.current = r.dados
  useEffect(() => aoMudar(recarregar), [recarregar])
  const dados = r.dados ?? ultimo.current
  return { dados, erro: r.erro, carregando: !dados && !r.erro }
}

export interface Abrir {
  tarefa: (id: number) => void
  novaTarefa: (inicial?: Partial<Tarefa>) => void
  campanha: (c?: Partial<Campanha>) => void
}
export const Contexto = createContext<{ base: Base; abrir: Abrir }>(null!)
export const useBase = () => useContext(Contexto)

export async function mover(itens: { id: number; versao: number; dia: Dia; pessoaId?: number | null }[], ok: string) {
  try {
    const r = await api<{ alertas: string[] }>('/api/tarefas/mover', 'POST', { itens })
    avisar(r.alertas.length ? `${ok}. ${r.alertas.join('. ')}.` : ok, r.alertas.length ? 'aviso' : 'bom')
  } catch (e) {
    avisar((e as Error).message, 'ruim')
  }
  await mudou()
}

export const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const DIAS_LONGOS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
export const nomeDoMes = (dia: string) => MESES[Number(dia.slice(5, 7)) - 1]!
export const numeroDoDia = (dia: Dia) => Number(dia.slice(8))
export const diaCurto = (dia: Dia) => `${dia.slice(8)}/${dia.slice(5, 7)}`
export const diaDoMes = (dia: Dia) => `${numeroDoDia(dia)} ${nomeDoMes(dia).slice(0, 3)}`
export const diaSemana = (dia: Dia) => DIAS[diaDaSemana(dia) - 1]!
export const diaLongo = (dia: Dia) => `${DIAS_LONGOS[diaDaSemana(dia) - 1]}, ${numeroDoDia(dia)} de ${nomeDoMes(dia)}`
export const semanaCurta = (s: Semana) => `S${Number(s.slice(6))}`
export function periodoDaSemana(s: Semana) {
  const a = segundaDe(s)
  const b = somarDias(a, 6)
  return a.slice(5, 7) === b.slice(5, 7) ? `${numeroDoDia(a)} a ${numeroDoDia(b)} de ${nomeDoMes(b)} de ${b.slice(0, 4)}` : `${numeroDoDia(a)} de ${nomeDoMes(a)} a ${numeroDoDia(b)} de ${nomeDoMes(b)} de ${b.slice(0, 4)}`
}

export const Iniciais = ({ nome }: { nome?: string }) => (
  <span className={`iniciais ${nome ? '' : 'ninguem'}`} title={nome ?? 'Sem responsável'}>{nome ? nome.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('') : '?'}</span>
)
export const Rolou = ({ vezes }: { vezes: number }) => (vezes ? <span className={`rolou ${vezes >= 3 ? 'muito' : ''}`} title={`Rolou ${vezes} ${vezes === 1 ? 'vez' : 'vezes'}`}><Icone nome="rolou" tam={10} />{vezes}</span> : null)

/** Preto até a capacidade, vermelho no que passa dela. */
export function Medidor({ carga, capacidade }: { carga: number; capacidade: number }) {
  const cheio = Math.max(carga, capacidade, 1)
  return (
    <div className={`medidor ${carga > capacidade ? 'passou' : ''}`}>
      <div><i style={{ width: `${(Math.min(carga, capacidade) / cheio) * 100}%` }} /><i style={{ width: `${(Math.max(0, carga - capacidade) / cheio) * 100}%` }} /></div>
      <span><b>{horas(carga)}</b> de {horas(capacidade)}</span>
    </div>
  )
}

/** Setas para navegar entre períodos. */
export function Navegar(p: { anterior: string; proximo: string; agora: string; rotulo: string; oQue: string }) {
  return (
    <nav className="navegar" aria-label={p.oQue}>
      <a className="btn" href={`#${p.anterior}`} aria-label={`${p.oQue} anterior`}><Icone nome="esquerda" /></a>
      <a className="btn" href={`#${p.agora}`}>{p.rotulo}</a>
      <a className="btn" href={`#${p.proximo}`} aria-label={`Próximo: ${p.oQue.toLowerCase()}`}><Icone nome="direita" /></a>
    </nav>
  )
}

export function useAoVivo() {
  const [texto, setTexto] = useState('')
  const falar = useCallback((t: string) => setTexto(t), [])
  return { falar, regiao: <div className="so-leitor" aria-live="assertive">{texto}</div> }
}
