import { diasDaSemana, segundaDe, somarDias, somarSemanas, type Dia, type Semana } from '../core/datas.ts'
import { capacidade, carga } from '../core/capacidade.ts'
import { folgasEntre } from '../core/marcos.ts'
import { rolar } from '../core/rolagem.ts'
import type { Ausencia, Campanha, Pessoa, Rolagem, Tarefa } from '../core/tipos.ts'
import type { Db, Valor } from './db.ts'
import { ErroDeRegra } from './erros.ts'

type Bruto<T, K extends keyof T> = Omit<T, K> & Record<K, number>

const TAREFA = `SELECT t.id, t.titulo, t.tipo, t.canal, t.pessoa_id AS pessoaId, t.campanha_id AS campanhaId, t.dia, t.prazo, t.minutos,
  t.impacto, t.situacao, t.fixa, t.nota, t.feita_em AS feitaEm, t.versao, (SELECT count(*) FROM rolagem r WHERE r.tarefa_id = t.id) AS rolagens FROM tarefa t`
export const tarefas = (db: Db, onde: string, ...p: Valor[]): Tarefa[] =>
  db.all<Bruto<Tarefa, 'fixa'>>(`${TAREFA} WHERE ${onde} ORDER BY t.dia, t.impacto DESC, t.id`, ...p).map((t) => ({ ...t, fixa: !!t.fixa }))
export function tarefa(db: Db, id: number): Tarefa {
  const t = tarefas(db, 't.id = ?', id)[0]
  if (!t) throw new ErroDeRegra('Tarefa não encontrada', 404)
  return t
}
export const tarefasDaSemana = (db: Db, s: Semana) => tarefas(db, 't.dia BETWEEN ? AND ?', segundaDe(s), somarDias(segundaDe(s), 6))

export const campanhas = (db: Db) => db.all<Campanha>('SELECT * FROM campanha ORDER BY inicio, id')
export function campanha(db: Db, id: number): Campanha {
  const c = db.get<Campanha>('SELECT * FROM campanha WHERE id = ?', id)
  if (!c) throw new ErroDeRegra('Campanha não encontrada', 404)
  return c
}
export const pessoas = (db: Db): Pessoa[] =>
  db.all<Bruto<Pessoa, 'ativa'>>('SELECT id, nome, papel, minutos_semana AS minutosSemana, ativa FROM pessoa ORDER BY ativa DESC, nome').map((p) => ({ ...p, ativa: !!p.ativa }))
export function pessoa(db: Db, id: number): Pessoa {
  const p = pessoas(db).find((x) => x.id === id)
  if (!p) throw new ErroDeRegra('Pessoa não encontrada', 404)
  return p
}
export const ausencias = (db: Db) => db.all<Ausencia>('SELECT id, pessoa_id AS pessoaId, inicio, fim, motivo FROM ausencia ORDER BY inicio, id')
export const folgaNoFacultativo = (db: Db) => !!db.get<{ f: number }>('SELECT folga_facultativo AS f FROM config WHERE id = 1')?.f
export const folgas = (db: Db, inicio: Dia, fim: Dia) => folgasEntre(inicio, fim, folgaNoFacultativo(db))

export interface Lotacao { semana: Semana; pessoaId: number | null; carga: number; capacidade: number }
/** Carga e capacidade de cada pessoa em cada semana. `pessoaId` nulo soma o que está sem responsável. */
export function lotacoes(db: Db, semanas: Semana[]): Lotacao[] {
  if (!semanas.length) return []
  const inicio = segundaDe(semanas[0]!)
  const fim = somarDias(segundaDe(semanas.at(-1)!), 6)
  const semExpediente = folgas(db, inicio, fim)
  const fora = ausencias(db)
  const gente = pessoas(db)
  const todas = tarefas(db, 't.dia BETWEEN ? AND ?', inicio, fim)
  return semanas.flatMap((semana) => {
    const dias = diasDaSemana(semana)
    const daSemana = todas.filter((t) => t.dia >= dias[0]! && t.dia <= dias[6]!)
    return [
      ...gente.map((p) => ({
        semana, pessoaId: p.id, carga: carga(daSemana.filter((t) => t.pessoaId === p.id)),
        capacidade: p.ativa ? capacidade(p.minutosSemana, dias, semExpediente, fora.filter((a) => a.pessoaId === p.id)) : 0,
      })),
      { semana, pessoaId: null, carga: carga(daSemana.filter((t) => t.pessoaId === null)), capacidade: 0 },
    ]
  })
}

/**
 * Leva para a semana `ate` tudo que ficou aberto antes dela. Pode rodar quantas vezes for: quem já chegou
 * não anda de novo, e a chave (tarefa, semana) impede contar a mesma semana duas vezes.
 */
export function rolarAte(db: Db, ate: Semana, agora: Date): Rolagem[] {
  const limite = segundaDe(ate)
  return db.tx(() => {
    const pendentes = tarefas(db, "t.situacao IN ('a_fazer', 'fazendo') AND t.fixa = 0 AND t.dia < ?", limite)
    if (!pendentes.length) return []
    const semExpediente = folgas(db, pendentes[0]!.dia, somarDias(limite, 6))
    const passos = pendentes.flatMap((t) => rolar(t, ate, semExpediente))
    for (const p of passos) {
      db.run('INSERT OR IGNORE INTO rolagem (tarefa_id, de_semana, para_semana, de_dia, para_dia, em) VALUES (?, ?, ?, ?, ?, ?)',
        p.tarefaId, p.deSemana, p.paraSemana, p.deDia, p.paraDia, agora.toISOString())
      db.run('UPDATE tarefa SET dia = ?, versao = versao + 1 WHERE id = ?', p.paraDia, p.tarefaId)
    }
    return passos
  })
}

export const proximasSemanas = (s: Semana, n: number) => Array.from({ length: n }, (_, i) => somarSemanas(s, i + 1))
