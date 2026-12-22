import { diaDoInstante, distancia, fimDeSemana, segundaDe, semanaDe, somarDias, type Dia } from '../core/datas.ts'
import { folgasEntre, marcosEntre } from '../core/marcos.ts'
import { diaNaSemana } from '../core/rolagem.ts'
import type { Canal, Cor, Tipo } from '../core/tipos.ts'
import type { Db } from './db.ts'

/** Sorteio repetível (mulberry32): a mesma semente gera sempre os mesmos dados. */
function sorteio(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const LIVIA = 1, CAIO = 2, RUTE = 3, DAVI = 4, NOEMI = 5
const PESSOAS: [string, string, number][] = [
  ['Lívia Prado', 'Conteúdo', 20], ['Caio Menezes', 'Design', 24], ['Rute Alencar', 'Anúncios', 16], ['Davi Sampaio', 'Vídeo', 14], ['Noemi Couto', 'Site', 14],
]
/** título, tipo, canal, pessoa, dias a partir da segunda atual, horas, impacto, opção */
type Linha = [string, Tipo, Canal, number | null, number, number, number, ('fixa' | 'parada' | 'perdida')?]
interface Modelo { nome: string; objetivo: string; de: number; ate: number; peso: number; cor: Cor; tarefas: Linha[] }
const CAMPANHAS: Modelo[] = [
  { nome: 'Guia de vasos', objetivo: 'Ensinar a escolher o vaso pelo tamanho da raiz.', de: -54, ate: -31, peso: 2, cor: 'ocre', tarefas: [
    ['Fotografar vasos por tamanho', 'arte', 'site', CAIO, -54, 6, 3], ['Texto do guia', 'texto', 'blog', LIVIA, -52, 5, 4], ['Página do guia', 'pagina', 'site', NOEMI, -47, 6, 4],
    ['Vídeo: trocar de vaso', 'video', 'redes', DAVI, -45, 7, 4], ['Anúncio do guia', 'anuncio', 'anuncios', RUTE, -44, 3, 3], ['Boletim do guia', 'disparo', 'email', LIVIA, -40, 2, 4, 'fixa'],
  ] },
  { nome: 'Clube da folha', objetivo: 'Primeiras cem assinaturas do clube mensal.', de: -40, ate: -10, peso: 3, cor: 'uva', tarefas: [
    ['Página de assinatura', 'pagina', 'site', NOEMI, -39, 8, 5], ['Selo do clube', 'arte', 'loja', CAIO, -37, 4, 3], ['Vídeo: a caixa do mês', 'video', 'redes', DAVI, -33, 8, 5],
    ['Sequência de boas-vindas', 'texto', 'email', LIVIA, -31, 5, 5], ['Anúncio do clube', 'anuncio', 'anuncios', RUTE, -30, 4, 4], ['Convite para clientes antigos', 'disparo', 'mensagens', RUTE, -26, 2, 5, 'fixa'],
    ['Depoimentos de assinantes', 'texto', 'site', LIVIA, -18, 3, 3], ['Lembrete de última chamada', 'disparo', 'email', LIVIA, -12, 1, 4, 'perdida'],
  ] },
  { nome: 'Semana das suculentas', objetivo: 'Girar o estoque de suculentas pequenas.', de: -21, ate: -8, peso: 2, cor: 'mata', tarefas: [
    ['Etiquetas da vitrine', 'arte', 'loja', CAIO, -21, 4, 3], ['Coleção de suculentas no site', 'pagina', 'site', NOEMI, -20, 5, 4], ['Vídeo: rega por gotejo', 'video', 'redes', DAVI, -18, 6, 4],
    ['Anúncio das suculentas', 'anuncio', 'anuncios', RUTE, -17, 3, 4], ['Aviso de reposição', 'disparo', 'mensagens', LIVIA, -13, 1, 3, 'fixa'], ['Resumo de resultados', 'texto', 'site', RUTE, -10, 2, 2],
  ] },
  { nome: 'Rega certa', objetivo: 'Série que reduz troca de planta por excesso de água.', de: -12, ate: 18, peso: 2, cor: 'mar', tarefas: [
    ['Roteiro da série', 'texto', 'redes', LIVIA, -12, 4, 4], ['Tabela de rega para imprimir', 'arte', 'blog', CAIO, -10, 5, 4], ['Gravar episódio 1', 'video', 'redes', DAVI, -7, 6, 4],
    ['Página da série', 'pagina', 'site', NOEMI, -4, 5, 3], ['Legendar episódio 1', 'video', 'redes', DAVI, -3, 2, 3, 'parada'], ['Gravar episódio 2', 'video', 'redes', DAVI, 1, 6, 4],
    ['Perguntas de clientes', 'texto', 'blog', LIVIA, 3, 3, 3], ['Capa dos episódios', 'arte', 'redes', CAIO, 2, 4, 3], ['Gravar episódio 3', 'video', 'redes', DAVI, 9, 6, 4], ['Compilado da série', 'video', 'site', DAVI, 17, 4, 3],
  ] },
  { nome: 'Frete leve', objetivo: 'Frete reduzido em mudas até o fim da quinzena.', de: -5, ate: 6, peso: 3, cor: 'terra', tarefas: [
    ['Regra do frete no carrinho', 'pagina', 'site', NOEMI, -5, 4, 5], ['Faixa do topo do site', 'arte', 'site', CAIO, -4, 3, 4], ['Anúncio do frete', 'anuncio', 'anuncios', RUTE, 0, 4, 5],
    ['Avisar carrinhos abandonados', 'disparo', 'mensagens', RUTE, 2, 2, 5], ['Última chamada do frete', 'disparo', 'email', LIVIA, 3, 2, 5, 'fixa'], ['Peças para a vitrine', 'arte', 'loja', CAIO, 1, 8, 2],
    ['Medir custo por pedido', 'anuncio', 'anuncios', RUTE, -11, 3, 3, 'parada'],
  ] },
  { nome: 'Varanda pequena', objetivo: 'Lançar os kits para varanda de apartamento.', de: 7, ate: 25, peso: 3, cor: 'oliva', tarefas: [
    ['Fotos dos kits', 'arte', 'site', CAIO, 3, 7, 5], ['Página dos kits', 'pagina', 'site', NOEMI, 4, 6, 5], ['Texto dos kits', 'texto', 'site', LIVIA, 1, 5, 4], ['Vídeo: montar em 10 minutos', 'video', 'redes', DAVI, 8, 7, 5],
    ['Anúncio dos kits', 'anuncio', 'anuncios', RUTE, 8, 5, 5], ['Lançamento por e-mail', 'disparo', 'email', LIVIA, 9, 2, 5, 'fixa'], ['Visita a três varandas', 'video', 'blog', DAVI, 15, 6, 3],
    ['Expositor da loja', 'arte', 'loja', CAIO, 10, 6, 3], ['Enquete de tamanhos', 'texto', 'redes', LIVIA, 14, 2, 2], ['Segunda leva de anúncios', 'anuncio', 'anuncios', RUTE, 16, 4, 4],
  ] },
  { nome: 'Troca de mudas', objetivo: 'Encontro na loja com troca entre clientes.', de: 21, ate: 33, peso: 1, cor: 'rosa', tarefas: [
    ['Cartaz do encontro', 'arte', 'loja', CAIO, 17, 5, 3], ['Inscrição no site', 'pagina', 'site', NOEMI, 18, 5, 4], ['Convite do encontro', 'disparo', 'mensagens', LIVIA, 22, 2, 4, 'fixa'],
    ['Cobertura do encontro', 'video', 'redes', DAVI, 31, 6, 3], ['Regras da troca', 'texto', 'loja', null, 21, 2, 3],
  ] },
]
const ARTIGOS = ['luz de janela', 'adubo caseiro', 'folha amarela', 'poda de inverno', 'terra ou substrato', 'plantas de sombra', 'pragas comuns', 'horta na cozinha', 'como transportar mudas',
  'samambaia cheia', 'viagem sem perder a planta', 'raiz aparente', 'vaso autoirrigável', 'orquídea depois da flor', 'plantas para banheiro']
const BOLETINS = ['novidades', 'cuidados do mês', 'mais vendidas', 'achados da estufa', 'perguntas da semana']

/** Dados fictícios. Só entra com o banco vazio. */
export function semear(db: Db, agora: Date = new Date()) {
  if (db.get('SELECT 1 FROM pessoa LIMIT 1')) return
  const hoje = diaDoInstante(agora)
  const segunda = segundaDe(semanaDe(hoje))
  const folgas = folgasEntre(somarDias(segunda, -100), somarDias(segunda, 200), false)
  const sorte = sorteio(41)
  const util = (dia: Dia) => {
    let d = diaNaSemana(dia, semanaDe(dia), folgas)
    while (fimDeSemana(d) || folgas.has(d)) d = somarDias(d, -1)
    return d
  }

  const criar = ([titulo, tipo, canal, pessoa, dias, horas, impacto, opcao]: Linha, campanha: number | null) => {
    const dia = util(somarDias(segunda, dias))
    const passada = dia < segunda
    const aberta = opcao === 'parada' || opcao === 'perdida' || dia >= hoje
    const situacao = !aberta ? 'feita' : dia === hoje && sorte() < 0.5 ? 'fazendo' : 'a_fazer'
    const fixa = opcao === 'fixa' || opcao === 'perdida'
    // Parte do histórico só saiu na semana seguinte. As “paradas” ficam atrasadas de propósito: a API as rola no primeiro acesso.
    const atrasou = !aberta && passada && !fixa && distancia(dia, segunda) > 7 && sorte() < 0.24
    const semana = semanaDe(dia)
    const depois = diaNaSemana(dia, semanaDe(somarDias(dia, 7)), folgas)
    const final = atrasou ? depois : dia
    const { id } = db.run(`INSERT INTO tarefa (titulo, tipo, canal, pessoa_id, campanha_id, dia, prazo, minutos, impacto, situacao, fixa, nota, feita_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      titulo, tipo, canal, pessoa, campanha, final, impacto >= 5 && !fixa ? somarDias(final, 4) : null, horas * 60, impacto, situacao, fixa ? 1 : 0, '', situacao === 'feita' ? final : null)
    if (atrasou) db.run('INSERT INTO rolagem (tarefa_id, de_semana, para_semana, de_dia, para_dia, em) VALUES (?, ?, ?, ?, ?, ?)', id, semana, semanaDe(depois), dia, depois, `${segundaDe(semanaDe(depois))}T12:00:00.000Z`)
  }

  db.tx(() => {
    db.run('INSERT INTO config (id, folga_facultativo) VALUES (1, 0)')
    for (const [nome, papel, horas] of PESSOAS) db.run('INSERT INTO pessoa (nome, papel, minutos_semana) VALUES (?, ?, ?)', nome, papel, horas * 60)
    db.run('INSERT INTO ausencia (pessoa_id, inicio, fim, motivo) VALUES (?, ?, ?, ?)', NOEMI, somarDias(segunda, 7), somarDias(segunda, 9), 'Folga')
    db.run('INSERT INTO ausencia (pessoa_id, inicio, fim, motivo) VALUES (?, ?, ?, ?)', LIVIA, somarDias(segunda, 28), somarDias(segunda, 39), 'Férias')
    const criarCampanha = (nome: string, objetivo: string, inicio: Dia, fim: Dia, peso: number, cor: Cor) =>
      db.run('INSERT INTO campanha (nome, objetivo, inicio, fim, peso, cor) VALUES (?, ?, ?, ?, ?, ?)', nome, objetivo, inicio, fim, peso, cor).id
    for (const m of CAMPANHAS) {
      const id = criarCampanha(m.nome, m.objetivo, somarDias(segunda, m.de), somarDias(segunda, m.ate), m.peso, m.cor)
      for (const t of m.tarefas) criar(t, id)
    }
    // A próxima data comercial com tempo de sobra ganha uma campanha.
    const data = marcosEntre(somarDias(hoje, 45), somarDias(hoje, 400)).find((m) => m.tipo === 'comercial')!
    const id = criarCampanha(data.nome, `Presentes e cartões para ${data.nome}.`, somarDias(data.dia, -20), data.dia, 3, 'grafite')
    const base = distancia(segunda, data.dia)
    criar(['Escolher os presentes', 'texto', 'loja', LIVIA, base - 25, 3, 4], id)
    criar(['Cartão para acompanhar', 'arte', 'loja', CAIO, base - 22, 5, 4], id)
    criar(['Página de presentes', 'pagina', 'site', NOEMI, base - 18, 6, 5], id)
    criar(['Anúncio de presentes', 'anuncio', 'anuncios', RUTE, base - 14, 4, 5], id)
    for (let w = -9; w <= 5; w++) {
      criar([`Posts: ${ARTIGOS[(w + 13) % 15]}`, 'arte', 'redes', CAIO, w * 7, 5, 3], null)
      criar(['Revisar anúncios', 'anuncio', 'anuncios', RUTE, w * 7 + 1, 3, 3, 'fixa'], null)
      criar([`Artigo: ${ARTIGOS[w + 9]}`, 'texto', 'blog', LIVIA, w * 7 + 2, 4, 3], null)
      criar([`Boletim: ${BOLETINS[(w + 9) % 5]}`, 'disparo', 'email', LIVIA, w * 7 + 3, 2, 4, 'fixa'], null)
      if (w % 2) criar(['Corrigir fichas de planta', 'pagina', 'site', NOEMI, w * 7 + 2, 4, 2], null)
    }
  })
}
