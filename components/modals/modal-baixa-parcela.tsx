'use client'

import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Modal, Button, Textarea } from '@/components/ui'
import { useAlert } from '@/hooks/use-alert'
import { useAuth } from '@/context/auth-context'
import { excluirParcela, marcarParcelaComoPerda, reverterPerdaParcela } from '@/services/crediario'
import { formatDate, formatMoney } from '@/utils'
import type { CrediarioParcela } from '@/types'

export type AcaoBaixaParcela = 'perda' | 'reverter' | 'excluir'

interface ModalBaixaParcelaProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  parcela: CrediarioParcela | null
  acao: AcaoBaixaParcela | null
}

const TITULO: Record<AcaoBaixaParcela, string> = {
  perda: 'Marcar como Não Pago / Perda',
  reverter: 'Reverter perda',
  excluir: 'Excluir parcela',
}

const CONFIRMAR: Record<AcaoBaixaParcela, string> = {
  perda: 'Confirmar perda',
  reverter: 'Voltar para cobrança',
  excluir: 'Excluir parcela',
}

const EXPLICACAO: Record<AcaoBaixaParcela, string[]> = {
  perda: [
    'A parcela deixa de compor o crediário pendente e o valor a receber.',
    'Não é registrada como pagamento: nada entra no Caixa nem no Painel Geral.',
    'Continua no histórico do cliente, identificada como "Não Pago / Perda".',
    'Afeta somente esta parcela. Pode ser revertida depois, se o cliente voltar a pagar.',
  ],
  reverter: [
    'A parcela volta a ser cobrada e soma de novo no crediário pendente.',
    'A reversão fica registrada no histórico do cliente.',
  ],
  excluir: [
    'A parcela é apagada definitivamente e o valor sai do total do crediário.',
    'Esta ação não pode ser desfeita. Fica apenas o registro no histórico do cliente.',
    'Para manter a parcela registrada como dívida não paga, use "Não Pago / Perda".',
  ],
}

export function ModalBaixaParcela({ open, onClose, onSuccess, parcela, acao }: ModalBaixaParcelaProps) {
  const alert = useAlert()
  const { user } = useAuth()
  const [motivo, setMotivo] = useState('')
  const [salvando, setSalvando] = useState(false)

  function fechar() {
    setMotivo('')
    onClose()
  }

  if (!parcela || !acao) return null

  async function handleConfirm() {
    if (!parcela || !acao) return
    if (!user) { alert.error('Sessão expirada', 'Faça login novamente.'); return }

    setSalvando(true)
    const { error } = acao === 'perda'
      ? await marcarParcelaComoPerda(parcela.id, parcela.crediario_id, motivo, user.id)
      : acao === 'reverter'
        ? await reverterPerdaParcela(parcela.id, parcela.crediario_id, user.id)
        : await excluirParcela(parcela.id, parcela.crediario_id, user.id)
    setSalvando(false)

    if (error) {
      alert.error('Não foi possível concluir', error)
      return
    }

    const sucesso: Record<AcaoBaixaParcela, [string, string]> = {
      perda: ['Parcela baixada como perda', 'O valor saiu do crediário pendente e ficou registrado no histórico.'],
      reverter: ['Perda revertida', 'A parcela voltou para cobrança.'],
      excluir: ['Parcela excluída', 'A exclusão foi registrada no histórico do cliente.'],
    }
    onSuccess()
    fechar()
    alert.success(sucesso[acao][0], sucesso[acao][1])
  }

  const perigosa = acao !== 'reverter'

  return (
    <Modal
      open={open}
      onClose={salvando ? () => undefined : fechar}
      title={TITULO[acao]}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={fechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant={perigosa ? 'danger' : 'primary'} onClick={handleConfirm} loading={salvando}>
            {CONFIRMAR[acao]}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="p-3 rounded-lg border border-gold-100 bg-cream-50">
          <p className="text-xs text-dark-400 uppercase tracking-wide">
            Parcela {String(parcela.numero).padStart(2, '0')}
          </p>
          <p className="font-display text-lg font-medium text-dark-700">{formatMoney(parcela.valor)}</p>
          <p className="text-xs text-dark-400">Vencimento {formatDate(parcela.data_vencimento)}</p>
        </div>

        <div className={`flex gap-2.5 p-3 rounded-lg border ${perigosa ? 'bg-red-50/60 border-red-100' : 'bg-amber-50 border-amber-100'}`}>
          <AlertTriangle size={16} className={`flex-shrink-0 mt-0.5 ${perigosa ? 'text-red-500' : 'text-amber-600'}`} />
          <ul className="text-xs text-dark-600 space-y-1 list-disc pl-3">
            {EXPLICACAO[acao].map((linha) => <li key={linha}>{linha}</li>)}
          </ul>
        </div>

        {acao === 'perda' && (
          <Textarea
            label="Motivo (opcional)"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ex.: cliente sem contato há meses, cobrança encerrada"
            maxLength={500}
          />
        )}
      </div>
    </Modal>
  )
}
