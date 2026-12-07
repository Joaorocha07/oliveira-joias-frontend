'use client'

import { useEffect, useState } from 'react'
import { useAlert } from '@/hooks/use-alert'
import { supabase } from '@/lib/supabase'
import { Modal, Button, Input } from '@/components/ui'
import { MaskedInput } from '@/components/forms/masked-input'
import { OrigemSelect } from '@/components/forms/origem-select'
import { listarOrigens, ORIGEM_OUTRO_NOME, normalizarNomeOrigem } from '@/services/origens'
import { useAuth } from '@/context/auth-context'
import type { OrigemCliente } from '@/types'

export interface ClienteRapido {
  id: string
  nome: string
  telefone: string | null
  origem_id: string | null
  origem_outro: string | null
}

interface Props {
  open: boolean
  onClose: () => void
  onSuccess: (cliente: ClienteRapido) => void
}

export function ModalQuickCliente({ open, onClose, onSuccess }: Props) {
  const { user } = useAuth()
  const alert = useAlert()
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [origemId, setOrigemId] = useState<string | null>(null)
  const [origemOutro, setOrigemOutro] = useState('')
  const [origens, setOrigens] = useState<OrigemCliente[]>([])
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!open) return
    let ativo = true
    void listarOrigens({ incluirInativas: true }).then(({ data }) => {
      if (ativo) setOrigens(data)
    })
    return () => { ativo = false }
  }, [open])

  const isOrigemOutro = normalizarNomeOrigem(origens.find((o) => o.id === origemId)?.nome ?? '')
    === normalizarNomeOrigem(ORIGEM_OUTRO_NOME)

  function limpar() {
    setNome('')
    setTelefone('')
    setOrigemId(null)
    setOrigemOutro('')
  }

  async function handleSave() {
    if (!nome.trim()) {
      alert.error('Atenção', 'Nome é obrigatório.')
      return
    }
    if (isOrigemOutro && !origemOutro.trim()) {
      alert.error('Atenção', 'Informe de onde o cliente veio, ou cadastre uma nova origem.')
      return
    }
    setSalvando(true)
    const { data, error } = await supabase
      .from('clientes')
      .insert([{
        nome: nome.trim(),
        telefone: telefone.trim() || null,
        origem_id: origemId,
        origem_outro: isOrigemOutro ? origemOutro.trim() : null,
        ativo: true,
        created_by: user?.id ?? null,
      }])
      .select('id, nome, telefone, origem_id, origem_outro')
      .single()

    if (error) {
      alert.error('Erro', 'Não foi possível cadastrar o cliente.')
    } else if (data) {
      const cliente = data as ClienteRapido
      alert.success('Cliente Cadastrado!', 'Cliente cadastrado com sucesso.', {
        onConfirm: () => { onSuccess(cliente); limpar(); onClose() },
      })
    }
    setSalvando(false)
  }

  function handleClose() {
    limpar()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Novo Cliente"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={salvando}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSave} loading={salvando}>
            Cadastrar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label="Nome *"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Nome completo"
        />
        <MaskedInput
          mask="phone"
          label="Telefone"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          placeholder="(00) 00000-0000"
        />
        <OrigemSelect
          label="De onde o cliente veio?"
          value={origemId}
          onChange={(id) => { setOrigemId(id); setOrigemOutro('') }}
          origens={origens}
          onOrigemCriada={(origem) => setOrigens((prev) => [...prev, origem].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))}
        />
        {isOrigemOutro && (
          <Input
            label="Onde exatamente? *"
            value={origemOutro}
            onChange={(e) => setOrigemOutro(e.target.value)}
            placeholder="Ex: Feira do bairro, amigo João..."
          />
        )}
      </div>
    </Modal>
  )
}
