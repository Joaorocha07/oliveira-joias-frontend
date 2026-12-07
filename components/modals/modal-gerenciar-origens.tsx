'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, Eye, EyeOff, Pencil, Plus, X } from 'lucide-react'
import { useAlert } from '@/hooks/use-alert'
import { Modal, Button, Input, Spinner, Badge } from '@/components/ui'
import {
  ORIGEM_OUTRO_NOME, alterarStatusOrigem, criarOrigem, listarOrigens, listarRegistrosOutro,
  normalizarNomeOrigem, reclassificarOutro, renomearOrigem, type GrupoOrigemOutro,
} from '@/services/origens'
import type { OrigemCliente } from '@/types'

interface ModalGerenciarOrigensProps {
  open: boolean
  onClose: () => void
  /** Chamado após qualquer alteração, para a tela recarregar seus números */
  onAlterado?: () => void
}

type Aba = 'origens' | 'outro'
const NOVA_ORIGEM = '__nova__'

function ordenar(origens: OrigemCliente[]) {
  return [...origens].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

function resumoTabelas(grupo: GrupoOrigemOutro) {
  const partes = [
    grupo.porTabela.vendas ? `${grupo.porTabela.vendas} venda(s)` : null,
    grupo.porTabela.servicos ? `${grupo.porTabela.servicos} serviço(s)` : null,
    grupo.porTabela.clientes ? `${grupo.porTabela.clientes} cliente(s)` : null,
  ]
  return partes.filter(Boolean).join(' · ')
}

export function ModalGerenciarOrigens({ open, onClose, onAlterado }: ModalGerenciarOrigensProps) {
  const alert = useAlert()
  const [aba, setAba] = useState<Aba>('origens')
  const [origens, setOrigens] = useState<OrigemCliente[]>([])
  const [grupos, setGrupos] = useState<GrupoOrigemOutro[]>([])
  const [loading, setLoading] = useState(true)

  const [novoNome, setNovoNome] = useState('')
  const [criando, setCriando] = useState(false)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [nomeEditado, setNomeEditado] = useState('')
  const [salvandoId, setSalvandoId] = useState<string | null>(null)

  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())
  const [destinoId, setDestinoId] = useState('')
  const [destinoNovoNome, setDestinoNovoNome] = useState('')
  const [movendo, setMovendo] = useState(false)

  const carregar = useCallback(async () => {
    setLoading(true)
    const [origensResult, gruposResult] = await Promise.all([
      listarOrigens({ incluirInativas: true }),
      listarRegistrosOutro(),
    ])
    if (origensResult.error) alert.error('Erro', origensResult.error)
    if (gruposResult.error) alert.error('Erro', gruposResult.error)
    setOrigens(ordenar(origensResult.data))
    setGrupos(gruposResult.data)
    setSelecionados(new Set())
    setLoading(false)
  }, [alert])

  useEffect(() => {
    if (!open) return
    const id = window.setTimeout(() => void carregar(), 0)
    return () => window.clearTimeout(id)
  }, [open, carregar])

  const destinos = useMemo(
    () => origens.filter((o) => o.ativo && normalizarNomeOrigem(o.nome) !== normalizarNomeOrigem(ORIGEM_OUTRO_NOME)),
    [origens],
  )
  const totalOutro = grupos.reduce((sum, g) => sum + g.quantidade, 0)
  const qtdSelecionada = grupos.filter((g) => selecionados.has(g.chave)).reduce((sum, g) => sum + g.quantidade, 0)

  function handleClose() {
    setNovoNome('')
    setEditandoId(null)
    setDestinoId('')
    setDestinoNovoNome('')
    setAba('origens')
    onClose()
  }

  function nomeJaExiste(nome: string, ignorarId?: string) {
    return origens.some((o) => o.id !== ignorarId && normalizarNomeOrigem(o.nome) === normalizarNomeOrigem(nome))
  }

  async function handleCriar() {
    if (!novoNome.trim() || criando) return
    if (nomeJaExiste(novoNome)) { alert.error('Atenção', 'Já existe uma origem com esse nome.'); return }
    setCriando(true)
    const { data, error } = await criarOrigem(novoNome)
    setCriando(false)
    if (error || !data) { alert.error('Erro', error ?? 'Erro ao cadastrar origem.'); return }
    setNovoNome('')
    setOrigens((prev) => ordenar([...prev.filter((o) => o.id !== data.id), data]))
    onAlterado?.()
  }

  async function handleRenomear(origem: OrigemCliente) {
    if (!nomeEditado.trim() || salvandoId) return
    if (nomeJaExiste(nomeEditado, origem.id)) { alert.error('Atenção', 'Já existe uma origem com esse nome.'); return }
    setSalvandoId(origem.id)
    const { data, error } = await renomearOrigem(origem.id, nomeEditado)
    setSalvandoId(null)
    if (error || !data) { alert.error('Erro', error ?? 'Erro ao renomear origem.'); return }
    setEditandoId(null)
    setOrigens((prev) => ordenar(prev.map((o) => (o.id === data.id ? data : o))))
    onAlterado?.()
  }

  async function handleAlternarAtivo(origem: OrigemCliente) {
    if (salvandoId) return
    setSalvandoId(origem.id)
    const { data, error } = await alterarStatusOrigem(origem.id, !origem.ativo)
    setSalvandoId(null)
    if (error || !data) { alert.error('Erro', error ?? 'Erro ao alterar origem.'); return }
    setOrigens((prev) => ordenar(prev.map((o) => (o.id === data.id ? data : o))))
    onAlterado?.()
  }

  function alternarSelecao(chave: string) {
    setSelecionados((prev) => {
      const next = new Set(prev)
      if (next.has(chave)) next.delete(chave)
      else next.add(chave)
      return next
    })
  }

  function usarTextoComoNovaOrigem(grupo: GrupoOrigemOutro) {
    setSelecionados(new Set([grupo.chave]))
    const existente = destinos.find((o) => normalizarNomeOrigem(o.nome) === grupo.chave)
    if (existente) {
      setDestinoId(existente.id)
      setDestinoNovoNome('')
    } else {
      setDestinoId(NOVA_ORIGEM)
      setDestinoNovoNome(grupo.texto)
    }
  }

  async function handleMover() {
    const escolhidos = grupos.filter((g) => selecionados.has(g.chave))
    if (escolhidos.length === 0 || !destinoId || movendo) return

    setMovendo(true)
    let origemDestino = destinos.find((o) => o.id === destinoId) ?? null
    if (destinoId === NOVA_ORIGEM) {
      const { data, error } = await criarOrigem(destinoNovoNome)
      if (error || !data) {
        setMovendo(false)
        alert.error('Erro', error ?? 'Erro ao cadastrar origem.')
        return
      }
      origemDestino = data
    }
    if (!origemDestino) { setMovendo(false); return }

    const variantes = escolhidos.flatMap((g) => g.variantes)
    const { data: movidos, error } = await reclassificarOutro(variantes, origemDestino.id)
    setMovendo(false)
    if (error) {
      alert.error('Erro', error)
    } else {
      alert.success('Registros reclassificados', `${movidos} registro(s) agora estão em "${origemDestino.nome}".`)
    }
    setDestinoId('')
    setDestinoNovoNome('')
    onAlterado?.()
    await carregar()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Origens de cliente"
      size="lg"
      footer={<Button variant="secondary" onClick={handleClose}>Fechar</Button>}
    >
      <div className="flex border-b border-gold-100 -mt-1 mb-4">
        {([
          ['origens', `Origens cadastradas (${origens.filter((o) => o.ativo).length})`],
          ['outro', `Registros em "Outro" (${totalOutro})`],
        ] as const).map(([chave, titulo]) => (
          <button
            key={chave}
            type="button"
            onClick={() => setAba(chave)}
            className={`flex-1 py-2.5 text-xs font-medium transition-colors ${
              aba === chave ? 'text-gold-700 border-b-2 border-gold-500' : 'text-dark-400 hover:text-dark-600'
            }`}
          >
            {titulo}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Spinner size={22} /></div>
      ) : aba === 'origens' ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-end gap-2">
            <Input
              label="Nova origem"
              placeholder="Ex: OLX, Cliente recorrente, Parceria"
              value={novoNome}
              maxLength={60}
              wrapperClassName="flex-1"
              onChange={(e) => setNovoNome(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleCriar() } }}
            />
            <Button variant="primary" leftIcon={<Plus size={14} />} onClick={handleCriar} loading={criando} disabled={!novoNome.trim()}>
              Cadastrar
            </Button>
          </div>

          <div className="flex flex-col divide-y divide-gold-50 rounded-xl border border-gold-100">
            {origens.map((origem) => (
              <div key={origem.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm text-dark-700">
                {editandoId === origem.id ? (
                  <>
                    <Input
                      autoFocus
                      aria-label={`Novo nome de ${origem.nome}`}
                      value={nomeEditado}
                      maxLength={60}
                      wrapperClassName="flex-1"
                      onChange={(e) => setNomeEditado(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); void handleRenomear(origem) }
                        if (e.key === 'Escape') setEditandoId(null)
                      }}
                    />
                    <Button variant="ghost" size="icon" loading={salvandoId === origem.id} disabled={!nomeEditado.trim()} onClick={() => void handleRenomear(origem)} aria-label="Salvar nome">
                      <Check size={14} />
                    </Button>
                    <Button variant="ghost" size="icon" disabled={salvandoId === origem.id} onClick={() => setEditandoId(null)} aria-label="Cancelar edição">
                      <X size={14} />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className={`min-w-0 truncate ${origem.ativo ? '' : 'text-dark-300 line-through'}`}>{origem.nome}</span>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {!origem.ativo && <Badge variant="gray" className="text-[10px]">Inativa</Badge>}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => { setEditandoId(origem.id); setNomeEditado(origem.nome) }}
                        aria-label={`Renomear ${origem.nome}`}
                      >
                        <Pencil size={13} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        loading={salvandoId === origem.id}
                        onClick={() => void handleAlternarAtivo(origem)}
                        aria-label={origem.ativo ? `Desativar ${origem.nome}` : `Reativar ${origem.nome}`}
                        title={origem.ativo ? 'Desativar (some das listas, mantém os registros)' : 'Reativar'}
                      >
                        {origem.ativo ? <EyeOff size={13} /> : <Eye size={13} />}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          <p className="text-xs text-dark-300">
            Renomear vale para todos os registros que já usam a origem. Desativar só tira a origem das
            listas de seleção — vendas, serviços e clientes antigos continuam com ela.
          </p>
        </div>
      ) : grupos.length === 0 ? (
        <p className="py-10 text-center text-sm text-dark-400">Nenhum registro com origem &quot;Outro&quot;.</p>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-dark-400">
            Textos digitados em &quot;Outro&quot; nas vendas, serviços e leads. Marque os que significam a mesma coisa
            e mova para uma origem cadastrada — eles passam a aparecer com esse nome nos relatórios.
          </p>

          <div className="flex flex-col divide-y divide-gold-50 rounded-xl border border-gold-100 max-h-[320px] overflow-y-auto">
            {grupos.map((grupo) => (
              <label key={grupo.chave} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-cream-50/60">
                <input
                  type="checkbox"
                  className="accent-gold-500"
                  checked={selecionados.has(grupo.chave)}
                  onChange={() => alternarSelecao(grupo.chave)}
                />
                <div className="flex-1 min-w-0">
                  <p className="truncate text-dark-700">{grupo.texto}</p>
                  <p className="text-[11px] text-dark-300">{resumoTabelas(grupo)}</p>
                </div>
                <span className="text-xs font-semibold text-dark-500">{grupo.quantidade}</span>
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); usarTextoComoNovaOrigem(grupo) }}
                  className="text-[11px] font-medium text-gold-700 hover:text-gold-800 whitespace-nowrap"
                >
                  Virar origem
                </button>
              </label>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-2 p-3 rounded-xl border border-gold-100 bg-cream-50">
            <div className="flex flex-col gap-1 flex-1">
              <label className="label-base">
                Mover {qtdSelecionada > 0 ? `${qtdSelecionada} registro(s)` : 'selecionados'} para
              </label>
              <select className="input-base" value={destinoId} onChange={(e) => setDestinoId(e.target.value)}>
                <option value="">Escolha a origem...</option>
                {destinos.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
                <option value={NOVA_ORIGEM}>+ Cadastrar nova origem</option>
              </select>
            </div>
            {destinoId === NOVA_ORIGEM && (
              <Input
                label="Nome da nova origem"
                value={destinoNovoNome}
                maxLength={60}
                wrapperClassName="flex-1"
                onChange={(e) => setDestinoNovoNome(e.target.value)}
              />
            )}
            <Button
              variant="primary"
              leftIcon={<ArrowRight size={14} />}
              loading={movendo}
              disabled={selecionados.size === 0 || !destinoId || (destinoId === NOVA_ORIGEM && !destinoNovoNome.trim())}
              onClick={handleMover}
            >
              Mover
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
