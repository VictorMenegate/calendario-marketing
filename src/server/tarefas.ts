import { Hono } from 'hono'
import type { z } from 'zod'
import { ausenteEm } from '../core/capacidade.ts'
import { diaDoInstante, fimDeSemana, segundaDe, semanaDe, type Dia } from '../core/datas.ts'
import { aberta, type Tarefa } from '../core/tipos.ts'
import type { Db } from './db.ts'
import { ErroDeRegra } from './erros.ts'
import { ausencias, campanha, folgas, pessoa, rolarAte, tarefa } from './repositorio.ts'
import { zId, zMover, zSituacao, zTarefa, zTarefaEditada } from './validacao.ts'

export function conferirVersao(atual: number, enviada: number, oQue: string) {
  if (atual !== enviada) throw new ErroDeRegra(`${oQue} mudou enquanto você editava. Os dados foram atualizados, tente de novo.`, 409)
}
export function exigirSemanaAberta(dia: Dia, hoje: Dia) {
  if (dia < segundaDe(semanaDe(hoje))) throw new ErroDeRegra('Essa semana já fechou')
}

/** O que a pessoa deve saber, mas pode ignorar. */
function alertas(db: Db, t: Tarefa): string[] {
  const lista: string[] = []
  if (t.pessoaId && ausenteEm(t.dia, ausencias(db).filter((a) => a.pessoaId === t.pessoaId))) lista.push(`${pessoa(db, t.pessoaId).nome} está fora nesse dia`)
  if (folgas(db, t.dia, t.dia).has(t.dia)) lista.push('O dia é feriado')
  else if (fimDeSemana(t.dia)) lista.push('O dia cai no fim de semana')
  if (t.prazo && t.dia > t.prazo) lista.push('Passou do prazo')
  return lista
}

export function rotasDeTarefas(db: Db, relogio: () => Date) {
  const app = new Hono()
  const hoje = () => diaDoInstante(relogio())

  const conferirVinculos = (t: z.infer<typeof zTarefa>, antes?: Tarefa) => {
    if (t.campanhaId) campanha(db, t.campanhaId)
    if (t.pessoaId && t.pessoaId !== antes?.pessoaId && !pessoa(db, t.pessoaId).ativa) throw new ErroDeRegra('Essa pessoa está inativa')
  }

  app.get('/:id', (c) => {
    const t = tarefa(db, zId.parse(c.req.param('id')))
    return c.json({ ...t, historico: db.all('SELECT de_semana AS deSemana, para_semana AS paraSemana, de_dia AS deDia, para_dia AS paraDia FROM rolagem WHERE tarefa_id = ? ORDER BY de_semana', t.id) })
  })

  app.post('/', async (c) => {
    const t = zTarefa.parse(await c.req.json())
    exigirSemanaAberta(t.dia, hoje())
    conferirVinculos(t)
    const { id } = db.run(`INSERT INTO tarefa (titulo, tipo, canal, pessoa_id, campanha_id, dia, prazo, minutos, impacto, fixa, nota) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      t.titulo, t.tipo, t.canal, t.pessoaId, t.campanhaId, t.dia, t.prazo, t.minutos, t.impacto, t.fixa ? 1 : 0, t.nota)
    const nova = tarefa(db, id)
    return c.json({ tarefa: nova, alertas: alertas(db, nova) }, 201)
  })

  // Uma rota só para arrastar uma tarefa e para adiar várias: ou todas mudam, ou nenhuma.
  app.post('/mover', async (c) => {
    const { itens } = zMover.parse(await c.req.json())
    const movidas = db.tx(() => itens.map((i) => {
      const t = tarefa(db, i.id)
      conferirVersao(t.versao, i.versao, `“${t.titulo}”`)
      if (!aberta(t)) throw new ErroDeRegra(`“${t.titulo}” já foi encerrada`)
      if (i.dia !== t.dia) exigirSemanaAberta(i.dia, hoje())
      const dono = i.pessoaId === undefined ? t.pessoaId : i.pessoaId
      if (dono && dono !== t.pessoaId && !pessoa(db, dono).ativa) throw new ErroDeRegra('Essa pessoa está inativa')
      db.run('UPDATE tarefa SET dia = ?, pessoa_id = ?, versao = versao + 1 WHERE id = ?', i.dia, dono, t.id)
      return tarefa(db, t.id)
    }))
    return c.json({ tarefas: movidas, alertas: [...new Set(movidas.flatMap((t) => alertas(db, t)))] })
  })

  app.put('/:id', async (c) => {
    const id = zId.parse(c.req.param('id'))
    const t = zTarefaEditada.parse(await c.req.json())
    return c.json(db.tx(() => {
      const antes = tarefa(db, id)
      conferirVersao(antes.versao, t.versao, 'A tarefa')
      if (t.dia !== antes.dia) exigirSemanaAberta(t.dia, hoje())
      conferirVinculos(t, antes)
      db.run(`UPDATE tarefa SET titulo = ?, tipo = ?, canal = ?, pessoa_id = ?, campanha_id = ?, dia = ?, prazo = ?, minutos = ?, impacto = ?, fixa = ?, nota = ?, versao = versao + 1 WHERE id = ?`,
        t.titulo, t.tipo, t.canal, t.pessoaId, t.campanhaId, t.dia, t.prazo, t.minutos, t.impacto, t.fixa ? 1 : 0, t.nota, id)
      // Uma data fixa perdida que deixa de ser fixa volta para a semana atual.
      rolarAte(db, semanaDe(hoje()), relogio())
      const depois = tarefa(db, id)
      return { tarefa: depois, alertas: alertas(db, depois) }
    }))
  })

  app.post('/:id/situacao', async (c) => {
    const id = zId.parse(c.req.param('id'))
    const { situacao, versao } = zSituacao.parse(await c.req.json())
    return c.json(db.tx(() => {
      const antes = tarefa(db, id)
      conferirVersao(antes.versao, versao, 'A tarefa')
      if (antes.situacao !== situacao) {
        db.run('UPDATE tarefa SET situacao = ?, feita_em = ?, versao = versao + 1 WHERE id = ?', situacao, situacao === 'feita' ? hoje() : null, id)
        rolarAte(db, semanaDe(hoje()), relogio())
      }
      return { tarefa: tarefa(db, id), alertas: [] }
    }))
  })

  app.delete('/:id', (c) => {
    const t = tarefa(db, zId.parse(c.req.param('id')))
    // Apagar o que já rolou ou foi feito mudaria relatórios fechados.
    if (t.rolagens || t.situacao === 'feita') throw new ErroDeRegra('Tarefa com histórico não se apaga. Cancele.', 409)
    db.run('DELETE FROM tarefa WHERE id = ?', t.id)
    return c.body(null, 204)
  })
  return app
}
