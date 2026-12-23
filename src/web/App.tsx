import { useMemo, useState } from 'react'
import { mesValido, segundaDe, semanaDe, semanaValida, somarDias } from '../core/datas.ts'
import type { Campanha, Tarefa } from '../core/tipos.ts'
import { Contexto, useTela, type Abrir, type Base } from './comum.tsx'
import { Fita } from './Fita.tsx'
import { useRota } from './kit/rota.ts'
import { Estado, Icone, Vazio } from './kit/ui.tsx'
import { Campanhas } from './telas/Campanhas.tsx'
import { Datas } from './telas/Datas.tsx'
import { Equipe } from './telas/Equipe.tsx'
import { FormCampanha } from './telas/FormCampanha.tsx'
import { FormTarefa } from './telas/FormTarefa.tsx'
import { Mes } from './telas/Mes.tsx'
import { Relatorio } from './telas/Relatorio.tsx'
import { Semana } from './telas/Semana.tsx'

const TELAS: Record<string, () => React.ReactNode> = { '': Mes, semana: Semana, campanhas: Campanhas, datas: Datas, relatorio: Relatorio, equipe: Equipe }
const MENU = [['', 'Mês'], ['semana', 'Semana'], ['campanhas', 'Campanhas'], ['datas', 'Datas'], ['relatorio', 'Relatório'], ['equipe', 'Equipe']] as const
type Aberto = { n: number; tarefa?: { id?: number; inicial?: Partial<Tarefa> }; campanha?: Partial<Campanha> }

export function App() {
  const { dados: base, ...estado } = useTela<Base>('/api/base')
  const [aberto, setAberto] = useState<Aberto | null>(null)
  const { partes, busca } = useRota()
  const abrir = useMemo<Abrir>(() => {
    const por = (a: Omit<Aberto, 'n'>) => setAberto((x) => ({ n: (x?.n ?? 0) + 1, ...a }))
    return { tarefa: (id) => por({ tarefa: { id } }), novaTarefa: (inicial) => por({ tarefa: { inicial } }), campanha: (c) => por({ campanha: c ?? {} }) }
  }, [])
  const tela = partes[0] ?? ''
  const Tela = TELAS[tela]
  const fechar = () => setAberto(null)
  const semana = partes[1] && semanaValida(partes[1]) ? partes[1] : undefined
  if (!base) return <main className="sozinha"><Estado {...estado}>{null}</Estado></main>

  const atual = base.hoje.slice(0, 7)
  const pedido = semana ? somarDias(segundaDe(semana), 3).slice(0, 7) : busca.get('mes') ?? busca.get('de') ?? atual
  // A fita anda no tempo sem sair da tela; a equipe não tem data própria e volta ao mês.
  const alvo = (mes: string) => {
    if (tela === 'semana' || tela === 'relatorio') return mes === atual ? `/${tela}` : `/${tela}/${semanaDe(`${mes}-04`)}`
    if (tela === 'datas' || tela === 'campanhas') return mes === atual ? `/${tela}` : `/${tela}?de=${mes}`
    return mes === atual ? '/' : `/?mes=${mes}`
  }
  const novaTarefa = () => abrir.novaTarefa({ dia: tela === 'semana' && semana && semana > base.semana ? segundaDe(semana) : base.hoje })
  return (
    <Contexto value={{ base, abrir }}>
      <div className="parede">
        <Fita mes={mesValido(pedido) ? pedido : atual} alvo={alvo} />
        <main className={`tela-${tela || 'mes'}`}>{Tela ? <Tela /> : <Vazio>Página não encontrada</Vazio>}</main>
        <nav className="seletor" aria-label="Principal">
          {MENU.map(([id, rotulo]) => <a key={id} href={`#/${id}`} aria-current={id === tela ? 'page' : undefined}>{rotulo}</a>)}
          <button type="button" aria-label="Nova tarefa" onClick={novaTarefa}><Icone nome="mais" /><span>Tarefa</span></button>
        </nav>
      </div>
      {aberto?.tarefa && <FormTarefa key={aberto.n} {...aberto.tarefa} aoFechar={fechar} />}
      {aberto?.campanha && <FormCampanha key={aberto.n} inicial={aberto.campanha} aoFechar={fechar} />}
    </Contexto>
  )
}
