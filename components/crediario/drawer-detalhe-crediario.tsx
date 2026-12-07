'use client'

import { useState } from 'react'
import { X, Pencil, CheckCircle2, Clock, AlertCircle, Ban, Trash2, Undo2 } from 'lucide-react'
import { Badge } from '@/components/ui'
import {
  formatMoney, formatDate,
  FORMA_PAGAMENTO_LABEL, CREDIARIO_STATUS_LABEL, PARCELA_STATUS_LABEL,
  crediarioStatusVariant, parcelaStatusVariant, today, parcelaVencida,
  parcelaEmAberto, calcularSaldoCrediario, totalPerdasCrediario, formatDateTime,
} from '@/utils'
import type { AcaoBaixaParcela } from '@/components/modals/modal-baixa-parcela'
import type { CrediarioComRelacoes, CrediarioParcela, CrediarioStatus, Venda } from '@/types'

export type CrediarioRow = CrediarioComRelacoes & {
  venda?: Pick<Venda, 'numero' | 'data_venda' | 'forma_pagamento' | 'vendedor_id'> | null
}

interface DrawerDetalheCrediarioProps {
  open: boolean
  onClose: () => void
  crediario: CrediarioRow | null
  onEditarCrediario: () => void
  onReceberParcela: (parcela: CrediarioParcela) => void
  onEditarValorParcela: (parcela: CrediarioParcela) => void
  onAcaoParcela: (parcela: CrediarioParcela, acao: AcaoBaixaParcela) => void
}

type Tab = 'parcelas' | 'venda'

function computeStatus(c: CrediarioRow): CrediarioStatus {
  if (c.status === 'cancelado') return 'cancelado'
  const parcelas = c.parcelas ?? []
  const saldoAtual = calcularSaldoCrediario(c, parcelas)
  if (saldoAtual <= 0) return 'quitado'
  const atrasada = parcelas.some((p) => parcelaEmAberto(p) && parcelaVencida(p.data_vencimento))
  return atrasada ? 'vencido' : 'em_dia'
}

function ParcelaRow({
  parcela,
  onReceber,
  onEditarValor,
  onAcao,
}: {
  parcela: CrediarioParcela
  onReceber: () => void
  onEditarValor: () => void
  onAcao: (acao: AcaoBaixaParcela) => void
}) {
  const todayStr = today()
  const dvStr = parcela.data_vencimento.slice(0, 10)
  const emAberto = parcelaEmAberto(parcela)
  const isVencida = emAberto && parcelaVencida(parcela.data_vencimento)
  const isHoje = emAberto && dvStr === todayStr
  const isPaga = parcela.status === 'pago'
  const isPerda = parcela.status === 'perda'

  const containerClass = isPaga
    ? 'bg-green-50/50 border-green-100'
    : isPerda
      ? 'bg-cream-50 border-dashed border-dark-200'
      : isVencida
        ? 'bg-red-50/50 border-red-100'
        : 'bg-surface border-gold-100'
  const iconClass = isPaga
    ? 'bg-green-100 text-green-700'
    : isPerda
      ? 'bg-dark-100 text-dark-500'
      : isVencida
        ? 'bg-red-100 text-red-700'
        : 'bg-gold-100 text-gold-700'

  return (
    <div className={`flex flex-col gap-2 p-3 rounded-xl border ${containerClass}`}>
      <div className="flex items-start gap-3">
        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${iconClass}`}>
          {isPaga ? <CheckCircle2 size={16} /> : isPerda ? <Ban size={16} /> : isVencida ? <AlertCircle size={16} /> : <Clock size={16} />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono text-dark-400">Parcela {String(parcela.numero).padStart(2, '0')}</span>
            <Badge variant={isVencida ? 'danger' : parcelaStatusVariant(parcela.status)} className="text-[10px]">
              {isVencida ? 'Atrasado' : PARCELA_STATUS_LABEL[parcela.status]}
            </Badge>
            {isVencida && (
              <span className="text-[10px] font-medium text-red-600">
                Venceu {formatDate(parcela.data_vencimento)}
              </span>
            )}
            {isHoje && (
              <span className="text-[10px] font-medium text-orange-500">Vence hoje</span>
            )}
          </div>

          <div className="flex items-center gap-3 mt-1">
            <span className={`font-medium text-sm ${isPerda ? 'text-dark-400 line-through' : 'text-dark-700'}`}>
              {formatMoney(parcela.valor)}
            </span>
            {!isVencida && !isPaga && (
              <span className="text-xs text-dark-400">Vence {formatDate(parcela.data_vencimento)}</span>
            )}
          </div>

          {isPaga && (
            <div className="mt-1 text-xs text-dark-400 space-y-px">
              <p>Pago em {formatDate(parcela.data_pagamento)} · {parcela.forma_pagamento ? FORMA_PAGAMENTO_LABEL[parcela.forma_pagamento] : '—'}</p>
              {parcela.valor_pago !== parcela.valor && (
                <p className="text-amber-600">Recebido: {formatMoney(parcela.valor_pago)}</p>
              )}
            </div>
          )}

          {isPerda && (
            <div className="mt-1 text-xs text-dark-400 space-y-px">
              <p>Baixada como perda{parcela.perda_em ? ` em ${formatDateTime(parcela.perda_em)}` : ''} · fora do saldo a receber</p>
              {parcela.perda_motivo && <p className="italic">Motivo: {parcela.perda_motivo}</p>}
            </div>
          )}
        </div>

        {isPaga && (
          <div className="flex-shrink-0 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onEditarValor}
              className="px-3 py-1.5 text-xs font-medium bg-gold-500 text-white rounded-lg hover:bg-gold-600 transition-colors"
            >
              Editar valor
            </button>
            <button
              type="button"
              onClick={onReceber}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-dark-600 border border-green-200 rounded-lg hover:bg-green-50 transition-colors"
            >
              <Pencil size={12} />
              Pagamento
            </button>
          </div>
        )}

        {emAberto && (
          <div className="flex-shrink-0 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onEditarValor}
              className="px-3 py-1.5 text-xs font-medium text-dark-600 border border-gold-200 rounded-lg hover:bg-cream-50 transition-colors"
            >
              Editar valor
            </button>
            <button
              type="button"
              onClick={onReceber}
              className="px-3 py-1.5 text-xs font-medium bg-gold-500 text-white rounded-lg hover:bg-gold-600 transition-colors"
            >
              Receber
            </button>
          </div>
        )}

        {isPerda && (
          <div className="flex-shrink-0">
            <button
              type="button"
              onClick={() => onAcao('reverter')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-dark-600 border border-gold-200 rounded-lg hover:bg-cream-100 transition-colors"
            >
              <Undo2 size={12} />
              Reverter
            </button>
          </div>
        )}
      </div>

      {/* Parcela atrasada: decisão manual do usuário (manter em cobrança, perda ou excluir) */}
      {isVencida && (
        <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-red-100 flex-wrap">
          <span className="text-[10px] text-dark-400 mr-auto">Mantida como atrasada até você decidir</span>
          <button
            type="button"
            onClick={() => onAcao('perda')}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-dark-600 border border-dark-200 rounded-lg hover:bg-cream-100 transition-colors"
          >
            <Ban size={11} />
            Não pago / Perda
          </button>
          <button
            type="button"
            onClick={() => onAcao('excluir')}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
          >
            <Trash2 size={11} />
            Excluir
          </button>
        </div>
      )}
    </div>
  )
}

export function DrawerDetalheCrediario({
  open,
  onClose,
  crediario,
  onEditarCrediario,
  onReceberParcela,
  onEditarValorParcela,
  onAcaoParcela,
}: DrawerDetalheCrediarioProps) {
  const [tab, setTab] = useState<Tab>('parcelas')

  if (!open || !crediario) return null

  const parcelas = (crediario.parcelas ?? []).sort((a, b) => a.numero - b.numero)
  const parcelasPagas = parcelas.filter((p) => p.status === 'pago')
  const parcelasPerda = parcelas.filter((p) => p.status === 'perda')
  const totalPago = parcelasPagas.reduce((sum, p) => sum + p.valor_pago, 0)
  const totalPerdas = totalPerdasCrediario(parcelas)
  const saldoAtual = calcularSaldoCrediario(crediario, parcelas)
  const progressoPct = parcelas.length > 0 ? Math.round((parcelasPagas.length / parcelas.length) * 100) : 0
  const computedStatus = computeStatus(crediario)
  // Editar condições recria as parcelas: bloqueado com pagamento ou perda registrada
  const hasPayments = parcelasPagas.length > 0 || parcelasPerda.length > 0
  const parcelasAtrasadas = parcelas.filter((p) => parcelaEmAberto(p) && parcelaVencida(p.data_vencimento))

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-ink-800/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      <div className="relative w-full max-w-lg bg-surface shadow-2xl flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-gold-100 bg-cream-50/50 flex-shrink-0">
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-medium text-dark-700 truncate">
              {crediario.cliente?.nome || <span className="italic text-dark-300">Sem cliente</span>}
            </p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <Badge variant={crediarioStatusVariant(computedStatus)}>
                {CREDIARIO_STATUS_LABEL[computedStatus]}
              </Badge>
              {crediario.venda?.numero && (
                <span className="text-xs text-dark-400 font-mono">Venda #{crediario.venda.numero}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 ml-3 flex-shrink-0">
            {!hasPayments && (
              <button
                type="button"
                onClick={onEditarCrediario}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-dark-600 border border-gold-200 rounded-lg hover:bg-cream-100 transition-colors"
              >
                <Pencil size={12} />
                Editar
              </button>
            )}
            <button
              onClick={onClose}
              className="flex items-center justify-center w-8 h-8 rounded-lg text-dark-300 hover:text-dark-600 hover:bg-cream-200 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Summary row */}
        <div className="grid grid-cols-3 divide-x divide-gold-100 border-b border-gold-100 flex-shrink-0">
          {[
            { label: 'Total', value: crediario.total },
            { label: 'Entrada', value: crediario.entrada },
            { label: 'Saldo', value: saldoAtual },
          ].map(({ label, value }) => (
            <div key={label} className="px-4 py-3 text-center">
              <p className="text-[10px] text-dark-300 uppercase tracking-wide">{label}</p>
              <p className="font-display text-base font-medium text-dark-700 mt-0.5">{formatMoney(value)}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gold-100 flex-shrink-0">
          {(['parcelas', 'venda'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 py-2.5 text-xs font-medium transition-colors ${
                tab === t
                  ? 'text-gold-700 border-b-2 border-gold-500'
                  : 'text-dark-400 hover:text-dark-600'
              }`}
            >
              {t === 'parcelas' ? `Parcelas (${parcelas.length})` : 'Dados da Venda'}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {tab === 'parcelas' && (
            <div className="flex flex-col gap-4">
              {/* Progress */}
              <div>
                <div className="flex justify-between text-xs text-dark-400 mb-1.5">
                  <span>
                    {parcelasPagas.length} de {parcelas.length} parcelas pagas ({progressoPct}%)
                    {parcelasPerda.length > 0 && ` · ${parcelasPerda.length} perda${parcelasPerda.length !== 1 ? 's' : ''}`}
                  </span>
                  {parcelasAtrasadas.length > 0 && (
                    <span className="text-red-500 font-medium">{parcelasAtrasadas.length} atrasada{parcelasAtrasadas.length !== 1 ? 's' : ''}</span>
                  )}
                </div>
                <div className="w-full bg-gold-100 rounded-full h-2">
                  <div
                    className="bg-gold-500 h-2 rounded-full transition-all"
                    style={{ width: `${progressoPct}%` }}
                  />
                </div>
              </div>

              {/* Stats */}
              <div className={`grid gap-2 ${totalPerdas > 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <div className="p-2.5 bg-green-50 rounded-lg border border-green-100">
                  <p className="text-[10px] text-green-600 uppercase tracking-wide">Total pago</p>
                  <p className="font-medium text-green-700 text-sm mt-0.5">{formatMoney(totalPago)}</p>
                </div>
                <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-100">
                  <p className="text-[10px] text-amber-600 uppercase tracking-wide">Saldo pendente</p>
                  <p className="font-medium text-amber-700 text-sm mt-0.5">{formatMoney(saldoAtual)}</p>
                </div>
                {totalPerdas > 0 && (
                  <div className="p-2.5 bg-cream-50 rounded-lg border border-dashed border-dark-200">
                    <p className="text-[10px] text-dark-400 uppercase tracking-wide">Não pago / Perda</p>
                    <p className="font-medium text-dark-500 text-sm mt-0.5">{formatMoney(totalPerdas)}</p>
                  </div>
                )}
              </div>

              {/* Parcelas list */}
              <div className="flex flex-col gap-2">
                {parcelas.map((p) => (
                  <ParcelaRow
                    key={p.id}
                    parcela={p}
                    onReceber={() => onReceberParcela(p)}
                    onEditarValor={() => onEditarValorParcela(p)}
                    onAcao={(acao) => onAcaoParcela(p, acao)}
                  />
                ))}
                {parcelas.length === 0 && (
                  <p className="text-sm text-dark-300 text-center py-6">Nenhuma parcela cadastrada.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'venda' && (
            <div className="flex flex-col gap-3">
              <div className="p-4 bg-cream-50 rounded-xl border border-gold-100 flex flex-col gap-3">
                {crediario.venda ? (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-dark-400">Número da venda</span>
                      <span className="font-mono text-dark-700 font-medium">#{crediario.venda.numero}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-dark-400">Data</span>
                      <span className="text-dark-700 text-sm">{formatDate(crediario.venda.data_venda)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-dark-400">Forma de pagamento</span>
                      <span className="text-dark-700 text-sm">{FORMA_PAGAMENTO_LABEL[crediario.venda.forma_pagamento]}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-dark-300 text-center py-3">Dados da venda não disponíveis.</p>
                )}
              </div>

              <div className="p-4 bg-cream-50 rounded-xl border border-gold-100 flex flex-col gap-2">
                <p className="text-xs text-dark-400 uppercase tracking-wide">Resumo financeiro</p>
                <div className="flex justify-between text-sm">
                  <span className="text-dark-500">Total financiado</span>
                  <span className="font-medium text-dark-700">{formatMoney(crediario.total)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-dark-500">Entrada</span>
                  <span className="text-dark-700">{formatMoney(crediario.entrada)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-dark-500">{crediario.num_parcelas}× de</span>
                  <span className="text-dark-700">{formatMoney(crediario.valor_parcela)}</span>
                </div>
                {totalPerdas > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-dark-500">Não pago / Perda</span>
                    <span className="text-dark-500">− {formatMoney(totalPerdas)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm border-t border-gold-100 pt-2 mt-1">
                  <span className="font-medium text-dark-600">Saldo atual</span>
                  <span className="font-display font-medium text-dark-700">{formatMoney(saldoAtual)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
