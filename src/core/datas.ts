/** Datas civis como texto AAAA-MM-DD. A conta é feita em UTC, então horário de verão não desloca dia nenhum. */
export type Dia = string
/** Semana ISO 8601, no formato AAAA-Www. Ordena corretamente como texto. */
export type Semana = string

const DIA_MS = 86_400_000
const paraMs = (dia: Dia) => Date.parse(`${dia}T00:00:00Z`)
const deMs = (ms: number): Dia => new Date(ms).toISOString().slice(0, 10)

export function diaValido(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false
  const ms = paraMs(texto)
  return !Number.isNaN(ms) && deMs(ms) === texto
}
export const montarDia = (ano: number, mes: number, dia: number): Dia =>
  `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
export const somarDias = (dia: Dia, n: number): Dia => deMs(paraMs(dia) + n * DIA_MS)
/** Quantos dias de `a` até `b`; negativo se `b` vem antes. */
export const distancia = (a: Dia, b: Dia) => Math.round((paraMs(b) - paraMs(a)) / DIA_MS)
/** 1 é segunda, 7 é domingo. */
export const diaDaSemana = (dia: Dia) => new Date(paraMs(dia)).getUTCDay() || 7
export const fimDeSemana = (dia: Dia) => diaDaSemana(dia) > 5

/** A semana pertence ao ano em que cai a quinta-feira dela. */
export function semanaDe(dia: Dia): Semana {
  const quinta = somarDias(dia, 4 - diaDaSemana(dia))
  const ano = Number(quinta.slice(0, 4))
  const n = Math.floor(distancia(montarDia(ano, 1, 1), quinta) / 7) + 1
  return `${quinta.slice(0, 4)}-W${String(n).padStart(2, '0')}`
}
export function segundaDe(semana: Semana): Dia {
  const quatro = `${semana.slice(0, 4)}-01-04` // 4 de janeiro está sempre na semana 1
  return somarDias(quatro, 1 - diaDaSemana(quatro) + (Number(semana.slice(6)) - 1) * 7)
}
export const semanaValida = (texto: string) => /^\d{4}-W\d{2}$/.test(texto) && semanaDe(segundaDe(texto)) === texto
export const somarSemanas = (semana: Semana, n: number): Semana => semanaDe(somarDias(segundaDe(semana), n * 7))
export const diasDaSemana = (semana: Semana): Dia[] => intervalo(segundaDe(semana), somarDias(segundaDe(semana), 6))

export function intervalo(inicio: Dia, fim: Dia): Dia[] {
  return Array.from({ length: Math.max(0, distancia(inicio, fim) + 1) }, (_, i) => somarDias(inicio, i))
}

export const mesValido = (texto: string) => /^\d{4}-\d{2}$/.test(texto) && diaValido(`${texto}-01`)
export function somarMeses(mes: string, n: number): string {
  const total = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5)) - 1 + n
  return montarDia(Math.floor(total / 12), (total % 12) + 1, 1).slice(0, 7)
}
/** Semanas inteiras, de segunda a domingo, que cobrem o mês. */
export function gradeDoMes(mes: string): { semana: Semana; dias: Dia[] }[] {
  const ultimo = somarDias(`${somarMeses(mes, 1)}-01`, -1)
  const grade = []
  for (let s = semanaDe(`${mes}-01`); segundaDe(s) <= ultimo; s = somarSemanas(s, 1)) grade.push({ semana: s, dias: diasDaSemana(s) })
  return grade
}

/** O dia civil de um instante no fuso da equipe: às 22h de São Paulo o UTC já virou. */
export function diaDoInstante(agora: Date, fuso = 'America/Sao_Paulo'): Dia {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(agora).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}`
}
