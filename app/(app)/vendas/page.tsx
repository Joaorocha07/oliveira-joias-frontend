'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { Plus, ShoppingCart, Pencil, Trash2 } from 'lucide-react'
import { useAlert } from '@/hooks/use-alert'
import { useAuth } from '@/context/auth-context'
import { supabase } from '@/lib/supabase'
import {
  PageHeader, Card, Badge, Button, SearchInput, Select, Spinner,
  EmptyState, ActionMenu, PeriodFilter, getPeriodRange, type PeriodPreset,
  Pagination,
} from '@/components/ui'
import { usePagination } from '@/hooks/use-pagination'
import { ModalNovaVenda } from '@/components/modals/modal-nova-venda'
import { ModalEditarVenda } from '@/components/modals/modal-editar-venda'
import { ModalConfirmarExclusaoVenda } from '@/components/modals/modal-confirmar-exclusao-venda'
import { DrawerDetalheVenda } from '@/components/vendas/drawer-detalhe-venda'
import { deleteVenda, previewDeleteVenda } from '@/services/vendas'
import { buscarTodasPaginas } from '@/services/numeracao'
import type { DeleteVendaPreview } from '@/services/vendas'
import {
  formatMoney, formatDate, formatDateTime, vendaStatusVariant,
  VENDA_STATUS_LABEL, FORMA_PAGAMENTO_LABEL, analisarLucroVenda,
} from '@/utils'
import type { Venda, VendaTipo, VendaStatus, VendaCusto, ClienteResumo, ProfileResumo, OrigemCliente } from '@/types'
import { correspondeBusca } from '@/utils/search'

export type VendaRow = Omit<Venda, 'cliente' | 'vendedor' | 'origem' | 'itens'> & {
  tipo: VendaTipo
  cliente?: ClienteResumo | null
  vendedor?: ProfileResumo | null
  origem?: Pick<OrigemCliente, 'id' | 'nome'> | null
  itens?: {
    id: string
    produto_id: string
    variacao_id: string | null
    nome_produto: string
    descricao: string | null
    quantidade: number
    preco_unitario: number
    custo_unitario: number
    desconto: number
    subtotal: number
    produto?: { codigo: string; categoria: string; material: string | null } | null
    variacao?: { nome: string; valor: string } | null
  }[]
  custos?: Pick<VendaCusto, 'id' | 'tipo_id' | 'tipo_nome' | 'descricao' | 'valor' | 'servico_id' | 'data_custo'>[]
}

export default function VendasPage() {
  const alert = useAlert()
  const { profile } = useAuth()
  const escopoVendedor = profile?.role === 'vendedor' ? profile.id : undefined
  const [vendas, setVendas] = useState<VendaRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<VendaStatus | ''>('')
  const initialPeriod = getPeriodRange('mes')
  const [dataInicio, setDataInicio] = useState(initialPeriod.inicio)
  const [dataFim, setDataFim] = useState(initialPeriod.fim)
  const [activePreset, setActivePreset] = useState<PeriodPreset>('mes')
  const [deletando, setDeletando] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<VendaRow | null>(null)
  const [deletePreview, setDeletePreview] = useState<DeleteVendaPreview | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [editando, setEditando] = useState<VendaRow | null>(null)
  const [modalNovaVenda, setModalNovaVenda] = useState(false)
  const [drawerVenda, setDrawerVenda] = useState<VendaRow | null>(null)

  const loadVendas = useCallback(async () => {
    setLoading(true)
    const montarQuery = () => supabase
      .from('vendas')
      .select(`
        *, tipo, descricao_livre, custo_livre,
        cliente:clientes(nome, telefone),
        vendedor:profiles(nome, role),
        itens:venda_itens(
          id, produto_id, variacao_id, nome_produto, descricao,
          quantidade, preco_unitario, custo_unitario, desconto, subtotal,
          produto:produtos(codigo, categoria, material),
          variacao:produto_variacoes(nome, valor)
        ),
        custos:venda_custos(id, tipo_id, tipo_nome, descricao, valor, servico_id, data_custo)
      `)
      .gte('data_venda', dataInicio)
      .lte('data_venda', dataFim)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })

    const { data, error } = await buscarTodasPaginas<VendaRow>((de, ate) => {
      let query = montarQuery()
      if (escopoVendedor) query = query.eq('vendedor_id', escopoVendedor)
      return query.range(de, ate)
    })

    if (error) {
      alert.error('Erro', 'Erro ao carregar vendas.')
    } else {
      setVendas(data ?? [])
    }
    setLoading(false)
  }, [dataInicio, dataFim, escopoVendedor])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadVendas(), 0)
    return () => window.clearTimeout(timeoutId)
  }, [loadVendas])

  // Contador do período selecionado: 1..N por ordem de criação, só entre os registros carregados.
  // Em "Tudo" o período cobre tudo, então o contador mostra o total geral. A busca pagina além do
  // limite de 1000 linhas do Supabase (buscarTodasPaginas), senão o contador ficava preso em 1000.
  const displayNumMap = useMemo(() => {
    const sorted = [...vendas].sort((a, b) => a.numero - b.numero)
    return new Map(sorted.map((v, i) => [v.id, i + 1]))
  }, [vendas])

  const filtered = useMemo(() => {
    return vendas.filter((v) => {
      const matchSearch = correspondeBusca(search, [
        v.cliente?.nome,
        v.cliente?.telefone,
        displayNumMap.get(v.id),
        v.numero,
        v.vendedor?.nome,
        v.descricao_livre,
        ...(v.itens ?? []).flatMap((i) => [i.nome_produto, i.produto?.codigo, i.variacao?.valor]),
      ])
      const matchStatus = !filtroStatus || v.status === filtroStatus
      return matchSearch && matchStatus
    })
  }, [vendas, search, filtroStatus, displayNumMap])

  const { paginated, page, setPage, totalPages, total, from, to } = usePagination(filtered)

  async function handleIniciarDelete(venda: VendaRow) {
    setConfirmDelete(venda)
    setDeletePreview(null)
    setLoadingPreview(true)
    const { data, error } = await previewDeleteVenda(venda.id)
    setLoadingPreview(false)
    if (error) {
      alert.error('Erro', error)
      setConfirmDelete(null)
      return
    }
    setDeletePreview(data)
  }

  async function handleDelete() {
    if (!confirmDelete) return
    setDeletando(confirmDelete.id)
    const { error } = await deleteVenda(confirmDelete.id)
    if (error) {
      alert.error('Erro', error)
    } else {
      setVendas((prev) => prev.filter((v) => v.id !== confirmDelete.id))
      alert.success('Venda Excluída!', 'A venda foi removida com sucesso.')
    }
    setDeletando(null)
    setConfirmDelete(null)
    setDeletePreview(null)
  }

  function handleEditSuccess(updated: Partial<VendaRow>) {
    setVendas((prev) => prev.map((v) => v.id === editando?.id ? { ...v, ...updated } : v))
  }

  return (
    <div>
      <PageHeader
        title="Vendas"
        subtitle="Gerenciamento de vendas e pedidos"
        actions={
          <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => setModalNovaVenda(true)}>
            Nova Venda
          </Button>
        }
      />

      <Card padding="none">
        <div className="flex flex-col gap-3 p-4 border-b border-gold-100">
          <PeriodFilter
            dataInicio={dataInicio}
            dataFim={dataFim}
            activePreset={activePreset}
            onChange={({ inicio, fim, preset }) => {
              setLoading(true)
              setDataInicio(inicio)
              setDataFim(fim)
              setActivePreset(preset)
            }}
          />

          <div className="flex flex-col sm:flex-row gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar por cliente, nº ou produto..."
              className="flex-1"
            />
            <Select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value as VendaStatus | '')}
              placeholder="Todos os status"
              className="w-full sm:w-44"
            >
              {(Object.keys(VENDA_STATUS_LABEL) as VendaStatus[]).map((s) => (
                <option key={s} value={s}>{VENDA_STATUS_LABEL[s]}</option>
              ))}
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16"><Spinner size={24} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            imageSrc="/images/Shopping-bro.svg"
            title="Nenhuma venda encontrada"
            description={search || filtroStatus ? 'Tente ajustar os filtros.' : 'Nenhuma venda no período selecionado.'}
          />
        ) : (
          <>
            {/* Mobile: cards */}
            <div className="sm:hidden divide-y divide-gold-50">
              {paginated.map((venda) => {
                const numItens = venda.itens?.length ?? 0
                const totalUnidades = (venda.itens ?? []).reduce((s, i) => s + i.quantidade, 0)
                return (
                  <div
                    key={venda.id}
                    className="p-4 hover:bg-cream-50/30 transition-colors cursor-pointer active:bg-cream-100"
                    onClick={() => setDrawerVenda(venda)}
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="flex-shrink-0 text-[10px] font-mono text-dark-400 bg-cream-100 border border-gold-100 px-1.5 py-0.5 rounded">
                            #{displayNumMap.get(venda.id)}
                          </span>
                          {venda.tipo === 'livre' && (
                            <Badge variant="warning" className="text-[10px] py-0 px-1.5">Livre</Badge>
                          )}
                          <p className="font-medium text-dark-700 text-sm truncate">
                            {venda.cliente?.nome || <span className="text-dark-300 italic">Sem cliente</span>}
                          </p>
                        </div>
                        <p className="text-xs text-dark-400 mt-1">
                          {FORMA_PAGAMENTO_LABEL[venda.forma_pagamento]}
                          {venda.tipo === 'normal' && numItens > 0 && (
                            <span className="text-dark-300"> · {totalUnidades} {totalUnidades === 1 ? 'unidade' : 'unidades'}</span>
                          )}
                        </p>
                        <p className="text-xs text-dark-300 mt-0.5">{formatDateTime(venda.created_at)}</p>
                        {venda.tipo === 'livre' && venda.descricao_livre && (
                          <p className="mt-1.5 text-[11px] text-dark-400 truncate italic">{venda.descricao_livre}</p>
                        )}
                        {venda.tipo === 'normal' && (venda.itens ?? []).length > 0 && (
                          <div className="mt-1.5 space-y-0.5">
                            {(venda.itens ?? []).slice(0, 2).map((item) => (
                              <p key={item.id} className="text-[11px] text-dark-400 truncate">
                                <span className="font-semibold text-dark-600">{item.quantidade}×</span> {item.nome_produto}
                              </p>
                            ))}
                            {(venda.itens ?? []).length > 2 && (
                              <p className="text-[11px] text-dark-300 italic">+{(venda.itens ?? []).length - 2} mais</p>
                            )}
                          </div>
                        )}
                      </div>
                      <ActionMenu
                        items={[
                          { label: 'Editar', icon: <Pencil size={14} />, onClick: () => { setEditando(venda) } },
                          { label: 'Excluir', icon: <Trash2 size={14} />, onClick: () => { void handleIniciarDelete(venda) }, variant: 'danger' },
                        ]}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-gold-50">
                      <Badge variant={vendaStatusVariant(venda.status)}>
                        {VENDA_STATUS_LABEL[venda.status]}
                      </Badge>
                      <div className="text-right">
                        {venda.desconto > 0 && (
                          <p className="text-[10px] text-red-400 leading-none mb-0.5">−{formatMoney(venda.desconto)}</p>
                        )}
                        <span className="font-medium text-dark-700">{formatMoney(venda.total)}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Desktop: tabela */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gold-100 bg-cream-50/50">
                    <th className="text-left px-5 py-3 text-xs font-medium text-dark-300 uppercase tracking-wide w-14">#</th>
                    <th className="text-left px-5 py-3 text-xs font-medium text-dark-300 uppercase tracking-wide">Cliente</th>
                    <th className="hidden md:table-cell text-left px-5 py-3 text-xs font-medium text-dark-300 uppercase tracking-wide">Itens</th>
                    <th className="hidden md:table-cell text-left px-5 py-3 text-xs font-medium text-dark-300 uppercase tracking-wide">Data</th>
                    <th className="hidden lg:table-cell text-left px-5 py-3 text-xs font-medium text-dark-300 uppercase tracking-wide">Pagamento</th>
                    <th className="text-right px-5 py-3 text-xs font-medium text-dark-300 uppercase tracking-wide">Total</th>
                    {!escopoVendedor && (
                      <th className="hidden lg:table-cell text-right px-5 py-3 text-xs font-medium text-dark-300 uppercase tracking-wide">Lucro</th>
                    )}
                    <th className="text-left px-5 py-3 text-xs font-medium text-dark-300 uppercase tracking-wide">Status</th>
                    <th className="px-5 py-3 w-20" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold-50">
                  {paginated.map((venda) => {
                    const numItens = venda.itens?.length ?? 0
                    const totalUnidades = (venda.itens ?? []).reduce((s, i) => s + i.quantidade, 0)
                    return (
                      <tr
                        key={venda.id}
                        className="hover:bg-cream-50/40 transition-colors group cursor-pointer"
                        onClick={() => setDrawerVenda(venda)}
                      >
                        <td className="px-5 py-3 text-dark-400 font-mono text-xs">
                          <div className="flex items-center gap-1.5">
                            #{displayNumMap.get(venda.id)}
                            {venda.tipo === 'livre' && (
                              <Badge variant="warning" className="text-[9px] py-0 px-1">Livre</Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3 max-w-[180px]">
                          <p className="font-medium text-dark-700 truncate">
                            {venda.cliente?.nome || <span className="text-dark-300 italic font-normal">Sem cliente</span>}
                          </p>
                          {venda.tipo === 'livre' && venda.descricao_livre && (
                            <p className="text-[11px] text-dark-400 truncate leading-tight italic mt-0.5">{venda.descricao_livre}</p>
                          )}
                          {venda.tipo === 'normal' && (venda.itens ?? []).length > 0 && (
                            <div className="mt-0.5 space-y-px">
                              {(venda.itens ?? []).slice(0, 2).map((item) => (
                                <p key={item.id} className="text-[11px] text-dark-400 truncate leading-tight">
                                  {item.quantidade}× {item.nome_produto}
                                </p>
                              ))}
                              {(venda.itens ?? []).length > 2 && (
                                <p className="text-[11px] text-dark-300 italic leading-tight">
                                  +{(venda.itens ?? []).length - 2} mais
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="hidden md:table-cell px-5 py-3 text-dark-400">
                          {venda.tipo === 'livre' ? (
                            <p className="text-[11px] text-dark-400 max-w-[320px] line-clamp-2 italic">
                              {venda.descricao_livre || '—'}
                            </p>
                          ) : (
                            <div className="flex flex-col gap-1 max-w-[320px]">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center justify-center min-w-[24px] h-5 px-1.5 text-[11px] font-medium bg-cream-100 border border-gold-100 rounded-full text-dark-500">
                                  {numItens}
                                </span>
                                <span className="text-xs text-dark-400">
                                  {totalUnidades} {totalUnidades === 1 ? 'unidade' : 'unidades'}
                                </span>
                              </div>
                              {(venda.itens ?? []).slice(0, 3).map((item) => (
                                <p key={item.id} className="text-[11px] text-dark-400 truncate leading-tight">
                                  <span className="font-semibold text-dark-600">{item.quantidade}x</span> {item.nome_produto}
                                  {item.variacao && (
                                    <span className="text-dark-300"> - {item.variacao.nome}: {item.variacao.valor}</span>
                                  )}
                                </p>
                              ))}
                              {(venda.itens ?? []).length > 3 && (
                                <p className="text-[11px] text-dark-300 italic leading-tight">
                                  +{(venda.itens ?? []).length - 3} mais
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="hidden md:table-cell px-5 py-3 text-dark-400">
                          <span className="block">{formatDate(venda.data_venda)}</span>
                          <span className="text-[11px] text-dark-300">{formatDateTime(venda.created_at).split(' às ')[1]}</span>
                        </td>
                        <td className="hidden lg:table-cell px-5 py-3 text-dark-400">
                          {FORMA_PAGAMENTO_LABEL[venda.forma_pagamento]}
                        </td>
                        <td className="px-5 py-3 text-right">
                          {venda.desconto > 0 && (
                            <p className="text-[10px] text-red-400 leading-none mb-0.5">−{formatMoney(venda.desconto)}</p>
                          )}
                          <span className="font-medium text-dark-700">{formatMoney(venda.total)}</span>
                        </td>
                        {!escopoVendedor && (() => {
                          const analise = analisarLucroVenda(venda)
                          return (
                            <td className="hidden lg:table-cell px-5 py-3 text-right">
                              <span className={`font-medium ${analise.lucro >= 0 ? 'text-[#5B8C5B]' : 'text-[#C75B5B]'}`}>
                                {formatMoney(analise.lucro)}
                              </span>
                              {analise.faturamento > 0 && (
                                <p className="text-[10px] text-dark-300 leading-none mt-0.5">{analise.margem.toFixed(0)}% margem</p>
                              )}
                            </td>
                          )
                        })()}
                        <td className="px-5 py-3">
                          <Badge variant={vendaStatusVariant(venda.status)}>{VENDA_STATUS_LABEL[venda.status]}</Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-1 justify-end">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setEditando(venda) }}
                              className="p-1.5 rounded-lg text-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                              title="Editar venda"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); void handleIniciarDelete(venda) }}
                              className="p-1.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Excluir venda"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} from={from} to={to} total={total} />
          </>
        )}
      </Card>

      <ModalConfirmarExclusaoVenda
        open={!!confirmDelete}
        onClose={() => { setConfirmDelete(null); setDeletePreview(null) }}
        onConfirm={handleDelete}
        loading={!!deletando}
        loadingPreview={loadingPreview}
        displayNum={confirmDelete ? displayNumMap.get(confirmDelete.id) : undefined}
        preview={deletePreview}
      />

      <ModalNovaVenda
        open={modalNovaVenda}
        onClose={() => setModalNovaVenda(false)}
        onSuccess={() => { void loadVendas() }}
      />

      <ModalEditarVenda
        open={!!editando}
        onClose={() => setEditando(null)}
        onSuccess={handleEditSuccess}
        venda={editando}
        displayNum={editando ? displayNumMap.get(editando.id) : undefined}
      />

      <DrawerDetalheVenda
        open={!!drawerVenda}
        onClose={() => setDrawerVenda(null)}
        venda={drawerVenda}
        mostrarLucro={!escopoVendedor}
        displayNum={drawerVenda ? displayNumMap.get(drawerVenda.id) : undefined}
        onEditar={() => { if (!drawerVenda) return; setEditando(drawerVenda); setDrawerVenda(null) }}
        onExcluir={() => { if (!drawerVenda) return; void handleIniciarDelete(drawerVenda); setDrawerVenda(null) }}
      />
    </div>
  )
}
