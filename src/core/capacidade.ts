import { fimDeSemana, type Dia, type Semana } from './datas.ts'
import { aberta, type Situacao } from './tipos.ts'

type Periodo = { inicio: Dia; fim: Dia }
export const ausenteEm = (dia: Dia, ausencias: Periodo[]) => ausencias.some((a) => a.inicio <= dia && dia <= a.fim)
export const trabalha = (dia: Dia, folgas: Set<Dia>, ausencias: Periodo[]) => !fimDeSemana(dia) && !folgas.has(dia) && !ausenteEm(dia, ausencias)

/** A carga semanal vale para cinco dias úteis; feriado e ausência descontam a parte deles. */
export const capacidade = (minutosSemana: number, dias: Dia[], folgas: Set<Dia>, ausencias: Periodo[]) =>
  Math.round((minutosSemana * dias.filter((d) => trabalha(d, folgas, ausencias)).length) / 5)

/** Tarefa feita continua ocupando a semana: o tempo já foi gasto. */
export const carga = (tarefas: { minutos: number; situacao: Situacao }[]) =>
  tarefas.reduce((s, t) => (t.situacao === 'cancelada' ? s : s + t.minutos), 0)

export interface CandidataAlivio { id: number; minutos: number; situacao: Situacao; fixa: boolean; pontos: number; /** Última semana que respeita o prazo; sem ela, qualquer uma serve. */ ate?: Semana }
export interface Adiamento { id: number; semana: Semana; cabe: boolean }

/**
 * Escolhe o que adiar quando a semana passa da capacidade: sai primeiro o que tem menos pontos, e o que
 * saiu sem necessidade volta. Tarefa feita, em andamento, de data fixa ou que estouraria o prazo nunca sai.
 */
export function planejarAlivio(tarefas: CandidataAlivio[], limite: number, proximas: { semana: Semana; carga: number; capacidade: number }[]): Adiamento[] {
  let excesso = carga(tarefas) - limite
  if (excesso <= 0 || !proximas.length) return []
  const saem: CandidataAlivio[] = []
  const moveis = tarefas.filter((t) => aberta(t) && t.situacao !== 'fazendo' && !t.fixa && (!t.ate || t.ate >= proximas[0]!.semana)).sort((a, b) => a.pontos - b.pontos || b.minutos - a.minutos || b.id - a.id)
  for (const t of moveis) {
    if (excesso <= 0) break
    saem.push(t)
    excesso -= t.minutos
  }
  for (const t of [...saem].reverse()) {
    if (excesso + t.minutos <= 0) {
      saem.splice(saem.indexOf(t), 1)
      excesso += t.minutos
    }
  }
  const livres = proximas.map((p) => p.capacidade - p.carga)
  // A de mais pontos escolhe a vaga antes.
  return saem.reverse().map((t) => {
    const achou = livres.findIndex((l, i) => l >= t.minutos && (!t.ate || proximas[i]!.semana <= t.ate))
    const i = Math.max(0, achou)
    livres[i]! -= t.minutos
    return { id: t.id, semana: proximas[i]!.semana, cabe: achou >= 0 }
  })
}
