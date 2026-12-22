import { Hono } from 'hono'
import { z } from 'zod'
import { planejarAlivio } from '../core/capacidade.ts'
import { diaDoInstante, diasDaSemana, distancia, gradeDoMes, segundaDe, semanaDe, somarDias, somarMeses, somarSemanas, type Semana } from '../core/datas.ts'
import { gerarIcs, type Evento } from '../core/ics.ts'
import { marcosEntre } from '../core/marcos.ts'
import { pontuar, porPrioridade } from '../core/prioridade.ts'
import { montarRelatorio, textoDoRelatorio } from '../core/relatorio.ts'
import { diaNaSemana } from '../core/rolagem.ts'
import { CANAIS, TIPOS } from '../core/tipos.ts'
import type { Db } from './db.ts'
import { ErroDeRegra } from './erros.ts'
import { ausencias, campanhas, folgas, lotacoes, pessoa, pessoas, proximasSemanas, rolarAte, tarefas, tarefasDaSemana } from './repositorio.ts'
import { zDia, zId, zMes, zSemana } from './validacao.ts'

export function rotasDePlanejamento(db: Db, relogio: () => Date) {
  const app = new Hono()
  const hoje = () => diaDoInstante(relogio())

  app.get('/calendario', (c) => {
    const mes = zMes.parse(c.req.query('mes') ?? hoje().slice(0, 7))
    const grade = gradeDoMes(mes)
    const inicio = grade[0]!.dias[0]!
    const fim = grade.at(-1)!.dias[6]!
    return c.json({
      hoje: hoje(), mes, grade,
      tarefas: tarefas(db, "t.dia BETWEEN ? AND ? AND t.situacao <> 'cancelada'", inicio, fim),
      campanhas: campanhas(db).filter((x) => x.inicio <= fim && x.fim >= inicio),
      marcos: marcosEntre(inicio, fim),
      folgas: [...folgas(db, inicio, fim)],
      lotacoes: lotacoes(db, grade.map((g) => g.semana)),
    })
  })

  app.get('/semanas/:semana', (c) => {
    const semana = zSemana.parse(c.req.param('semana'))
    const dias = diasDaSemana(semana)
    const atual = semanaDe(hoje())
    const peso = new Map(campanhas(db).map((x) => [x.id, x.peso]))
    const lista = tarefasDaSemana(db, semana)
      .map((t) => ({ ...t, pontos: pontuar(t, peso.get(t.campanhaId ?? 0) ?? 0, hoje()) })).sort(porPrioridade)
    const proximas = proximasSemanas(semana, 4)
    const todas = lotacoes(db, [semana, ...proximas])
    const semExpediente = folgas(db, dias[0]!, somarDias(dias[6]!, 28))
    const alivio = semana < atual ? [] : pessoas(db).flatMap((p) => {
      const minhas = todas.filter((l) => l.pessoaId === p.id)
      const adiar = planejarAlivio(lista.filter((t) => t.pessoaId === p.id).map((t) => ({
        ...t, pontos: t.pontos.total,
        ate: t.prazo === null ? undefined : proximas.findLast((s) => diaNaSemana(t.dia, s, semExpediente) <= t.prazo!) ?? semana,
      })), minhas[0]!.capacidade, minhas.slice(1))
      const excesso = minhas[0]!.carga - minhas[0]!.capacidade
      return excesso > 0 ? [{
        pessoaId: p.id, excesso,
        adiar: adiar.map((a) => {
          const t = lista.find((x) => x.id === a.id)!
          return { ...a, titulo: t.titulo, versao: t.versao, minutos: t.minutos, dia: diaNaSemana(t.dia, a.semana, semExpediente) }
        }),
      }] : []
    })
    return c.json({
      hoje: hoje(), semana, atual, dias, tarefas: lista, alivio, marcos: marcosEntre(dias[0]!, dias[6]!), folgas: [...folgas(db, dias[0]!, dias[6]!)],
      ausencias: ausencias(db).filter((a) => a.inicio <= dias[6]! && a.fim >= dias[0]!), lotacoes: todas.filter((l) => l.semana === semana),
    })
  })

  app.post('/semanas/:semana/fechar', (c) => {
    const semana = zSemana.parse(c.req.param('semana'))
    if (semana !== semanaDe(hoje())) throw new ErroDeRegra(semana < semanaDe(hoje()) ? 'Essa semana já fechou' : 'Essa semana ainda não começou', 409)
    return c.json({ roladas: rolarAte(db, somarSemanas(semana, 1), relogio()).length })
  })

  const relatorio = (semana: Semana) => montarRelatorio(semana, semanaDe(hoje()), tarefasDaSemana(db, semana),
    tarefas(db, 't.id IN (SELECT tarefa_id FROM rolagem WHERE de_semana = ?)', semana))
  app.get('/semanas/:semana/relatorio', (c) => {
    const semana = zSemana.parse(c.req.param('semana'))
    const r = relatorio(semana)
    const gente = pessoas(db)
    return c.json({
      ...r, atual: semanaDe(hoje()), lotacoes: lotacoes(db, [semana]).filter((l) => l.pessoaId !== null),
      texto: textoDoRelatorio(r, (id) => gente.find((p) => p.id === id)?.nome ?? 'sem responsável'),
      serie: Array.from({ length: 8 }, (_, i) => somarSemanas(semana, i - 7)).map((s) => {
        const { conta, minutosPlanejados, minutosFeitos } = s === semana ? r : relatorio(s)
        return { semana: s, conta, minutosPlanejados, minutosFeitos }
      }),
    })
  })

  app.get('/datas', (c) => {
    const mes = zMes.parse(c.req.query('de') ?? hoje().slice(0, 7))
    const fim = somarDias(`${somarMeses(mes, 12)}-01`, -1)
    const todas = campanhas(db)
    return c.json({
      meses: Array.from({ length: 12 }, (_, i) => somarMeses(mes, i)), hoje: hoje(),
      // Cobre a data quem está no ar no dia ou termina até dois dias antes, por causa do prazo de entrega.
      datas: marcosEntre(`${mes}-01`, fim).map((m) => ({ ...m, faltam: distancia(hoje(), m.dia), campanhas: todas.filter((x) => x.inicio <= m.dia && somarDias(x.fim, 2) >= m.dia).map((x) => ({ id: x.id, nome: x.nome, cor: x.cor })) })),
    })
  })

  app.get('/calendario.ics', (c) => {
    const q = z.object({ de: zDia.optional(), ate: zDia.optional(), pessoa: zId.optional(), datas: z.enum(['0', '1']).optional() }).parse(c.req.query())
    const de = q.de ?? segundaDe(semanaDe(hoje()))
    const ate = q.ate ?? somarDias(de, 90)
    if (ate < de) throw new ErroDeRegra('O fim vem antes do início', 400)
    if (distancia(de, ate) > 731) throw new ErroDeRegra('Peça no máximo dois anos', 400)
    const dono = q.pessoa ? pessoa(db, q.pessoa) : undefined
    const gente = new Map(pessoas(db).map((p) => [p.id, p.nome]))
    const nomes = new Map(campanhas(db).map((x) => [x.id, x.nome]))
    const uid = (tipo: string, id: string | number) => `${tipo}-${id}@calendario-marketing.example.com`
    const eventos: Evento[] = [
      ...(dono ? [] : campanhas(db).filter((x) => x.inicio <= ate && x.fim >= de)
        .map((x) => ({ uid: uid('campanha', x.id), inicio: x.inicio, fim: x.fim, titulo: x.nome, descricao: x.objetivo, categorias: ['Campanha'], versao: x.versao }))),
      ...tarefas(db, "t.dia BETWEEN ? AND ? AND t.situacao <> 'cancelada'", de, ate).filter((t) => !dono || t.pessoaId === dono.id).map((t) => ({
        uid: uid('tarefa', t.id), inicio: t.dia, fim: t.dia, titulo: t.situacao === 'feita' ? `✓ ${t.titulo}` : t.titulo, versao: t.versao, provisorio: t.situacao === 'a_fazer',
        categorias: [TIPOS[t.tipo], CANAIS[t.canal]],
        descricao: [t.campanhaId && `Campanha: ${nomes.get(t.campanhaId)}`, t.pessoaId && `Com: ${gente.get(t.pessoaId)}`, t.nota].filter(Boolean).join('\n'),
      })),
      ...(q.datas === '1' ? marcosEntre(de, ate).map((m) => ({ uid: uid('data', `${m.dia}-${m.tipo}`), inicio: m.dia, fim: m.dia, titulo: m.nome, categorias: ['Data'] })) : []),
    ]
    return c.body(gerarIcs(dono ? `Marketing: ${dono.nome}` : 'Marketing', eventos, relogio()), 200, {
      'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="marketing.ics"',
    })
  })
  return app
}
