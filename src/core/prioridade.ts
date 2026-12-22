import { distancia, type Dia } from './datas.ts'

export interface Pontos { total: number; impacto: number; campanha: number; urgencia: number; rolagem: number }

/** De 8 a 100. Impacto vale até 40, urgência até 30, campanha e rolagem até 15 cada. */
export function pontuar(t: { impacto: number; dia: Dia; prazo: Dia | null; rolagens: number }, pesoCampanha: number, hoje: Dia): Pontos {
  const faltam = Math.max(0, distancia(hoje, t.prazo ?? t.dia))
  const p = {
    impacto: t.impacto * 8,
    campanha: pesoCampanha * 5,
    urgencia: Math.max(0, 30 - faltam * 2),
    rolagem: Math.min(3, t.rolagens) * 5,
  }
  return { total: p.impacto + p.campanha + p.urgencia + p.rolagem, ...p }
}

export const porPrioridade = (a: { pontos: Pontos; dia: Dia; id: number }, b: { pontos: Pontos; dia: Dia; id: number }) =>
  b.pontos.total - a.pontos.total || a.dia.localeCompare(b.dia) || a.id - b.id
