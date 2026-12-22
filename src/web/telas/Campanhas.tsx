import { distancia, intervalo, segundaDe, somarDias } from '../../core/datas.ts'
import { horas } from '../../core/relatorio.ts'
import { MESES, diaCurto, semanaCurta, useBase, useTela, type CampanhaContada } from '../comum.tsx'
import { Botao, Estado, Topo, Vazio } from '../kit/ui.tsx'

const SEMANAS = 22
export function Campanhas() {
  const { base, abrir } = useBase()
  const { dados, ...estado } = useTela<CampanhaContada[]>('/api/campanhas')
  const inicio = somarDias(segundaDe(base.semana), -56)
  const total = SEMANAS * 7
  const pct = (n: number) => `${(Math.max(0, Math.min(total, n)) / total) * 100}%`
  const fim = somarDias(inicio, total - 1)
  const meses = intervalo(inicio, fim).filter((d) => d.endsWith('-01'))
  const grupos = [
    { nome: 'No ar', lista: dados?.filter((c) => c.inicio <= base.hoje && c.fim >= base.hoje) ?? [] },
    { nome: 'A seguir', lista: dados?.filter((c) => c.inicio > base.hoje) ?? [] },
    { nome: 'Encerradas', lista: dados?.filter((c) => c.fim < base.hoje).reverse() ?? [] },
  ].filter((g) => g.lista.length)
  return (
    <>
      <Topo titulo="Campanhas"><Botao tipo="primario" onClick={() => abrir.campanha()}>Nova campanha</Botao></Topo>
      <Estado {...estado}>{!grupos.length ? <Vazio>Nenhuma campanha</Vazio> : (
        <section className="linha-tempo"><div className="linha-tempo-dentro">
          <div className="regua"><span /><div>{meses.map((d) => <span key={d} style={{ left: pct(distancia(inicio, d)) }}>{MESES[Number(d.slice(5, 7)) - 1]}</span>)}<b style={{ left: pct(distancia(inicio, base.hoje) + 0.5) }}>{semanaCurta(base.semana)}</b></div></div>
          {grupos.map((g) => <div key={g.nome} className="grupo"><h2>{g.nome}</h2>{g.lista.map((c) => {
            const de = distancia(inicio, c.inicio)
            const ate = distancia(inicio, c.fim) + 1
            const naJanela = ate > 0 && de < total
            const atrasada = c.fim < base.hoje && c.feitas < c.total
            return (
              <button type="button" key={c.id} className="campanha" onClick={() => abrir.campanha(c)}>
                <span className="campanha-nome"><b>{c.nome}</b><small>{c.total ? `${c.feitas} de ${c.total} feitas, ${horas(c.minutosFeitos)} de ${horas(c.minutos)}` : 'Sem tarefas'}{atrasada && <em> · ficou aberta</em>}</small></span>
                <span className="trilho-tempo"><i className="agora" style={{ left: pct(distancia(inicio, base.hoje) + 0.5) }} />
                  {naJanela ? <span className={`barra cor-${c.cor}`} style={{ left: pct(de), width: `calc(${pct(ate)} - ${pct(de)})` }}><i style={{ width: `${c.total ? (c.feitas / c.total) * 100 : 0}%` }} /></span> : null}
                  <small style={ate > total * 0.8 && naJanela ? { right: `calc(100% - ${pct(de)} + 8px)` } : { left: naJanela ? `calc(${pct(ate)} + 8px)` : 8 }}>{diaCurto(c.inicio)} a {diaCurto(c.fim)}</small></span>
              </button>
            )
          })}</div>)}
        </div></section>
      )}</Estado>
    </>
  )
}
