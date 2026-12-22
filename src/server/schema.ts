import { CANAIS, CORES, SITUACOES, TIPOS } from '../core/tipos.ts'
import type { Db } from './db.ts'

const lista = (valores: readonly string[]) => valores.map((v) => `'${v}'`).join(',')

export function criarTabelas(db: Db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      folga_facultativo INTEGER NOT NULL DEFAULT 0 CHECK (folga_facultativo IN (0, 1))
    );
    CREATE TABLE IF NOT EXISTS pessoa (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL UNIQUE,
      papel TEXT NOT NULL DEFAULT '',
      minutos_semana INTEGER NOT NULL CHECK (minutos_semana BETWEEN 0 AND 3600),
      ativa INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0, 1))
    );
    CREATE TABLE IF NOT EXISTS ausencia (
      id INTEGER PRIMARY KEY,
      pessoa_id INTEGER NOT NULL REFERENCES pessoa(id),
      inicio TEXT NOT NULL,
      fim TEXT NOT NULL CHECK (fim >= inicio),
      motivo TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS ausencia_pessoa ON ausencia (pessoa_id, inicio);
    CREATE TABLE IF NOT EXISTS campanha (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      objetivo TEXT NOT NULL DEFAULT '',
      inicio TEXT NOT NULL,
      fim TEXT NOT NULL CHECK (fim >= inicio),
      peso INTEGER NOT NULL CHECK (peso BETWEEN 1 AND 3),
      cor TEXT NOT NULL CHECK (cor IN (${lista(CORES)})),
      versao INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS campanha_periodo ON campanha (inicio, fim);
    CREATE TABLE IF NOT EXISTS tarefa (
      id INTEGER PRIMARY KEY,
      titulo TEXT NOT NULL,
      tipo TEXT NOT NULL CHECK (tipo IN (${lista(Object.keys(TIPOS))})),
      canal TEXT NOT NULL CHECK (canal IN (${lista(Object.keys(CANAIS))})),
      pessoa_id INTEGER REFERENCES pessoa(id),
      campanha_id INTEGER REFERENCES campanha(id),
      dia TEXT NOT NULL,
      prazo TEXT,
      minutos INTEGER NOT NULL CHECK (minutos BETWEEN 15 AND 2400),
      impacto INTEGER NOT NULL CHECK (impacto BETWEEN 1 AND 5),
      situacao TEXT NOT NULL DEFAULT 'a_fazer' CHECK (situacao IN (${lista(Object.keys(SITUACOES))})),
      fixa INTEGER NOT NULL DEFAULT 0 CHECK (fixa IN (0, 1)),
      nota TEXT NOT NULL DEFAULT '',
      feita_em TEXT CHECK ((situacao = 'feita') = (feita_em IS NOT NULL)),
      versao INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS tarefa_dia ON tarefa (dia);
    CREATE INDEX IF NOT EXISTS tarefa_situacao ON tarefa (situacao, dia);
    CREATE INDEX IF NOT EXISTS tarefa_campanha ON tarefa (campanha_id);
    -- A chave é o que impede contar duas vezes a mesma semana perdida.
    CREATE TABLE IF NOT EXISTS rolagem (
      tarefa_id INTEGER NOT NULL REFERENCES tarefa(id) ON DELETE CASCADE,
      de_semana TEXT NOT NULL,
      para_semana TEXT NOT NULL,
      de_dia TEXT NOT NULL,
      para_dia TEXT NOT NULL,
      em TEXT NOT NULL,
      PRIMARY KEY (tarefa_id, de_semana)
    ) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS rolagem_semana ON rolagem (de_semana);
  `)
}

export { semear } from './semente.ts'
