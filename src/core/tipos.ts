import type { Dia, Semana } from './datas.ts'

export const TIPOS = { arte: 'Arte', texto: 'Texto', video: 'Vídeo', disparo: 'Disparo', anuncio: 'Anúncio', pagina: 'Página' } as const
export const CANAIS = { redes: 'Redes sociais', email: 'E-mail', mensagens: 'Mensagens', site: 'Site', blog: 'Blog', anuncios: 'Anúncios', loja: 'Loja física' } as const
export const SITUACOES = { a_fazer: 'A fazer', fazendo: 'Fazendo', feita: 'Feita', cancelada: 'Cancelada' } as const
export const CORES = ['terra', 'mata', 'uva', 'mar', 'rosa', 'oliva', 'ocre', 'grafite'] as const
export type Tipo = keyof typeof TIPOS
export type Canal = keyof typeof CANAIS
export type Situacao = keyof typeof SITUACOES
export type Cor = (typeof CORES)[number]

export interface Tarefa {
  id: number
  titulo: string
  tipo: Tipo
  canal: Canal
  pessoaId: number | null
  campanhaId: number | null
  dia: Dia
  /** Último dia aceitável. Só pesa na prioridade. */
  prazo: Dia | null
  minutos: number
  impacto: number
  situacao: Situacao
  /** Data fixa não rola: post de Dia das Mães na semana seguinte não serve para nada. */
  fixa: boolean
  nota: string
  feitaEm: Dia | null
  versao: number
  rolagens: number
}
export interface Campanha { id: number; nome: string; objetivo: string; inicio: Dia; fim: Dia; peso: number; cor: Cor; versao: number }
export interface Pessoa { id: number; nome: string; papel: string; minutosSemana: number; ativa: boolean }
export interface Ausencia { id: number; pessoaId: number; inicio: Dia; fim: Dia; motivo: string }
export interface Rolagem { tarefaId: number; deSemana: Semana; paraSemana: Semana; deDia: Dia; paraDia: Dia }

export const aberta = (t: { situacao: Situacao }) => t.situacao === 'a_fazer' || t.situacao === 'fazendo'
