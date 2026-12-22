import { useState } from 'react'
import type { Pessoa } from '../../core/tipos.ts'
import { Iniciais, Medidor, diaCurto, mudou, semanaCurta, useBase, useTela, type DadosEquipe } from '../comum.tsx'
import { api } from '../kit/api.ts'
import { Botao, Campo, Cartao, Dialogo, Estado, Tabela, Topo, tentar } from '../kit/ui.tsx'

const gravar = async (fn: () => Promise<unknown>, ok: string) => { const deu = await tentar(fn, ok); if (deu) void mudou(); return deu }

export function Equipe() {
  const { dados, ...estado } = useTela<DadosEquipe>('/api/equipe')
  const [pessoa, setPessoa] = useState<Pessoa | 'nova' | null>(null)
  const [ausencia, setAusencia] = useState(false)
  const nomeDe = (id: number) => dados?.pessoas.find((p) => p.id === id)?.nome
  return (
    <>
      <Topo titulo="Equipe"><Botao onClick={() => setAusencia(true)}>Nova ausência</Botao><Botao tipo="primario" onClick={() => setPessoa('nova')}>Nova pessoa</Botao></Topo>
      <Estado {...estado}>{dados && <>
        <Cartao titulo="Próximas semanas"><Tabela linhas={dados.pessoas} chave={(p) => p.id} vazio="Ninguém ainda" aoAbrir={setPessoa} colunas={[
          { titulo: 'Pessoa', largura: '210px', ver: (p) => <span className={`pessoa ${p.ativa ? '' : 'inativa'}`}><Iniciais nome={p.nome} /><span>{p.nome}<small>{p.ativa ? p.papel : 'Inativa'}</small></span></span> },
          ...dados.semanas.map((s, i) => ({ titulo: i ? semanaCurta(s) : `${semanaCurta(s)}, atual`, ver: (p: Pessoa) => <Medidor {...dados.lotacoes.find((l) => l.semana === s && l.pessoaId === p.id)!} /> })),
        ]} /></Cartao>
        <div className="grade g2">
          <Cartao titulo="Ausências"><Tabela linhas={dados.ausencias} chave={(a) => a.id} vazio="Nenhuma ausência" colunas={[
            { titulo: 'Pessoa', ver: (a) => nomeDe(a.pessoaId) }, { titulo: 'Período', ver: (a) => <>{diaCurto(a.inicio)} a {diaCurto(a.fim)}<small>{a.motivo}</small></> },
            { titulo: '', num: true, ver: (a) => <Botao pequeno tipo="perigo" aria-label={`Remover ausência de ${nomeDe(a.pessoaId)}`} onClick={() => gravar(() => api(`/api/ausencias/${a.id}`, 'DELETE'), 'Removida')}>Remover</Botao> },
          ]} /></Cartao>
          <Cartao titulo="Expediente"><label className="marcar"><input type="checkbox" checked={dados.config.folgaFacultativo} onChange={(e) => gravar(() => api('/api/config', 'PUT', { folgaFacultativo: e.target.checked }), 'Salvo')} />Folga no Carnaval e em Corpus Christi</label></Cartao>
        </div>
      </>}</Estado>
      {pessoa && <FormPessoa p={pessoa === 'nova' ? undefined : pessoa} aoFechar={() => setPessoa(null)} />}
      {ausencia && <FormAusencia aoFechar={() => setAusencia(false)} />}
    </>
  )
}

function FormPessoa({ p, aoFechar }: { p?: Pessoa; aoFechar: () => void }) {
  const [f, setF] = useState({ nome: p?.nome ?? '', papel: p?.papel ?? '', horas: String((p?.minutosSemana ?? 1200) / 60).replace('.', ','), ativa: p?.ativa ?? true })
  const minutosSemana = Math.round(Number(f.horas.replace(',', '.')) * 60)
  const salvar = async () => {
    const { horas: _, ...resto } = f
    if (await gravar(() => api(p ? `/api/pessoas/${p.id}` : '/api/pessoas', p ? 'PUT' : 'POST', { ...resto, minutosSemana }), 'Salvo')) aoFechar()
  }
  return (
    <Dialogo titulo={p ? p.nome : 'Nova pessoa'} aoFechar={aoFechar} pe={<Botao tipo="primario" disabled={!f.nome.trim() || !f.horas.trim() || !(minutosSemana >= 0)} onClick={salvar}>Salvar</Botao>}>
      <Campo rotulo="Nome">{(i) => <input id={i} maxLength={60} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />}</Campo>
      <div className="grade g-par">
        <Campo rotulo="Função">{(i) => <input id={i} maxLength={60} value={f.papel} onChange={(e) => setF({ ...f, papel: e.target.value })} />}</Campo>
        <Campo rotulo="Horas por semana">{(i) => <input id={i} inputMode="decimal" value={f.horas} onChange={(e) => setF({ ...f, horas: e.target.value })} />}</Campo>
      </div>
      {p && <label className="marcar"><input type="checkbox" checked={f.ativa} onChange={(e) => setF({ ...f, ativa: e.target.checked })} />Ativa</label>}
    </Dialogo>
  )
}

function FormAusencia({ aoFechar }: { aoFechar: () => void }) {
  const { base } = useBase()
  const gente = base.pessoas.filter((p) => p.ativa)
  const [pessoa, setPessoa] = useState(gente[0]?.id)
  const [f, setF] = useState({ inicio: base.hoje, fim: base.hoje, motivo: 'Férias' })
  const salvar = async () => { if (await gravar(() => api(`/api/pessoas/${pessoa}/ausencias`, 'POST', f), 'Salvo')) aoFechar() }
  return (
    <Dialogo titulo="Nova ausência" aoFechar={aoFechar} pe={<Botao tipo="primario" disabled={!pessoa || !f.inicio || !f.fim} onClick={salvar}>Salvar</Botao>}>
      <Campo rotulo="Pessoa">{(i) => <select id={i} value={pessoa} onChange={(e) => setPessoa(Number(e.target.value))}>{gente.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>}</Campo>
      <div className="grade g-par">
        <Campo rotulo="De">{(i) => <input id={i} type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} />}</Campo>
        <Campo rotulo="Até">{(i) => <input id={i} type="date" min={f.inicio} value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} />}</Campo>
      </div>
      <Campo rotulo="Motivo">{(i) => <input id={i} maxLength={60} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} />}</Campo>
    </Dialogo>
  )
}
