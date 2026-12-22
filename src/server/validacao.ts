import { z } from 'zod'
import { diaValido, mesValido, semanaValida } from '../core/datas.ts'
import { CANAIS, CORES, SITUACOES, TIPOS, type Canal, type Situacao, type Tipo } from '../core/tipos.ts'

const chaves = <T extends string>(o: Record<T, string>) => Object.keys(o) as [T, ...T[]]
const anoAceito = (t: string) => t >= '2000' && t < '2100'
export const zDia = z.string().refine((d) => diaValido(d) && anoAceito(d), 'data inválida')
export const zSemana = z.string().refine((s) => semanaValida(s) && anoAceito(s), 'semana inválida')
export const zMes = z.string().refine((m) => mesValido(m) && anoAceito(m), 'mês inválido')
export const zId = z.coerce.number().int().positive()
const ref = z.number().int().positive()
const versao = z.number().int().positive()

export const zTarefa = z.object({
  titulo: z.string().trim().min(1, 'dê um título').max(120),
  tipo: z.enum(chaves<Tipo>(TIPOS)),
  canal: z.enum(chaves<Canal>(CANAIS)),
  pessoaId: ref.nullable(),
  campanhaId: ref.nullable(),
  dia: zDia,
  prazo: zDia.nullable(),
  minutos: z.number().int().min(15, 'mínimo de 15 minutos').max(2400, 'máximo de 40 horas'),
  impacto: z.number().int().min(1).max(5),
  fixa: z.boolean(),
  nota: z.string().trim().max(2000),
})
export const zTarefaEditada = zTarefa.extend({ versao })
export const zMover = z.object({
  itens: z.array(z.object({ id: ref, versao, dia: zDia, pessoaId: ref.nullable().optional() })).min(1).max(100)
    .refine((l) => new Set(l.map((i) => i.id)).size === l.length, 'tarefa repetida'),
})
export const zSituacao = z.object({ situacao: z.enum(chaves<Situacao>(SITUACOES)), versao })

const periodo = <T extends z.ZodRawShape>(forma: T) => z.object({ ...forma, inicio: zDia, fim: zDia })
  .refine((c) => (c as { fim: string }).fim >= (c as { inicio: string }).inicio, { path: ['fim'], message: 'vem antes do início' })
const campanha = {
  nome: z.string().trim().min(1, 'dê um nome').max(80),
  objetivo: z.string().trim().max(300),
  peso: z.number().int().min(1).max(3),
  cor: z.enum(CORES),
}
export const zCampanha = periodo(campanha)
export const zCampanhaEditada = periodo({ ...campanha, versao, levarTarefas: z.boolean() })
export const zPessoa = z.object({
  nome: z.string().trim().min(1, 'dê um nome').max(60),
  papel: z.string().trim().max(60),
  minutosSemana: z.number().int().min(0).max(3600, 'máximo de 60 horas'),
  ativa: z.boolean(),
})
export const zAusencia = periodo({ motivo: z.string().trim().max(60) })
export const zConfig = z.object({ folgaFacultativo: z.boolean() })
