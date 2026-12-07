import { supabase } from '@/lib/supabase'
import type { OrigemCliente } from '@/types'

// Catálogo de origens de cliente (origens_cliente). Usado nos campos "Origem do cliente"
// de venda, serviço e lead, e nos relatórios de Leads. Quando a origem é "Outro", o texto
// livre fica em origem_outro de cada tabela — reclassificarOutro() move esses registros
// para uma origem cadastrada. Permissões: .claude/migrations/origens_cliente_cadastro.sql

export const ORIGEM_OUTRO_NOME = 'Outro'
const TABELAS_COM_ORIGEM = ['vendas', 'servicos', 'clientes'] as const
type TabelaComOrigem = typeof TABELAS_COM_ORIGEM[number]

const SEM_PERMISSAO = 'Sem permissão para alterar origens. Rode a migration origens_cliente_cadastro.sql ou peça a um administrador.'

export function normalizarNomeOrigem(nome: string): string {
  return nome.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
}

function limparNome(nome: string): string {
  return nome.trim().replace(/\s+/g, ' ')
}

function mensagemErro(error: { code?: string; message: string }, padrao: string): string {
  if (error.code === '42501') return SEM_PERMISSAO
  if (error.code === '23505') return 'Já existe uma origem com esse nome.'
  return padrao
}

export async function listarOrigens(
  opcoes: { incluirInativas?: boolean } = {},
): Promise<{ data: OrigemCliente[]; error: string | null }> {
  let query = supabase.from('origens_cliente').select('id, nome, ativo, created_at').order('nome')
  if (!opcoes.incluirInativas) query = query.eq('ativo', true)
  const { data, error } = await query
  if (error) return { data: [], error: 'Erro ao carregar origens.' }
  return { data: (data as OrigemCliente[]) ?? [], error: null }
}

export async function criarOrigem(nome: string): Promise<{ data: OrigemCliente | null; error: string | null }> {
  const nomeLimpo = limparNome(nome)
  if (!nomeLimpo) return { data: null, error: 'Informe o nome da origem.' }

  // Se já existe (mesmo nome, ignorando maiúsculas/espaços), reaproveita — reativando se preciso
  const { data: existentes } = await supabase.from('origens_cliente').select('id, nome, ativo, created_at')
  const existente = ((existentes as OrigemCliente[]) ?? [])
    .find((o) => normalizarNomeOrigem(o.nome) === normalizarNomeOrigem(nomeLimpo))
  if (existente) {
    if (existente.ativo) return { data: existente, error: null }
    return alterarStatusOrigem(existente.id, true)
  }

  const { data, error } = await supabase
    .from('origens_cliente')
    .insert({ nome: nomeLimpo, ativo: true })
    .select('id, nome, ativo, created_at')
    .single()
  if (error) return { data: null, error: mensagemErro(error, 'Erro ao cadastrar origem.') }
  return { data: data as OrigemCliente, error: null }
}

export async function renomearOrigem(
  id: string,
  nome: string,
): Promise<{ data: OrigemCliente | null; error: string | null }> {
  const nomeLimpo = limparNome(nome)
  if (!nomeLimpo) return { data: null, error: 'Informe o nome da origem.' }
  const { data, error } = await supabase
    .from('origens_cliente')
    .update({ nome: nomeLimpo })
    .eq('id', id)
    .select('id, nome, ativo, created_at')
    .maybeSingle()
  if (error) return { data: null, error: mensagemErro(error, 'Erro ao renomear origem.') }
  // RLS bloqueando update não gera erro: só não retorna linha
  if (!data) return { data: null, error: SEM_PERMISSAO }
  return { data: data as OrigemCliente, error: null }
}

export async function alterarStatusOrigem(
  id: string,
  ativo: boolean,
): Promise<{ data: OrigemCliente | null; error: string | null }> {
  const { data, error } = await supabase
    .from('origens_cliente')
    .update({ ativo })
    .eq('id', id)
    .select('id, nome, ativo, created_at')
    .maybeSingle()
  if (error) return { data: null, error: mensagemErro(error, 'Erro ao alterar origem.') }
  if (!data) return { data: null, error: SEM_PERMISSAO }
  return { data: data as OrigemCliente, error: null }
}

// ── Registros cadastrados como "Outro" ─────────────────────────────────

export interface GrupoOrigemOutro {
  chave: string               // texto normalizado (agrupa "OLX", "OLX ", "olx")
  texto: string               // forma mais usada, para exibir
  variantes: string[]         // textos exatos gravados no banco
  quantidade: number
  porTabela: Record<TabelaComOrigem, number>
}

async function buscarOutroId(): Promise<string | null> {
  const { data } = await supabase.from('origens_cliente').select('id, nome')
  const outro = ((data as { id: string; nome: string }[]) ?? [])
    .find((o) => normalizarNomeOrigem(o.nome) === normalizarNomeOrigem(ORIGEM_OUTRO_NOME))
  return outro?.id ?? null
}

export async function listarRegistrosOutro(): Promise<{ data: GrupoOrigemOutro[]; error: string | null }> {
  const outroId = await buscarOutroId()
  if (!outroId) return { data: [], error: null }

  const grupos = new Map<string, GrupoOrigemOutro & { contagemTexto: Map<string, number> }>()
  for (const tabela of TABELAS_COM_ORIGEM) {
    const { data, error } = await supabase
      .from(tabela)
      .select('origem_outro')
      .eq('origem_id', outroId)
      .limit(10000)
    if (error) return { data: [], error: 'Erro ao carregar registros com origem "Outro".' }

    for (const row of (data as { origem_outro: string | null }[]) ?? []) {
      const bruto = row.origem_outro ?? ''
      const chave = normalizarNomeOrigem(bruto) || '(sem descrição)'
      const grupo = grupos.get(chave) ?? {
        chave,
        texto: limparNome(bruto) || '(sem descrição)',
        variantes: [],
        quantidade: 0,
        porTabela: { vendas: 0, servicos: 0, clientes: 0 },
        contagemTexto: new Map<string, number>(),
      }
      grupo.quantidade += 1
      grupo.porTabela[tabela] += 1
      if (!grupo.variantes.includes(bruto)) grupo.variantes.push(bruto)
      grupo.contagemTexto.set(limparNome(bruto), (grupo.contagemTexto.get(limparNome(bruto)) ?? 0) + 1)
      grupos.set(chave, grupo)
    }
  }

  const resultado = Array.from(grupos.values()).map(({ contagemTexto, ...grupo }) => {
    const maisUsado = Array.from(contagemTexto.entries()).sort((a, b) => b[1] - a[1])[0]?.[0]
    return { ...grupo, texto: maisUsado || grupo.texto }
  })
  return { data: resultado.sort((a, b) => b.quantidade - a.quantidade), error: null }
}

/**
 * Move os registros "Outro" com os textos informados para uma origem cadastrada
 * (origem_id = destino, origem_outro = null) em vendas, serviços e clientes.
 */
export async function reclassificarOutro(
  variantes: string[],
  origemDestinoId: string,
): Promise<{ data: number; error: string | null }> {
  const outroId = await buscarOutroId()
  if (!outroId) return { data: 0, error: 'Origem "Outro" não encontrada.' }
  if (origemDestinoId === outroId) return { data: 0, error: 'Escolha uma origem diferente de "Outro".' }

  const comTexto = variantes.filter((v) => v !== '')
  const incluiVazio = variantes.includes('')
  let movidos = 0

  for (const tabela of TABELAS_COM_ORIGEM) {
    const consultas = []
    if (comTexto.length > 0) {
      consultas.push(
        supabase.from(tabela)
          .update({ origem_id: origemDestinoId, origem_outro: null })
          .eq('origem_id', outroId)
          .in('origem_outro', comTexto)
          .select('id'),
      )
    }
    if (incluiVazio) {
      consultas.push(
        supabase.from(tabela)
          .update({ origem_id: origemDestinoId, origem_outro: null })
          .eq('origem_id', outroId)
          .or('origem_outro.is.null,origem_outro.eq.')
          .select('id'),
      )
    }
    for (const consulta of consultas) {
      const { data, error } = await consulta
      if (error) {
        return {
          data: movidos,
          error: `Erro ao atualizar ${tabela}${movidos > 0 ? ` (${movidos} registro(s) já foram movidos)` : ''}.`,
        }
      }
      movidos += (data ?? []).length
    }
  }

  return { data: movidos, error: null }
}
