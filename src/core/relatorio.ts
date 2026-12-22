import { segundaDe, somarDias, type Semana } from './datas.ts'
import { aberta, type Tarefa } from './tipos.ts'

export type Desfecho = 'feita' | 'aberta' | 'rolou' | 'perdida'
export interface ItemRelatorio { tarefa: Tarefa; desfecho: Desfecho }
export interface Relatorio {
  semana: Semana
  itens: ItemRelatorio[]
  conta: Record<Desfecho, number>
  minutosPlanejados: number
  minutosFeitos: number
  /** Fração de tarefas feitas; null quando nada estava planejado. */
  aproveitamento: number | null
}

/**
 * O retrato da semana inclui o que saiu dela por rolagem, senão toda semana passada pareceria perfeita.
 * `rolaram` são as tarefas que deixaram esta semana sem terminar, onde quer que estejam hoje.
 */
export function montarRelatorio(semana: Semana, atual: Semana, naSemana: Tarefa[], rolaram: Tarefa[]): Relatorio {
  const itens: ItemRelatorio[] = naSemana.filter((t) => t.situacao !== 'cancelada').map((tarefa) => ({
    tarefa,
    desfecho: !aberta(tarefa) ? 'feita' : semana < atual ? 'perdida' : 'aberta',
  }))
  const presentes = new Set(naSemana.map((t) => t.id))
  for (const tarefa of rolaram) if (!presentes.has(tarefa.id)) itens.push({ tarefa, desfecho: 'rolou' })
  const conta: Record<Desfecho, number> = { feita: 0, aberta: 0, rolou: 0, perdida: 0 }
  let minutosPlanejados = 0
  let minutosFeitos = 0
  for (const { tarefa, desfecho } of itens) {
    conta[desfecho]++
    minutosPlanejados += tarefa.minutos
    if (desfecho === 'feita') minutosFeitos += tarefa.minutos
  }
  return { semana, itens, conta, minutosPlanejados, minutosFeitos, aproveitamento: itens.length ? conta.feita / itens.length : null }
}

export function horas(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

const curto = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`
export function textoDoRelatorio(r: Relatorio, nomeDe: (pessoaId: number | null) => string): string {
  const seg = segundaDe(r.semana)
  const linhas = [`Semana ${Number(r.semana.slice(6))} (${curto(seg)} a ${curto(somarDias(seg, 6))})`,
    `${r.conta.feita} de ${r.itens.length} feitas, ${horas(r.minutosFeitos)} de ${horas(r.minutosPlanejados)}`]
  for (const [desfecho, titulo] of [['feita', 'Feitas'], ['rolou', 'Rolaram'], ['perdida', 'Perdidas'], ['aberta', 'Em aberto']] as const) {
    const lista = r.itens.filter((i) => i.desfecho === desfecho)
    if (lista.length) linhas.push('', `${titulo}:`, ...lista.map((i) => `- ${i.tarefa.titulo} (${nomeDe(i.tarefa.pessoaId)})`))
  }
  return linhas.join('\n')
}
