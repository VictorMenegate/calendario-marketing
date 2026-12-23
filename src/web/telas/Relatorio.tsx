import { semanaValida, somarSemanas } from '../../core/datas.ts'
import { horas, type Desfecho } from '../../core/relatorio.ts'
import { Iniciais, Navegar, Rolou, periodoDaSemana, semanaCurta, useBase, useTela, type DadosRelatorio } from '../comum.tsx'
import { useRota } from '../kit/rota.ts'
import { Botao, Estado, Icone, Topo, Vazio, tentar } from '../kit/ui.tsx'

const DESFECHOS: [Desfecho, string][] = [['feita', 'Feitas'], ['rolou', 'Rolaram'], ['perdida', 'Perdidas'], ['aberta', 'Em aberto']]
const UMA: Record<Desfecho, string> = { feita: 'feita', rolou: 'rolou', perdida: 'perdida', aberta: 'em aberto' }
export function Relatorio() {
  const { base, abrir } = useBase()
  const pedida = useRota().partes[1]
  const semana = pedida && semanaValida(pedida) ? pedida : somarSemanas(base.semana, -1)
  const { dados: r, ...estado } = useTela<DadosRelatorio>(`/api/semanas/${semana}/relatorio`)
  const nomeDe = (id: number | null) => base.pessoas.find((p) => p.id === id)?.nome
  const soma = (id: number | null, so?: Desfecho) => r!.itens.filter((i) => i.tarefa.pessoaId === id && (!so || i.desfecho === so)).reduce((s, i) => s + i.tarefa.minutos, 0)
  const gente = r ? [...r.lotacoes.filter((l) => l.capacidade || soma(l.pessoaId)).map((l) => l.pessoaId), ...(soma(null) ? [null] : [])] : []
  const maior = Math.max(1, ...(r?.serie.map((s) => Object.values(s.conta).reduce((a, b) => a + b)) ?? []))
  return (
    <>
      <Topo titulo={`Relatório S${Number(semana.slice(6))}`} sub={periodoDaSemana(semana)}>
        <Navegar oQue="Semana" rotulo="Última" anterior={`/relatorio/${somarSemanas(semana, -1)}`} proximo={`/relatorio/${somarSemanas(semana, 1)}`} agora="/relatorio" />
        <Botao disabled={!r} onClick={() => tentar(() => navigator.clipboard.writeText(r!.texto), 'Copiado')}><Icone nome="copiar" />Copiar</Botao>
      </Topo>
      <Estado {...estado}>{r && <>
        {r.itens.length ? <section className="balanco" aria-label="Resultado">{DESFECHOS.map(([k, nome]) => {
          const itens = r.itens.filter((i) => i.desfecho === k)
          const minutos = itens.reduce((s, i) => s + i.tarefa.minutos, 0)
          return itens.length ? (
            <div key={k} className={`d-${k}`} style={{ flexGrow: minutos }}><div>
              <div className="placar"><strong>{itens.length}</strong>{k === 'feita' && <span><b>{horas(minutos)}</b>de {horas(r.minutosPlanejados)}</span>}</div><p><b>{itens.length === 1 ? UMA[k] : nome.toLowerCase()}</b><span>{horas(minutos)}</span></p>
              <span className="tira" aria-hidden="true">{itens.map((i) => <i key={i.tarefa.id} style={{ flexGrow: i.tarefa.minutos }} title={`${i.tarefa.titulo}, ${horas(i.tarefa.minutos)}`} />)}</span>
            </div></div>) : null
        })}</section> : <Vazio>Nada planejado</Vazio>}
        <div className="apuracao">
          <div className="desfechos">{DESFECHOS.map(([k, nome]) => {
            const itens = r.itens.filter((i) => i.desfecho === k)
            return itens.length ? <section key={k}><h2 className={`d-${k}`}>{nome}</h2><ul>{itens.map(({ tarefa: t }) => <li key={t.id}><button type="button" onClick={() => abrir.tarefa(t.id)}><span>{t.titulo}</span><Rolou vezes={t.rolagens} /><Iniciais nome={nomeDe(t.pessoaId)} /><small>{horas(t.minutos)}</small></button></li>)}</ul></section> : null
          })}</div>
          <aside>
            <section><h2>Oito semanas</h2>
              <div className="colunas">{r.serie.map((s) => <a key={s.semana} href={`#/relatorio/${s.semana}`} aria-current={s.semana === semana ? 'true' : undefined} aria-label={`Semana ${Number(s.semana.slice(6))}: ${DESFECHOS.map(([k, n]) => `${n.toLowerCase()} ${s.conta[k]}`).join(', ')}`}>
                <span>{[...DESFECHOS].reverse().map(([k]) => s.conta[k] ? <i key={k} className={`d-${k}`} style={{ height: `${(s.conta[k] / maior) * 100}%` }}>{s.conta[k]}</i> : null)}</span>{semanaCurta(s.semana)}</a>)}</div></section>
            {gente.length > 0 && <section><h2>Feito por pessoa</h2><ul className="por-pessoa">{gente.map((id) => {
              const l = r.lotacoes.find((x) => x.pessoaId === id)
              const topo = Math.max(l?.capacidade ?? 0, soma(id), 1)
              return <li key={id ?? 0}><b>{nomeDe(id) ?? 'Sem responsável'}</b><div><i style={{ width: `${(soma(id) / topo) * 100}%` }} /><i style={{ width: `${(soma(id, 'feita') / topo) * 100}%` }} /></div><span><b>{horas(soma(id, 'feita'))}</b> de {horas(soma(id))}{l && <small>cabem {horas(l.capacidade)}</small>}</span></li>
            })}</ul></section>}
          </aside>
        </div>
      </>}</Estado>
    </>
  )
}
