import { diasDaSemana, distancia, fimDeSemana, segundaDe, semanaDe, somarDias, somarSemanas, type Dia, type Semana } from './datas.ts'
import { aberta, type Rolagem, type Situacao } from './tipos.ts'

/** Mesmo dia da semana. Se for folga, o próximo dia útil daquela semana; sem nenhum depois, o último antes. */
export function diaNaSemana(dia: Dia, semana: Semana, folgas: Set<Dia>): Dia {
  const alvo = somarDias(dia, distancia(segundaDe(semanaDe(dia)), segundaDe(semana)))
  if (!folgas.has(alvo)) return alvo
  const uteis = diasDaSemana(semana).filter((d) => !fimDeSemana(d) && !folgas.has(d))
  return uteis.find((d) => d > alvo) ?? uteis.at(-1) ?? alvo
}

export const deveRolar = (t: { situacao: Situacao; fixa: boolean; dia: Dia }, ate: Semana) => aberta(t) && !t.fixa && semanaDe(t.dia) < ate

/**
 * Leva a tarefa até a semana `ate`, um passo por semana perdida. Se o app ficou três semanas
 * desligado, são três rolagens, como se ele tivesse rodado toda segunda. Chegando lá, devolve lista vazia.
 */
export function rolar(t: { id: number; situacao: Situacao; fixa: boolean; dia: Dia }, ate: Semana, folgas: Set<Dia>): Rolagem[] {
  if (!deveRolar(t, ate)) return []
  const passos: Rolagem[] = []
  let deDia = t.dia
  for (let s = semanaDe(t.dia); s < ate; s = somarSemanas(s, 1)) {
    const paraSemana = somarSemanas(s, 1)
    // Parte sempre do dia original, para um feriado no caminho não mudar o dia da semana para sempre.
    const paraDia = diaNaSemana(t.dia, paraSemana, folgas)
    passos.push({ tarefaId: t.id, deSemana: s, paraSemana, deDia, paraDia })
    deDia = paraDia
  }
  return passos
}
