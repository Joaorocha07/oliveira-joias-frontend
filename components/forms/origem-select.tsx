'use client'

import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { useAlert } from '@/hooks/use-alert'
import { criarOrigem, normalizarNomeOrigem } from '@/services/origens'
import type { OrigemCliente } from '@/types'

interface OrigemSelectProps {
  label?: string
  value: string | null | undefined
  onChange: (origemId: string | null) => void
  origens: OrigemCliente[]
  /** Chamado com a origem recém-cadastrada, para o pai incluir na lista */
  onOrigemCriada: (origem: OrigemCliente) => void
  className?: string
}

/**
 * Select de "Origem do cliente" com cadastro rápido de origem nova.
 * Mostra só origens ativas (mais a atual, se tiver sido desativada depois).
 */
export function OrigemSelect({
  label = 'Origem do cliente',
  value,
  onChange,
  origens,
  onOrigemCriada,
  className,
}: OrigemSelectProps) {
  const alert = useAlert()
  const [cadastrando, setCadastrando] = useState(false)
  const [novoNome, setNovoNome] = useState('')
  const [salvando, setSalvando] = useState(false)

  const visiveis = origens.filter((o) => o.ativo || o.id === value)

  function cancelar() {
    setCadastrando(false)
    setNovoNome('')
  }

  async function salvar() {
    if (!novoNome.trim() || salvando) return
    const existente = origens.find((o) => o.ativo && normalizarNomeOrigem(o.nome) === normalizarNomeOrigem(novoNome))
    if (existente) {
      onChange(existente.id)
      cancelar()
      return
    }
    setSalvando(true)
    const { data, error } = await criarOrigem(novoNome)
    setSalvando(false)
    if (error || !data) {
      alert.error('Erro', error ?? 'Erro ao cadastrar origem.')
      return
    }
    onOrigemCriada(data)
    onChange(data.id)
    cancelar()
  }

  return (
    <div className={`flex flex-col gap-1 ${className ?? ''}`}>
      <div className="flex items-center justify-between gap-2">
        <label className="label-base">{label}</label>
        {!cadastrando && (
          <button
            type="button"
            onClick={() => setCadastrando(true)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-gold-700 hover:text-gold-800"
          >
            <Plus size={11} />
            Nova origem
          </button>
        )}
      </div>

      {cadastrando ? (
        <div className="flex items-center gap-1.5">
          <input
            autoFocus
            className="input-base flex-1"
            placeholder="Ex: OLX, Cliente recorrente..."
            value={novoNome}
            maxLength={60}
            onChange={(e) => setNovoNome(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); void salvar() }
              if (e.key === 'Escape') { e.preventDefault(); cancelar() }
            }}
          />
          <Button
            type="button"
            variant="primary"
            size="icon"
            loading={salvando}
            disabled={!novoNome.trim()}
            onClick={() => void salvar()}
            aria-label="Salvar origem"
          >
            <Check size={14} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={salvando}
            onClick={cancelar}
            aria-label="Cancelar cadastro de origem"
          >
            <X size={14} />
          </Button>
        </div>
      ) : (
        <select
          className="input-base"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value || null)}
        >
          <option value="">Não informado</option>
          {visiveis.map((o) => (
            <option key={o.id} value={o.id}>{o.nome}{o.ativo ? '' : ' (inativa)'}</option>
          ))}
        </select>
      )}
    </div>
  )
}
