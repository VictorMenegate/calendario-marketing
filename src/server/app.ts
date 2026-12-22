import { Hono } from 'hono'
import { diaDoInstante, distancia, segundaDe, semanaDe, somarDias } from '../core/datas.ts'
import type { Db } from './db.ts'
import { ErroDeRegra, tratarErros } from './erros.ts'
import { rotasDePlanejamento } from './planejamento.ts'
import { ausencias, campanha, campanhas, folgaNoFacultativo, lotacoes, pessoa, pessoas, proximasSemanas, rolarAte, tarefas } from './repositorio.ts'
import { conferirVersao, rotasDeTarefas } from './tarefas.ts'
import { zAusencia, zCampanha, zCampanhaEditada, zConfig, zId, zPessoa } from './validacao.ts'

export function createApp(db: Db, relogio: () => Date = () => new Date()) {
  const app = new Hono()
  tratarErros(app)
  const hoje = () => diaDoInstante(relogio())

  // A virada da semana não depende de tarefa agendada: o primeiro acesso depois dela rola o que ficou.
  app.use('/api/*', async (_c, next) => { rolarAte(db, semanaDe(hoje()), relogio()); await next() })

  app.get('/api/base', (c) => c.json({
    hoje: hoje(), semana: semanaDe(hoje()), pessoas: pessoas(db), campanhas: campanhas(db), config: { folgaFacultativo: folgaNoFacultativo(db) },
  }))
  app.route('/api/tarefas', rotasDeTarefas(db, relogio))
  app.route('/api', rotasDePlanejamento(db, relogio))

  app.get('/api/campanhas', (c) => {
    const contas = new Map(db.all<{ id: number }>(`SELECT campanha_id AS id, count(*) AS total, sum(situacao = 'feita') AS feitas, sum(minutos) AS minutos,
      sum(CASE WHEN situacao = 'feita' THEN minutos ELSE 0 END) AS minutosFeitos, min(CASE WHEN situacao <> 'feita' THEN dia END) AS proxima
      FROM tarefa WHERE situacao <> 'cancelada' AND campanha_id IS NOT NULL GROUP BY campanha_id`).map((x) => [x.id, x]))
    return c.json(campanhas(db).map((x) => ({ total: 0, feitas: 0, minutos: 0, minutosFeitos: 0, proxima: null, ...contas.get(x.id), ...x })))
  })
  app.post('/api/campanhas', async (c) => {
    const x = zCampanha.parse(await c.req.json())
    return c.json(campanha(db, db.run('INSERT INTO campanha (nome, objetivo, inicio, fim, peso, cor) VALUES (?, ?, ?, ?, ?, ?)', x.nome, x.objetivo, x.inicio, x.fim, x.peso, x.cor).id), 201)
  })
  app.put('/api/campanhas/:id', async (c) => {
    const id = zId.parse(c.req.param('id'))
    const x = zCampanhaEditada.parse(await c.req.json())
    return c.json(db.tx(() => {
      const antes = campanha(db, id)
      conferirVersao(antes.versao, x.versao, 'A campanha')
      const passo = distancia(antes.inicio, x.inicio)
      let movidas = 0
      if (x.levarTarefas && passo) {
        const limite = segundaDe(semanaDe(hoje()))
        for (const t of tarefas(db, "t.campanha_id = ? AND t.situacao IN ('a_fazer', 'fazendo')", id)) {
          const dia = somarDias(t.dia, passo)
          if (dia < limite) throw new ErroDeRegra(`“${t.titulo}” cairia numa semana já fechada`)
          db.run('UPDATE tarefa SET dia = ?, prazo = ?, versao = versao + 1 WHERE id = ?', dia, t.prazo && somarDias(t.prazo, passo), t.id)
          movidas++
        }
      }
      db.run('UPDATE campanha SET nome = ?, objetivo = ?, inicio = ?, fim = ?, peso = ?, cor = ?, versao = versao + 1 WHERE id = ?', x.nome, x.objetivo, x.inicio, x.fim, x.peso, x.cor, id)
      return { campanha: campanha(db, id), movidas }
    }))
  })
  app.delete('/api/campanhas/:id', (c) => {
    const { id } = campanha(db, zId.parse(c.req.param('id')))
    if (db.get('SELECT 1 FROM tarefa WHERE campanha_id = ?', id)) throw new ErroDeRegra('A campanha tem tarefas', 409)
    db.run('DELETE FROM campanha WHERE id = ?', id)
    return c.body(null, 204)
  })

  app.get('/api/equipe', (c) => {
    const semanas = [semanaDe(hoje()), ...proximasSemanas(semanaDe(hoje()), 5)]
    return c.json({ semanas, pessoas: pessoas(db), ausencias: ausencias(db).filter((a) => a.fim >= hoje()), lotacoes: lotacoes(db, semanas), config: { folgaFacultativo: folgaNoFacultativo(db) } })
  })
  const nomeLivre = (nome: string, id = 0) => {
    if (db.get('SELECT 1 FROM pessoa WHERE nome = ? AND id <> ?', nome, id)) throw new ErroDeRegra('Já existe alguém com esse nome', 409)
  }
  app.post('/api/pessoas', async (c) => {
    const p = zPessoa.parse(await c.req.json())
    nomeLivre(p.nome)
    return c.json(pessoa(db, db.run('INSERT INTO pessoa (nome, papel, minutos_semana, ativa) VALUES (?, ?, ?, ?)', p.nome, p.papel, p.minutosSemana, p.ativa ? 1 : 0).id), 201)
  })
  app.put('/api/pessoas/:id', async (c) => {
    const { id } = pessoa(db, zId.parse(c.req.param('id')))
    const p = zPessoa.parse(await c.req.json())
    nomeLivre(p.nome, id)
    const abertas = tarefas(db, "t.pessoa_id = ? AND t.situacao IN ('a_fazer', 'fazendo')", id).length
    if (!p.ativa && abertas) throw new ErroDeRegra(`${p.nome} ainda tem ${abertas} ${abertas === 1 ? 'tarefa aberta' : 'tarefas abertas'}`, 409)
    db.run('UPDATE pessoa SET nome = ?, papel = ?, minutos_semana = ?, ativa = ? WHERE id = ?', p.nome, p.papel, p.minutosSemana, p.ativa ? 1 : 0, id)
    return c.json(pessoa(db, id))
  })
  app.post('/api/pessoas/:id/ausencias', async (c) => {
    const { id } = pessoa(db, zId.parse(c.req.param('id')))
    const a = zAusencia.parse(await c.req.json())
    if (db.get('SELECT 1 FROM ausencia WHERE pessoa_id = ? AND inicio <= ? AND fim >= ?', id, a.fim, a.inicio)) throw new ErroDeRegra('Já há ausência nesse período', 409)
    return c.json({ id: db.run('INSERT INTO ausencia (pessoa_id, inicio, fim, motivo) VALUES (?, ?, ?, ?)', id, a.inicio, a.fim, a.motivo).id }, 201)
  })
  app.delete('/api/ausencias/:id', (c) => {
    if (!db.run('DELETE FROM ausencia WHERE id = ?', zId.parse(c.req.param('id'))).mudou) throw new ErroDeRegra('Ausência não encontrada', 404)
    return c.body(null, 204)
  })
  app.put('/api/config', async (c) => {
    const { folgaFacultativo } = zConfig.parse(await c.req.json())
    db.run('INSERT INTO config (id, folga_facultativo) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET folga_facultativo = excluded.folga_facultativo', folgaFacultativo ? 1 : 0)
    return c.json({ folgaFacultativo })
  })
  return app
}
