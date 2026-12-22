import { semanaValida, somarSemanas } from '../../core/datas.ts'
import { horas, type Desfecho } from '../../core/relatorio.ts'
import { Iniciais, Navegar, Rolou, periodoDaSemana, semanaCurta, useBase, useTela, type DadosRelatorio } from '../comum.tsx'
import { useRota } from '../kit/rota.ts'
import { Botao, Cartao, Estado, Tabela, Topo, tentar } from '../kit/ui.tsx'

const DESFECHOS: [Desfecho, string][] = [['feita', 'Feitas'], ['rolou', 'Rolaram'], ['perdida', 'Perdidas'], ['aberta', 'Em aberto']]
export function Relatorio() {
  const { base, abrir } = useBase()
  const pedida = useRota().partes[1]
  const semana = pedida && semanaValida(pedida) ? pedida : somarSemanas(base.semana, -1)
  const { dados: r, ...estado } = useTela<DadosRelatorio>(`/api/semanas/${semana}/relatorio`)
  const nomeDe = (id: number | null) => base.pessoas.find((p) => p.id === id)?.nome
  const soma = (id: number | null, so?: Desfecho) => r!.itens.filter((i) => i.tarefa.pessoaId === id && (!so || i.desfecho === so)).reduce((s, i) => s + i.tarefa.minutos, 0)
  const maior = Math.max(1, ...(r?.serie.map((s) => Object.values(s.conta).reduce((a, b) => a + b)) ?? []))
  return (
    <>
      <Topo titulo={`Relatório da semana ${Number(semana.slice(6))}`} sub={periodoDaSemana(semana)}>
        <Navegar oQue="Semana" rotulo="Última" anterior={`/relatorio/${somarSemanas(semana, -1)}`} proximo={`/relatorio/${somarSemanas(semana, 1)}`} agora="/relatorio" />
        <Botao disabled={!r} onClick={() => tentar(() => navigator.clipboard.writeText(r!.texto), 'Copiado')}>Copiar texto</Botao>
      </Topo>
      <Estado {...estado}>{r && <>
        <section className="balanco">
          <p><b>{r.conta.feita}</b> de {r.itens.length} feitas</p>
          <div className="tira" role="img" aria-label={DESFECHOS.map(([k, n]) => `${n}: ${r.conta[k]}`).join(', ')}>{DESFECHOS.flatMap(([k]) => r.itens.filter((i) => i.desfecho === k).map((i) => <i key={i.tarefa.id} className={`d-${k}`} style={{ flexGrow: i.tarefa.minutos }} title={`${i.tarefa.titulo}, ${horas(i.tarefa.minutos)}`} />))}</div>
          <dl>{DESFECHOS.filter(([k]) => r.conta[k]).map(([k, n]) => <div key={k}><dt className={`d-${k}`}>{n}</dt><dd>{r.conta[k]}</dd></div>)}<div><dt>Horas</dt><dd>{horas(r.minutosFeitos)} <small>de {horas(r.minutosPlanejados)}</small></dd></div></dl>
        </section>
        <div className="grade g2">
          <Cartao titulo="Tarefas"><div className="desfechos">{DESFECHOS.map(([k, nome]) => {
            const itens = r.itens.filter((i) => i.desfecho === k)
            return itens.length ? <section key={k}><h3 className={`d-${k}`}>{nome}</h3><ul>{itens.map(({ tarefa: t }) => <li key={t.id}><button type="button" onClick={() => abrir.tarefa(t.id)}><Iniciais nome={nomeDe(t.pessoaId)} /><span>{t.titulo}</span><Rolou vezes={t.rolagens} /><small>{horas(t.minutos)}</small></button></li>)}</ul></section> : null
          })}{!r.itens.length && <p className="mudo">Nada planejado</p>}</div></Cartao>
          <div className="coluna">
            <Cartao titulo="Oito semanas">
              <div className="colunas">{r.serie.map((s) => <a key={s.semana} href={`#/relatorio/${s.semana}`} aria-current={s.semana === semana ? 'true' : undefined} aria-label={`Semana ${Number(s.semana.slice(6))}: ${DESFECHOS.map(([k, n]) => `${n.toLowerCase()} ${s.conta[k]}`).join(', ')}`}>
                <span>{[...DESFECHOS].reverse().map(([k]) => s.conta[k] ? <i key={k} className={`d-${k}`} style={{ height: `${(s.conta[k] / maior) * 100}%` }}>{s.conta[k]}</i> : null)}</span>{semanaCurta(s.semana)}</a>)}</div>
            </Cartao>
            <Cartao titulo="Por pessoa"><Tabela linhas={[...r.lotacoes.filter((l) => l.capacidade || soma(l.pessoaId)).map((l) => l.pessoaId), ...(soma(null) ? [null] : [])]} chave={(id) => id ?? 0} colunas={[
              { titulo: 'Pessoa', ver: (id) => nomeDe(id) ?? 'Sem responsável' },
              { titulo: 'Planejado', num: true, ver: (id) => horas(soma(id)) },
              { titulo: 'Feito', num: true, ver: (id) => horas(soma(id, 'feita')) },
              { titulo: 'Capacidade', num: true, ver: (id) => { const l = r.lotacoes.find((x) => x.pessoaId === id); return l ? horas(l.capacidade) : '' } },
            ]} /></Cartao>
          </div>
        </div>
      </>}</Estado>
    </>
  )
}
