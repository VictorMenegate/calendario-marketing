import { useMemo, useState } from 'react'
import type { Campanha, Tarefa } from '../core/tipos.ts'
import { Contexto, useTela, type Abrir, type Base } from './comum.tsx'
import { useRota } from './kit/rota.ts'
import { Casca, Estado, Vazio } from './kit/ui.tsx'
import { Campanhas } from './telas/Campanhas.tsx'
import { Datas } from './telas/Datas.tsx'
import { Equipe } from './telas/Equipe.tsx'
import { FormCampanha } from './telas/FormCampanha.tsx'
import { FormTarefa } from './telas/FormTarefa.tsx'
import { Mes } from './telas/Mes.tsx'
import { Relatorio } from './telas/Relatorio.tsx'
import { Semana } from './telas/Semana.tsx'

const TELAS: Record<string, () => React.ReactNode> = { '': Mes, semana: Semana, campanhas: Campanhas, datas: Datas, relatorio: Relatorio, equipe: Equipe }
const MENU = [['/', 'Mês'], ['/semana', 'Semana'], ['/campanhas', 'Campanhas'], ['/datas', 'Datas'], ['/relatorio', 'Relatório'], ['/equipe', 'Equipe']] as const
type Aberto = { n: number; tarefa?: { id?: number; inicial?: Partial<Tarefa> }; campanha?: Partial<Campanha> }

export function App() {
  const { dados: base, ...estado } = useTela<Base>('/api/base')
  const [aberto, setAberto] = useState<Aberto | null>(null)
  const { partes } = useRota()
  const abrir = useMemo<Abrir>(() => {
    const por = (a: Omit<Aberto, 'n'>) => setAberto((x) => ({ n: (x?.n ?? 0) + 1, ...a }))
    return { tarefa: (id) => por({ tarefa: { id } }), novaTarefa: (inicial) => por({ tarefa: { inicial } }), campanha: (c) => por({ campanha: c ?? {} }) }
  }, [])
  const Tela = TELAS[partes[0] ?? '']
  const fechar = () => setAberto(null)
  return (
    <Casca nome="Calendário de Marketing" itens={MENU.map(([para, rotulo]) => ({ para, rotulo }))} rodape="Avenca Plantas">
      <Estado {...estado}>{base && (
        <Contexto value={{ base, abrir }}>
          {Tela ? <Tela /> : <Vazio>Página não encontrada</Vazio>}
          {aberto?.tarefa && <FormTarefa key={aberto.n} {...aberto.tarefa} aoFechar={fechar} />}
          {aberto?.campanha && <FormCampanha key={aberto.n} inicial={aberto.campanha} aoFechar={fechar} />}
        </Contexto>
      )}</Estado>
    </Casca>
  )
}
