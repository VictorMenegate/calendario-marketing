import { useEffect, useRef } from 'react'
import { distancia, intervalo, mesValido, segundaDe, semanaDe, somarDias } from '../../core/datas.ts'
import { horas } from '../../core/relatorio.ts'
import { diaDoMes, maiuscula, nomeDoMes, semanaCurta, useBase, useTela, type CampanhaContada } from '../comum.tsx'
import { useRota } from '../kit/rota.ts'
import { Botao, Estado, Icone, Topo, Vazio } from '../kit/ui.tsx'

const SEMANAS = 22
/** Pixels de um dia na largura mínima; abaixo disso o nome sai de dentro da faixa. */
const PX_DIA = 6.4
const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

export function Campanhas() {
  const { base, abrir } = useBase()
  const { dados, ...estado } = useTela<CampanhaContada[]>('/api/campanhas')
  const de = useRota().busca.get('de')
  const inicio = de && mesValido(de) ? segundaDe(semanaDe(`${de}-01`)) : somarDias(segundaDe(base.semana), -56)
  const total = SEMANAS * 7
  const pct = (n: number) => `${(Math.max(0, Math.min(total, n)) / total) * 100}%`
  const meses = intervalo(inicio, somarDias(inicio, total - 1)).filter((d, i) => d.endsWith('-01') || (i === 0 && Number(d.slice(8)) < 16))
  const agora = distancia(inicio, base.hoje) + 0.5
  const noAr = dados?.filter((c) => c.inicio <= base.hoje && c.fim >= base.hoje) ?? []
  const proxima = dados?.find((c) => c.inicio > base.hoje)
  const cartazes = noAr.length ? noAr : proxima ? [proxima] : []
  const rolo = useRef<HTMLDivElement>(null)
  const pronto = !!dados
  useEffect(() => {
    const r = rolo.current
    if (r) r.scrollLeft = Math.max(0, (agora / total) * r.scrollWidth - 70)
  }, [pronto, agora])
  return (
    <>
      <Topo titulo="Campanhas"><Botao tipo="primario" onClick={() => abrir.campanha()}>Nova campanha</Botao></Topo>
      <Estado {...estado}>{!dados?.length ? <Vazio>Nenhuma campanha</Vazio> : <>
        <section className="cartazes" aria-label={noAr.length ? 'No ar' : 'A seguir'}>{cartazes.map((c) => (
          <button type="button" key={c.id} className={`cartaz cor-${c.cor}`} style={{ flexGrow: 1 + c.peso }} onClick={() => abrir.campanha(c)}>
            <span className="cartaz-alto"><span>{diaDoMes(c.inicio)} a {diaDoMes(c.fim)}</span><b>{c.inicio > base.hoje ? `Começa em ${dias(distancia(base.hoje, c.inicio))}` : c.fim === base.hoje ? 'Último dia' : `Faltam ${dias(distancia(base.hoje, c.fim))}`}</b></span>
            <strong>{c.nome}</strong>
            <span className="cartaz-pe"><span className="passos" aria-hidden="true">{Array.from({ length: c.total }, (_, i) => <i key={i} className={i < c.feitas ? 'feito' : ''} />)}</span>
              <span>{c.total ? `${c.feitas} de ${c.total} feitas, ${horas(c.minutosFeitos)} de ${horas(c.minutos)}` : 'Sem tarefas'}</span></span>
          </button>))}</section>
        <section className="linha-tempo" ref={rolo} aria-label="Linha do tempo"><div className="linha-tempo-dentro">
          <div className="regua">{meses.map((d) => <span key={d} style={{ left: pct(distancia(inicio, d)) }}>{maiuscula(nomeDoMes(d))}</span>)}</div>
          {agora > 0 && agora < total && <i className="risco-hoje" style={{ left: pct(agora) }}><b>{semanaCurta(base.semana)}</b></i>}
          {dados.map((c) => {
            const a = distancia(inicio, c.inicio)
            const b = distancia(inicio, c.fim) + 1
            const naJanela = b > 0 && a < total
            const dentro = (Math.min(total, b) - Math.max(0, a)) * PX_DIA > c.nome.length * 9 + 24
            const aEsquerda = naJanela && b > total * 0.76
            return (
              <button type="button" key={c.id} className={`campanha ${c.fim < base.hoje ? 'encerrada' : ''}`} onClick={() => abrir.campanha(c)}>
                {naJanela && <span className={`barra cor-${c.cor}`} style={{ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` }}>{dentro && <b>{c.nome}</b>}<i style={{ width: `${c.total ? (c.feitas / c.total) * 100 : 0}%` }} /></span>}
                <span className="legenda-barra" style={aEsquerda ? { right: `calc(100% - ${pct(a)} + 10px)` } : { left: naJanela ? `calc(${pct(b)} + 10px)` : b <= 0 ? 12 : undefined, right: a >= total ? 12 : undefined }}>
                  {!(naJanela && dentro) && <b>{c.nome}</b>} {naJanela ? <>{c.feitas}/{c.total}</> : <>{b <= 0 && <Icone nome="esquerda" tam={10} />} {diaDoMes(c.inicio)} a {diaDoMes(c.fim)} {b > 0 && <Icone nome="direita" tam={10} />}</>}
                  {c.fim < base.hoje && c.feitas < c.total && <em>ficou aberta</em>}</span>
              </button>
            )
          })}
        </div></section>
      </>}</Estado>
    </>
  )
}
