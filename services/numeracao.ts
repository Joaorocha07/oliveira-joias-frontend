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

