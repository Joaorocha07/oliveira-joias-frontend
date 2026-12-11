import { supabase } from '@/lib/supabase'

/** O PostgREST do Supabase devolve no máximo 1000 linhas por requisição. */
const PAGINA = 1000

/**
 * Busca todas as linhas de uma consulta, página a página, sem o corte de 1000 linhas do Supabase.
 * `montar(de, ate)` deve devolver a query já com filtros/ordenação e com `.range(de, ate)` aplicado.
 */
export async function buscarTodasPaginas<T>(
  montar: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ data: T[] | null; error: string | null }> {
  const todas: T[] = []
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await montar(de, de + PAGINA - 1)
    if (error) return { data: null, error: error.message }
    const linhas = data ?? []
    todas.push(...linhas)
    if (linhas.length < PAGINA) break
  }
  return { data: todas, error: null }
}

/**
 * Numeração de exibição sequencial e sem lacunas (1..N) por ordem de `numero`, calculada sobre
 * a tabela inteira — não sobre a lista filtrada da tela. Assim o número de cada registro não
 * muda conforme o período selecionado nem quando a tabela passa de 1000 linhas.
 */
export async function buscarNumeracaoSequencial(
  tabela: 'vendas' | 'servicos',
): Promise<{ data: Map<string, number> | null; error: string | null }> {
  const { data, error } = await buscarTodasPaginas<{ id: string; numero: number }>((de, ate) =>
    supabase.from(tabela).select('id, numero').order('numero', { ascending: true }).range(de, ate),
  )
  if (error || !data) return { data: null, error: error ?? 'Erro ao carregar numeração.' }
  return { data: new Map(data.map((r, i) => [r.id, i + 1])), error: null }
}
