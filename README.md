# Calendário de Marketing

Planejamento semanal de campanhas para uma equipe pequena: o calendário do mês com as campanhas em faixas, quanto cada semana ocupa da capacidade e a rolagem automática do que não foi feito.

**[Abrir no navegador](https://victormenegate.github.io/projetos/calendario-marketing/)**, sem instalar nada. Feito com React, TypeScript, API REST em Node.js, SQL, testes automatizados, Docker e integração contínua.

![Calendário de dezembro em tela cheia, com as campanhas em faixas coloridas, as tarefas de cada dia e a ocupação da equipe por semana e por mês](docs/inicio.png)

A loja, as pessoas e as campanhas são fictícias. Não há integração com rede social, e-mail ou anúncio: o app planeja, não publica.

## O que faz

- **Fita dos meses**: doze meses na lateral, cada um com a parte da capacidade já ocupada. Leva a tela aberta para aquele mês.
- **Mês**: campanhas em faixas, tarefas por dia, feriados e datas comerciais, e a ocupação de cada semana na margem. Filtra por pessoa, tipo e canal. Arraste uma tarefa para remarcar, ou uma faixa para mover a campanha com as tarefas abertas dela.
- **Semana**: quadro de pessoas por dia, com a carga de cada uma e a altura do bloco seguindo as horas. Quem passa da capacidade recebe uma sugestão do que adiar e para quando. A fila ordena por pontos e mostra de onde eles vieram.
- **Rolagem**: o que ficou aberto vai para a semana seguinte e guarda quantas vezes já rolou. Tarefa de data fixa não rola, vira perdida.
- **Campanhas**: as que estão no ar em destaque, e todas em linha do tempo, com o avanço.
- **Datas**: contagem para a próxima data de venda e doze meses de feriados e datas comerciais, com as que ainda não têm campanha.
- **Relatório** da semana, com o que foi feito, rolou ou se perdeu, e texto para copiar.
- **Equipe**: horas por semana, ausências e ocupação das próximas seis semanas.
- **Exportação** em iCalendar (`.ics`), de tudo ou de uma pessoa.

Pelo teclado: foco na tarefa, Espaço pega, setas escolhem o dia (ou a pessoa, no quadro), Enter solta, Esc desiste. Cada passo é anunciado ao leitor de tela.

![Quadro da semana, com uma pessoa acima da capacidade e a sugestão do que adiar](docs/semana.png)

## Como rodar

Precisa de Node 22.18 ou mais novo e pnpm.

```sh
pnpm install
pnpm build
pnpm start      # http://localhost:3000
```

Para desenvolver, `pnpm dev` abre a interface em http://localhost:5173 com a API na porta 3000. O banco é um arquivo SQLite (`app.db`), criado com dados de exemplo na primeira vez.

### Demo no navegador

`pnpm build:demo` gera `dist-demo/`, uma página estática em que a mesma API roda dentro do navegador, sobre SQLite em WebAssembly. Recarregar a página volta aos dados de exemplo.

## Decisões técnicas

**A semana vira sem tarefa agendada.** Todo acesso à API primeiro leva para a semana atual o que ficou aberto antes dela. Se o app passou três semanas desligado, a tarefa ganha três rolagens, uma por semana perdida, como se ele tivesse rodado toda segunda. Repetir não muda nada: quem já chegou não anda, e a chave `(tarefa, semana)` impede contar a mesma semana duas vezes, inclusive quando alguém fecha a semana antes da hora e traz a tarefa de volta. O custo é uma consulta indexada por requisição.

**O relatório lembra do que saiu.** Se olhasse só as tarefas que estão na semana, toda semana passada pareceria perfeita, porque o que falhou já rolou para frente. Ele junta as que ficaram com as que a tabela de rolagem diz que saíram.

**Datas são dias, não instantes.** Tudo trafega como `AAAA-MM-DD` e a conta é feita em UTC, sem horário de verão. O fuso só entra em um lugar, para saber que dia é hoje em São Paulo. A semana é a ISO 8601, com semana 53 e virada de ano, e as datas móveis saem da Páscoa, calculada por algoritmo.

**A sugestão de adiar é gulosa, com uma volta.** Sai primeiro o que tem menos pontos, até caber ou acabar o que pode sair; depois, o que saiu sem necessidade retorna. Ela não procura a combinação ótima, mas é fácil de explicar, e nenhuma tarefa da lista é dispensável. O que é fixo, está em andamento ou estouraria o prazo não entra. Nada muda sem o clique.

**Mover exige a versão que se viu.** Arrastar um cartão que outra pessoa, ou a virada da semana, já mudou devolve conflito em vez de sobrescrever. Em lote, ou todas as tarefas mudam ou nenhuma.

**O `.ics` é escrito à mão.** São poucas regras, mas fáceis de errar: escape de vírgula, ponto e vírgula, barra e quebra; dobra em 75 octetos, não caracteres, sem partir um acento; e fim exclusivo em evento de dia inteiro. Os testes conferem cada uma delas; o arquivo não foi testado em todos os programas de agenda.

O que ele não resolve: a fita consulta o calendário de cada um dos doze meses, o que serve para uma equipe pequena mas pediria uma rota própria com muito mais tarefas. não há login nem permissão, então o `.ics` e a API são abertos a quem alcança o servidor. Não há tarefa recorrente nem dependência entre tarefas. A capacidade supõe cinco dias úteis iguais, e feriado estadual ou municipal não entra. Arrastar é só com mouse: no toque, muda-se o dia dentro da tarefa. Uma tarefa conta na semana em que estava planejada, mesmo se foi feita antes.

## Estrutura

```
src/core/     regras puras: datas, feriados, rolagem, capacidade, prioridade, faixas, relatório e iCalendar
src/server/   esquema, dados de exemplo, repositório, validação e rotas (Hono + SQLite)
src/web/      telas em React
src/demo/     adaptador de banco para o navegador
tests/        regras e API
```

## Testes

`pnpm check` roda tipos, testes e build. `CHROMIUM=/caminho/do/chromium pnpm captura` refaz as imagens de `docs/` e falha se houver erro no console ou rolagem lateral.

## Licença

MIT
