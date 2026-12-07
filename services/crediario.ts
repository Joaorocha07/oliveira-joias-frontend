import { supabase } from '@/lib/supabase'
import { calcularSaldoCrediario, formatDate, formatMoney, gerarDatasParcelas } from '@/utils'
import type { PagarParcelaFormData, EditarCrediarioFormData, EditarValorParcelaFormData } from '@/schemas/crediario'

async function recalcularSaldoCrediario(crediarioId: string): Promise<{ error: string | null }> {
  const { data: crediario, error: fetchError } = await supabase
    .from('crediario')
    .select('total, entrada, status')
    .eq('id', crediarioId)
    .single()

  if (fetchError) return { error: fetchError.message }

  const { data: parcelas, error: parcelasError } = await supabase
    .from('crediario_parcelas')
    .select('valor, valor_pago, status')
    .eq('crediario_id', crediarioId)

  if (parcelasError) return { error: parcelasError.message }

  // Mesmo critério da tela e dos relatórios: pagas e perdas saem do saldo
  const novoSaldo = calcularSaldoCrediario(crediario, parcelas)
  const novoStatus = crediario.status === 'cancelado'
    ? 'cancelado'
    : novoSaldo <= 0
      ? 'quitado'
      : 'em_dia'

  const { error: updateError } = await supabase
    .from('crediario')
    .update({ saldo: novoSaldo, status: novoStatus })
    .eq('id', crediarioId)

  return { error: updateError?.message ?? null }
}

function mensagemErroPerda(message: string): string {
  if (message.includes('parcela_status') && message.includes('perda')) {
    return 'O status "Não Pago / Perda" ainda não existe no banco. Rode a migration .claude/migrations/crediario_parcela_perda.sql no Supabase.'
  }
  return message
}

export async function pagarParcela(
  parcelaId: string,
  crediarioId: string,
  data: PagarParcelaFormData,
  userId: string,
): Promise<{ error: string | null }> {
  // Update parcela — só se ainda estiver em aberto. Evita lançamento duplicado no
  // caixa (clique duplo / dois usuários) e recebimento de parcela baixada como perda.
  const { data: atualizadas, error: parcelaError } = await supabase
    .from('crediario_parcelas')
    .update({
      status: 'pago',
      valor_pago: data.valor_pago,
      data_pagamento: data.data_pagamento,
      forma_pagamento: data.forma_pagamento,
      observacoes: data.observacoes || null,
      recebido_por: userId,
    })
    .eq('id', parcelaId)
    .in('status', ['pendente', 'vencido'])
    .select('id')

  if (parcelaError) return { error: parcelaError.message }
  if (!atualizadas || atualizadas.length === 0) {
    return { error: 'Esta parcela já foi paga, cancelada ou baixada como perda. Atualize a tela.' }
  }

  // Recompute saldo from source of truth — parcela already updated above
  const saldoResult = await recalcularSaldoCrediario(crediarioId)
  if (saldoResult.error) return saldoResult

  // Lançamento
  await supabase.from('lancamentos').insert({
    tipo: 'entrada',
    descricao: 'Pagamento parcela crediário',
    valor: data.valor_pago,
    data_lancamento: data.data_pagamento,
    forma_pagamento: data.forma_pagamento,
    referencia_id: parcelaId,
    referencia_tipo: 'crediario_parcela',
    created_by: userId,
  })

  return { error: null }
}

export async function editarPagamentoParcela(
  parcelaId: string,
  crediarioId: string,
  data: PagarParcelaFormData,
  userId: string,
): Promise<{ error: string | null }> {
  const { error: parcelaError } = await supabase
    .from('crediario_parcelas')
    .update({
      valor_pago: data.valor_pago,
      data_pagamento: data.data_pagamento,
      forma_pagamento: data.forma_pagamento,
      observacoes: data.observacoes || null,
      recebido_por: userId,
    })
    .eq('id', parcelaId)
    .eq('status', 'pago')

  if (parcelaError) return { error: parcelaError.message }

  const saldoResult = await recalcularSaldoCrediario(crediarioId)
  if (saldoResult.error) return saldoResult

  const { data: lancamentos, error: lancamentoFetchError } = await supabase
    .from('lancamentos')
    .select('id')
    .eq('referencia_id', parcelaId)
    .eq('referencia_tipo', 'crediario_parcela')

  if (lancamentoFetchError) return { error: lancamentoFetchError.message }

  if (lancamentos && lancamentos.length > 0) {
    const { error: lancamentoError } = await supabase
      .from('lancamentos')
      .update({
        valor: data.valor_pago,
        data_lancamento: data.data_pagamento,
        forma_pagamento: data.forma_pagamento,
        observacoes: data.observacoes || null,
        editado: true,
        updated_by: userId,
      })
      .eq('referencia_id', parcelaId)
      .eq('referencia_tipo', 'crediario_parcela')

    return { error: lancamentoError?.message ?? null }
  }

  const { error: insertLancamentoError } = await supabase.from('lancamentos').insert({
    tipo: 'entrada',
    descricao: 'Pagamento parcela crediario',
    valor: data.valor_pago,
    data_lancamento: data.data_pagamento,
    forma_pagamento: data.forma_pagamento,
    referencia_id: parcelaId,
    referencia_tipo: 'crediario_parcela',
    observacoes: data.observacoes || null,
    created_by: userId,
    updated_by: userId,
    editado: true,
  })

  return { error: insertLancamentoError?.message ?? null }
}

export async function editarValorParcela(
  parcelaId: string,
  crediarioId: string,
  data: EditarValorParcelaFormData,
): Promise<{ error: string | null }> {
  const { data: parcelaAtual, error: parcelaFetchError } = await supabase
    .from('crediario_parcelas')
    .select('valor_pago, status')
    .eq('id', parcelaId)
    .eq('crediario_id', crediarioId)
    .single()

  if (parcelaFetchError) return { error: parcelaFetchError.message }

  if (parcelaAtual.status === 'perda') {
    return { error: 'Parcela baixada como perda. Reverta a perda antes de alterar o valor.' }
  }

  if (parcelaAtual.status === 'pago' && data.valor < (parcelaAtual.valor_pago ?? 0)) {
    return { error: 'Valor da parcela nao pode ser menor que o valor ja recebido.' }
  }

  const { error: parcelaError } = await supabase
    .from('crediario_parcelas')
    .update({ valor: data.valor })
    .eq('id', parcelaId)
    .eq('crediario_id', crediarioId)

  if (parcelaError) return { error: parcelaError.message }

  const { data: crediario, error: crediarioFetchError } = await supabase
    .from('crediario')
    .select('entrada, num_parcelas, venda_id, venda:vendas(id, desconto)')
    .eq('id', crediarioId)
    .single()

  if (crediarioFetchError) return { error: crediarioFetchError.message }

  const { data: parcelas, error: parcelasError } = await supabase
    .from('crediario_parcelas')
    .select('valor, valor_pago, status')
    .eq('crediario_id', crediarioId)

  if (parcelasError) return { error: parcelasError.message }

  const totalParcelas = (parcelas ?? []).reduce((sum, p) => sum + (p.valor ?? 0), 0)
  const novoTotal = Math.round(((crediario.entrada ?? 0) + totalParcelas) * 100) / 100
  const novoSaldo = calcularSaldoCrediario({ total: novoTotal, entrada: crediario.entrada ?? 0 }, parcelas)
  const novoStatus = novoSaldo <= 0 ? 'quitado' : 'em_dia'
  const valorParcela = Math.round((totalParcelas / Math.max(1, crediario.num_parcelas ?? 1)) * 100) / 100

  const { error: crediarioUpdateError } = await supabase
    .from('crediario')
    .update({
      total: novoTotal,
      saldo: novoSaldo,
      valor_parcela: valorParcela,
      status: novoStatus,
    })
    .eq('id', crediarioId)

  if (crediarioUpdateError) return { error: crediarioUpdateError.message }

  const crediarioTyped = crediario as unknown as {
    entrada: number
    venda_id: string | null
    venda: { id: string; desconto: number } | { id: string; desconto: number }[] | null
  }
  const vendaRaw = crediarioTyped.venda
  const venda = (Array.isArray(vendaRaw) ? vendaRaw[0] : vendaRaw) ?? null

  if (crediarioTyped.venda_id) {
    const desconto = venda?.desconto ?? 0
    const { error: vendaError } = await supabase
      .from('vendas')
      .update({
        subtotal: Math.round((novoTotal + desconto) * 100) / 100,
        total: novoTotal,
        valor_pago: Math.min(crediarioTyped.entrada ?? 0, novoTotal),
      })
      .eq('id', crediarioTyped.venda_id)

    if (vendaError) return { error: vendaError.message }
  }

  return { error: null }
}

export async function updateCrediario(
  crediarioId: string,
  data: EditarCrediarioFormData,
): Promise<{ error: string | null }> {
  const { data: parcelasPagas, error: checkError } = await supabase
    .from('crediario_parcelas')
    .select('id')
    .eq('crediario_id', crediarioId)
    .eq('status', 'pago')

  if (checkError) return { error: checkError.message }
  if (parcelasPagas && parcelasPagas.length > 0) {
    return { error: `${parcelasPagas.length} parcela(s) já pagas. Não é possível editar as condições.` }
  }

  // Editar as condições recria todas as parcelas — apagaria o histórico das perdas
  // (filtro em JS: .eq('status', 'perda') quebraria antes da migration do enum)
  const { data: parcelasStatus, error: perdaCheckError } = await supabase
    .from('crediario_parcelas')
    .select('status')
    .eq('crediario_id', crediarioId)

  if (perdaCheckError) return { error: perdaCheckError.message }
  const parcelasPerda = (parcelasStatus ?? []).filter((p) => p.status === 'perda')
  if (parcelasPerda.length > 0) {
    return { error: `${parcelasPerda.length} parcela(s) baixada(s) como perda. Não é possível editar as condições.` }
  }

  const { data: crediario, error: fetchError } = await supabase
    .from('crediario')
    .select('cliente_id, created_at, venda_id, venda:vendas(id, numero, data_venda, desconto)')
    .eq('id', crediarioId)
    .single()

  if (fetchError) return { error: fetchError.message }

  const saldo = Math.max(0, data.total - data.entrada)
  const valorParcela = Math.round((saldo / data.num_parcelas) * 100) / 100

  const { error: deleteError } = await supabase
    .from('crediario_parcelas')
    .delete()
    .eq('crediario_id', crediarioId)

  if (deleteError) return { error: deleteError.message }

  const crediarioTyped = crediario as unknown as {
    cliente_id: string; created_at: string; venda_id: string
    venda: { id: string; numero: number; data_venda: string; desconto: number } | { id: string; numero: number; data_venda: string; desconto: number }[] | null
  }
  const vendaRaw = crediarioTyped.venda
  const venda = (Array.isArray(vendaRaw) ? vendaRaw[0] : vendaRaw) ?? null
  const dataVenda = venda?.data_venda ?? null
  const dataReferencia = dataVenda ? new Date(dataVenda) : new Date(crediario.created_at)
  const datas = gerarDatasParcelas(data.num_parcelas, data.dia_vencimento, dataReferencia)
  const { error: insertError } = await supabase
    .from('crediario_parcelas')
    .insert(
      datas.map((dataVenc, i) => ({
        crediario_id: crediarioId,
        cliente_id: crediario.cliente_id,
        numero: i + 1,
        valor: valorParcela,
        valor_pago: 0,
        data_vencimento: dataVenc,
        data_pagamento: null,
        forma_pagamento: null,
        status: 'pendente',
      })),
    )

  if (insertError) return { error: insertError.message }

  const { error: updateError } = await supabase
    .from('crediario')
    .update({
      total: data.total,
      entrada: data.entrada,
      saldo,
      num_parcelas: data.num_parcelas,
      valor_parcela: valorParcela,
      dia_vencimento: data.dia_vencimento,
    })
    .eq('id', crediarioId)

  if (updateError) return { error: updateError.message }

  if (crediarioTyped.venda_id) {
    const desconto = venda?.desconto ?? 0
    const { error: vendaError } = await supabase
      .from('vendas')
      .update({
        subtotal: Math.round((data.total + desconto) * 100) / 100,
        total: data.total,
        valor_pago: Math.min(data.entrada, data.total),
      })
      .eq('id', crediarioTyped.venda_id)

    if (vendaError) return { error: vendaError.message }

    const { data: lancamentosEntrada, error: lancamentoFetchError } = await supabase
      .from('lancamentos')
      .select('id')
      .eq('referencia_id', crediarioTyped.venda_id)
      .eq('referencia_tipo', 'venda')
      .like('descricao', 'Entrada crediario Venda #%')

    if (lancamentoFetchError) return { error: lancamentoFetchError.message }

    if (data.entrada > 0 && lancamentosEntrada && lancamentosEntrada.length > 0) {
      const { error: lancamentoError } = await supabase
        .from('lancamentos')
        .update({
          valor: data.entrada,
          data_lancamento: dataVenda ?? new Date().toISOString().slice(0, 10),
          forma_pagamento: 'crediario',
        })
        .eq('referencia_id', crediarioTyped.venda_id)
        .eq('referencia_tipo', 'venda')
        .like('descricao', 'Entrada crediario Venda #%')

      if (lancamentoError) return { error: lancamentoError.message }
    }

    if (data.entrada > 0 && (!lancamentosEntrada || lancamentosEntrada.length === 0)) {
      const { error: insertLancamentoError } = await supabase.from('lancamentos').insert({
        tipo: 'entrada',
        descricao: `Entrada crediario Venda #${venda?.numero ?? ''}`.trim(),
        valor: data.entrada,
        data_lancamento: dataVenda ?? new Date().toISOString().slice(0, 10),
        forma_pagamento: 'crediario',
        referencia_id: crediarioTyped.venda_id,
        referencia_tipo: 'venda',
      })

      if (insertLancamentoError) return { error: insertLancamentoError.message }
    }

    if (data.entrada <= 0 && lancamentosEntrada && lancamentosEntrada.length > 0) {
      const { error: deleteLancamentoError } = await supabase
        .from('lancamentos')
        .delete()
        .eq('referencia_id', crediarioTyped.venda_id)
        .eq('referencia_tipo', 'venda')
        .like('descricao', 'Entrada crediario Venda #%')

      if (deleteLancamentoError) return { error: deleteLancamentoError.message }
    }
  }

  return { error: null }
}

// ── Baixa manual de parcela: Não Pago / Perda ───────────────────────────
// Decisão sempre manual e por parcela (sem baixa automática por atraso). A parcela
// continua gravada; só deixa de compor o saldo a receber. Não mexe no Caixa.

interface ParcelaParaHistorico {
  id: string
  numero: number
  valor: number
  status: string
  data_vencimento: string
  cliente_id: string
  crediario: { venda: { numero: number } | { numero: number }[] | null } | { venda: { numero: number } | { numero: number }[] | null }[] | null
}

async function buscarParcelaParaHistorico(
  parcelaId: string,
  crediarioId: string,
): Promise<{ data: ParcelaParaHistorico | null; error: string | null }> {
  const { data, error } = await supabase
    .from('crediario_parcelas')
    .select('id, numero, valor, status, data_vencimento, cliente_id, crediario:crediario(venda:vendas(numero))')
    .eq('id', parcelaId)
    .eq('crediario_id', crediarioId)
    .single()

  if (error) return { data: null, error: error.message }
  return { data: data as unknown as ParcelaParaHistorico, error: null }
}

function descreverParcela(parcela: ParcelaParaHistorico): string {
  const crediarioRaw = parcela.crediario
  const crediario = Array.isArray(crediarioRaw) ? crediarioRaw[0] : crediarioRaw
  const vendaRaw = crediario?.venda ?? null
  const venda = Array.isArray(vendaRaw) ? vendaRaw[0] : vendaRaw
  const origem = venda?.numero ? ` da Venda #${venda.numero}` : ''
  return `Parcela ${String(parcela.numero).padStart(2, '0')}${origem} (${formatMoney(parcela.valor)}, venc. ${formatDate(parcela.data_vencimento)})`
}

async function registrarHistoricoParcela(
  clienteId: string,
  descricao: string,
  userId: string,
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('cliente_timeline').insert({
    cliente_id: clienteId,
    tipo: 'sistema',
    descricao,
    created_by: userId,
  })
  return { error: error?.message ?? null }
}

export async function marcarParcelaComoPerda(
  parcelaId: string,
  crediarioId: string,
  motivo: string,
  userId: string,
): Promise<{ error: string | null }> {
  const { data: parcela, error: fetchError } = await buscarParcelaParaHistorico(parcelaId, crediarioId)
  if (fetchError || !parcela) return { error: fetchError ?? 'Parcela não encontrada.' }
  if (parcela.status === 'pago') return { error: 'Parcela já paga não pode ser marcada como perda.' }
  if (parcela.status === 'perda') return { error: 'Parcela já está marcada como perda.' }
  if (parcela.status === 'cancelado') return { error: 'Parcela cancelada não pode ser marcada como perda.' }

  const motivoLimpo = motivo.trim() || null
  const { data: atualizadas, error: updateError } = await supabase
    .from('crediario_parcelas')
    .update({
      status: 'perda',
      perda_em: new Date().toISOString(),
      perda_por: userId,
      perda_motivo: motivoLimpo,
    })
    .eq('id', parcelaId)
    .in('status', ['pendente', 'vencido'])
    .select('id')

  if (updateError) return { error: mensagemErroPerda(updateError.message) }
  if (!atualizadas || atualizadas.length === 0) {
    return { error: 'A parcela mudou de status enquanto você editava. Atualize a tela.' }
  }

  const saldoResult = await recalcularSaldoCrediario(crediarioId)
  if (saldoResult.error) return saldoResult

  return registrarHistoricoParcela(
    parcela.cliente_id,
    `${descreverParcela(parcela)} marcada como Não Pago / Perda${motivoLimpo ? ` — motivo: ${motivoLimpo}` : ''}`,
    userId,
  )
}

export async function reverterPerdaParcela(
  parcelaId: string,
  crediarioId: string,
  userId: string,
): Promise<{ error: string | null }> {
  const { data: parcela, error: fetchError } = await buscarParcelaParaHistorico(parcelaId, crediarioId)
  if (fetchError || !parcela) return { error: fetchError ?? 'Parcela não encontrada.' }
  if (parcela.status !== 'perda') return { error: 'Parcela não está marcada como perda.' }

  const { data: atualizadas, error: updateError } = await supabase
    .from('crediario_parcelas')
    .update({ status: 'pendente', perda_em: null, perda_por: null, perda_motivo: null })
    .eq('id', parcelaId)
    .eq('status', 'perda')
    .select('id')

  if (updateError) return { error: updateError.message }
  if (!atualizadas || atualizadas.length === 0) {
    return { error: 'A parcela mudou de status enquanto você editava. Atualize a tela.' }
  }

  const saldoResult = await recalcularSaldoCrediario(crediarioId)
  if (saldoResult.error) return saldoResult

  return registrarHistoricoParcela(
    parcela.cliente_id,
    `${descreverParcela(parcela)}: perda revertida — parcela voltou para cobrança`,
    userId,
  )
}

export async function excluirParcela(
  parcelaId: string,
  crediarioId: string,
  userId: string,
): Promise<{ error: string | null }> {
  const { data: parcela, error: fetchError } = await buscarParcelaParaHistorico(parcelaId, crediarioId)
  if (fetchError || !parcela) return { error: fetchError ?? 'Parcela não encontrada.' }
  if (parcela.status === 'pago') {
    return { error: 'Parcela paga tem lançamento no caixa e não pode ser excluída.' }
  }

  const { data: crediario, error: crediarioError } = await supabase
    .from('crediario')
    .select('total, num_parcelas')
    .eq('id', crediarioId)
    .single()

  if (crediarioError) return { error: crediarioError.message }

  // Registra antes de apagar: se o histórico falhar, nada é excluído
  const historico = await registrarHistoricoParcela(
    parcela.cliente_id,
    `${descreverParcela(parcela)} excluída do crediário`,
    userId,
  )
  if (historico.error) return historico

  const { data: excluidas, error: deleteError } = await supabase
    .from('crediario_parcelas')
    .delete()
    .eq('id', parcelaId)
    .neq('status', 'pago')
    .select('id')

  if (deleteError) return { error: deleteError.message }
  if (!excluidas || excluidas.length === 0) {
    return { error: 'Não foi possível excluir a parcela (já paga ou sem permissão).' }
  }

  // Parcela excluída deixa de ser devida: sai do total do crediário
  const { error: totalError } = await supabase
    .from('crediario')
    .update({
      total: Math.max(0, Math.round(((crediario.total ?? 0) - (parcela.valor ?? 0)) * 100) / 100),
      num_parcelas: Math.max(0, (crediario.num_parcelas ?? 1) - 1),
    })
    .eq('id', crediarioId)

  if (totalError) return { error: totalError.message }

  return recalcularSaldoCrediario(crediarioId)
}
