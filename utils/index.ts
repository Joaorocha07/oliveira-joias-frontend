import { format, parseISO, isValid, isBefore, startOfDay, differenceInCalendarDays } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type {
  FormaPagamento, VendaStatus, ServicoStatus,
  ParcelaStatus, CrediarioStatus, ProdutoCategoria,
  StatusFunil, ProdutoInteresse, FollowUpStatus, StatusQualificacao,
  AnaliseLucroVenda, UserRole,
} from '@/types'

// ── FORMATAÇÃO MONETÁRIA ───────────────────────────────────────
export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'R$ 0,00'
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

export function parseMoney(str: string): number {
  return parseFloat(str.replace(/[R$\s.]/g, '').replace(',', '.')) || 0
}

// ── FORMATAÇÃO DE DATA ─────────────────────────────────────────
export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return '—'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    if (!isValid(d)) return '—'
    return format(d, 'dd/MM/yyyy', { locale: ptBR })
  } catch {
    return '—'
  }
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return '—'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    if (!isValid(d)) return '—'
    return format(d, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
  } catch {
    return '—'
  }
}

export function toInputDate(date: string | null | undefined): string {
  if (!date) return ''
  try {
    const d = parseISO(date)
    if (!isValid(d)) return ''
    return format(d, 'yyyy-MM-dd')
  } catch {
    return ''
  }
}

export function today(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

// ── LABELS ─────────────────────────────────────────────────────
export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Administrador',
  vendedor: 'Vendedor',
  caixa: 'Caixa',
  visualizador: 'Visualizador',
}

export const FORMA_PAGAMENTO_LABEL: Record<FormaPagamento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  cartao_debito: 'Cartão Débito',
  cartao_credito: 'Cartão Crédito',
  crediario: 'Crediário',
  transferencia: 'Transferência',
  cheque: 'Cheque',
  misto: 'Misto',
}

export const VENDA_STATUS_LABEL: Record<VendaStatus, string> = {
  orcamento: 'Orçamento',
  pendente: 'Pendente',
  pago: 'Pago',
  crediario: 'Crediário',
  cancelado: 'Cancelado',
}

export const SERVICO_STATUS_LABEL: Record<ServicoStatus, string> = {
  orcamento: 'Orçamento',
  aguardando: 'Aguardando',
  em_andamento: 'Em Andamento',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
}

export const PARCELA_STATUS_LABEL: Record<ParcelaStatus, string> = {
  pendente: 'Pendente',
  pago: 'Pago',
  vencido: 'Vencido',
  cancelado: 'Cancelado',
  perda: 'Não Pago / Perda',
}

export const CREDIARIO_STATUS_LABEL: Record<CrediarioStatus, string> = {
  em_dia: 'Em Dia',
  vencido: 'Atrasado',
  quitado: 'Quitado',
  cancelado: 'Cancelado',
}

export const PRODUTO_CATEGORIA_LABEL: Record<ProdutoCategoria, string> = {
  anel: 'Anel',
  colar: 'Colar',
  brinco: 'Brinco',
  pulseira: 'Pulseira',
  alianca: 'Aliança',
  pingente: 'Pingente',
  relogio: 'Relógio',
  kit: 'Kit',
  outro: 'Outro',
}

export const STATUS_FUNIL_COR: Record<StatusFunil, string> = {
  novo_lead: '#22C55E',
  primeiro_atendimento: '#3B82F6',
  orcamento: '#F97316',
  negociacao: '#8B5CF6',
  follow_up: '#EC4899',
  pedido_confirmado: '#EAB308',
  producao: '#6366F1',
  pedido_entregue: '#5B8C5B',
  pos_venda: '#14B8A6',
  lead_perdido: '#C75B5B',
}

export const STATUS_FUNIL_LABEL: Record<StatusFunil, string> = {
  novo_lead: 'Novo Lead',
  primeiro_atendimento: 'Primeiro Atendimento',
  orcamento: 'Orçamento',
  negociacao: 'Negociação',
  follow_up: 'Follow-up',
  pedido_confirmado: 'Pedido Confirmado',
  producao: 'Produção',
  pedido_entregue: 'Pedido Entregue',
  pos_venda: 'Pós-venda',
  lead_perdido: 'Lead Perdido',
}

// Ordem das colunas do Kanban — "lead_perdido" sempre por último
export const STATUS_FUNIL_ORDEM: StatusFunil[] = [
  'novo_lead', 'primeiro_atendimento', 'orcamento', 'negociacao', 'follow_up',
  'pedido_confirmado', 'producao', 'pedido_entregue', 'pos_venda', 'lead_perdido',
]

export const PRODUTO_INTERESSE_LABEL: Record<ProdutoInteresse, string> = {
  alianca_prata: 'Aliança de Prata',
  alianca_ouro: 'Aliança de Ouro',
  alianca_moeda_antiga: 'Aliança de Moeda Antiga',
  alianca_aco: 'Aliança de Aço',
  semijoias: 'Semi Joias',
  outro: 'Outro',
}

export const FOLLOWUP_STATUS_LABEL: Record<FollowUpStatus, string> = {
  pendente: 'Pendente',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
}

// Seção 3 do documento — status de qualificação/atendimento, independente do
// estágio no funil (Kanban). Cores seguem os "circulos coloridos" do doc.
export const STATUS_QUALIFICACAO_LABEL: Record<StatusQualificacao, string> = {
  novo_lead: 'Novo Lead',
  em_atendimento: 'Em Atendimento',
  fazendo_orcamento: 'Fazendo Orçamento',
  interessado: 'Interessado',
  aguardando_resposta: 'Aguardando Resposta',
  follow_up_agendado: 'Follow-up Agendado',
  venda_concluida: 'Venda Concluída',
  lead_perdido: 'Lead Perdido',
  nao_respondeu: 'Não Respondeu',
}

export const STATUS_QUALIFICACAO_COR: Record<StatusQualificacao, string> = {
  novo_lead: '#22C55E',
  em_atendimento: '#D4A72C',
  fazendo_orcamento: '#F97316',
  interessado: '#5B8EB8',
  aguardando_resposta: '#8B5CF6',
  follow_up_agendado: '#92603A',
  venda_concluida: '#5B8C5B',
  lead_perdido: '#C75B5B',
  nao_respondeu: '#4B5563',
}

// ── CPF / CNPJ / TELEFONE ──────────────────────────────────────
export function formatCPF(cpf: string): string {
  const n = cpf.replace(/\D/g, '')
  return n.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

export function formatCNPJ(cnpj: string): string {
  const n = cnpj.replace(/\D/g, '')
  return n.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
}

export function formatPhone(phone: string): string {
  const n = phone.replace(/\D/g, '')
  if (n.length === 11) return n.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
  if (n.length === 10) return n.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3')
  return phone
}

// ── WHATSAPP ───────────────────────────────────────────────────
export function buildWhatsAppLink(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.length <= 11 ? `55${digits}` : digits
  const query = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${withCountry}${query}`
}

// ── INICIAIS ───────────────────────────────────────────────────
export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

// ── NÚMEROS ────────────────────────────────────────────────────
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100
}

// ── ANÁLISE DE LUCRO DA VENDA ──────────────────────────────────
interface VendaCustoInput {
  tipo: 'normal' | 'livre'
  custo_livre?: number | null
  itens?: { custo_unitario: number | null; quantidade: number | null }[] | null
}

// Custo dos produtos vendidos (CMV): custo_unitario gravado no item no momento da venda,
// ou custo_livre na venda livre.
export function calcularCustoProdutosVenda(venda: VendaCustoInput): number {
  if (venda.tipo === 'livre') return round2(venda.custo_livre ?? 0)
  return round2((venda.itens ?? []).reduce((sum, i) => sum + (i.custo_unitario ?? 0) * (i.quantidade ?? 0), 0))
}

export function calcularLucroVenda(
  faturamento: number,
  custoProdutos: number,
  custosAdicionais: number,
): AnaliseLucroVenda {
  const lucro = round2(faturamento - custoProdutos - custosAdicionais)
  return {
    faturamento: round2(faturamento),
    custoProdutos: round2(custoProdutos),
    custosAdicionais: round2(custosAdicionais),
    lucro,
    margem: faturamento > 0 ? (lucro / faturamento) * 100 : 0,
  }
}

// Análise completa de uma venda já gravada (total + itens/custo_livre + custos adicionais)
export function analisarLucroVenda(
  venda: VendaCustoInput & { total: number; custos?: { valor: number }[] | null },
): AnaliseLucroVenda {
  return calcularLucroVenda(
    venda.total,
    calcularCustoProdutosVenda(venda),
    (venda.custos ?? []).reduce((sum, c) => sum + (c.valor ?? 0), 0),
  )
}

// ── STATUS → BADGE VARIANT ─────────────────────────────────────
type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'gray' | 'gold'

export function vendaStatusVariant(status: VendaStatus): BadgeVariant {
  const map: Record<VendaStatus, BadgeVariant> = {
    orcamento: 'gray',
    pendente: 'warning',
    pago: 'success',
    crediario: 'info',
    cancelado: 'danger',
  }
  return map[status]
}

export function servicoStatusVariant(status: ServicoStatus): BadgeVariant {
  const map: Record<ServicoStatus, BadgeVariant> = {
    orcamento: 'gray',
    aguardando: 'warning',
    em_andamento: 'info',
    concluido: 'success',
    cancelado: 'danger',
  }
  return map[status]
}

export function followUpStatusVariant(status: FollowUpStatus): BadgeVariant {
  const map: Record<FollowUpStatus, BadgeVariant> = {
    pendente: 'warning',
    concluido: 'success',
    cancelado: 'gray',
  }
  return map[status]
}

export function statusFunilVariant(status: StatusFunil): BadgeVariant {
  const map: Record<StatusFunil, BadgeVariant> = {
    novo_lead: 'gray',
    primeiro_atendimento: 'info',
    orcamento: 'info',
    negociacao: 'warning',
    follow_up: 'warning',
    pedido_confirmado: 'gold',
    producao: 'gold',
    pedido_entregue: 'success',
    pos_venda: 'success',
    lead_perdido: 'danger',
  }
  return map[status]
}

export function parcelaStatusVariant(status: ParcelaStatus): BadgeVariant {
  const map: Record<ParcelaStatus, BadgeVariant> = {
    pendente: 'warning',
    pago: 'success',
    vencido: 'danger',
    cancelado: 'gray',
    perda: 'gray',
  }
  return map[status]
}

export function crediarioStatusVariant(status: CrediarioStatus): BadgeVariant {
  const map: Record<CrediarioStatus, BadgeVariant> = {
    em_dia: 'success',
    vencido: 'danger',
    quitado: 'gray',
    cancelado: 'gray',
  }
  return map[status]
}

// ── GERAR DATAS DE PARCELAS ────────────────────────────────────
export function gerarDatasParcelas(
  numParcelas: number,
  diaVencimento: number,
  dataBase?: Date,
  forcarProximoMes = false
): string[] {
  const base = dataBase || new Date()
  const dates: string[] = []
  // Este mês se diaVencimento >= dia da base; próximo mês se já passou ou forçado
  const startOffset = !forcarProximoMes && base.getDate() <= diaVencimento ? 0 : 1
  for (let i = 0; i < numParcelas; i++) {
    const d = new Date(base.getFullYear(), base.getMonth() + startOffset + i, diaVencimento)
    dates.push(format(d, 'yyyy-MM-dd'))
  }
  return dates
}

export function parcelaVencida(dataVencimento: string): boolean {
  return isBefore(startOfDay(parseISO(dataVencimento)), startOfDay(new Date()))
}

// ── CREDIÁRIO: CRITÉRIO ÚNICO DE SALDO ─────────────────────────
// Parcela "em aberto" = ainda há expectativa de recebimento. Pagas, canceladas e
// baixadas como perda (decisão manual do usuário) ficam de fora.
interface ParcelaSaldoInput {
  status: ParcelaStatus | string
  valor?: number | null
  valor_pago?: number | null
}

export function parcelaEmAberto(parcela: Pick<ParcelaSaldoInput, 'status'>): boolean {
  return parcela.status !== 'pago' && parcela.status !== 'cancelado' && parcela.status !== 'perda'
}

export function totalPerdasCrediario(parcelas: ParcelaSaldoInput[] | null | undefined): number {
  return (parcelas ?? [])
    .filter((p) => p.status === 'perda')
    .reduce((sum, p) => sum + (p.valor ?? 0), 0)
}

/**
 * Saldo a receber do crediário: total − entrada − recebido nas parcelas − perdas.
 * Mesma regra em services/crediario.ts (persistida em crediario.saldo), tela de
 * Crediário, Painel Geral e Relatórios.
 */
export function calcularSaldoCrediario(
  crediario: { total: number; entrada: number },
  parcelas: ParcelaSaldoInput[] | null | undefined,
): number {
  const lista = parcelas ?? []
  const totalPago = lista
    .filter((p) => p.status === 'pago')
    .reduce((sum, p) => sum + (p.valor_pago ?? 0), 0)
  const saldo = (crediario.total ?? 0) - (crediario.entrada ?? 0) - totalPago - totalPerdasCrediario(lista)
  return Math.max(0, Math.round(saldo * 100) / 100)
}

// ── ORÇAMENTOS: CONDIÇÃO DE PAGAMENTO ──────────────────────────
// Regra fixa: Ouro → +20% em 12x sem juros. Outros materiais → +10% em 3x sem
// juros. Valor da parcela sempre arredondado para o número inteiro mais
// próximo (sem centavos).
export function calcularCondicaoOrcamento(valorVista: number, material: string | null | undefined) {
  const isOuro = /ouro/i.test(material ?? '')
  const percentual = isOuro ? 20 : 10
  const parcelas = isOuro ? 12 : 3
  const valorParcelado = round2(valorVista * (1 + percentual / 100))
  const valorParcela = Math.round(valorParcelado / parcelas)
  return { percentual, parcelas, valorParcelado, valorParcela }
}

// ── CRM: LEAD SCORE ─────────────────────────────────────────────
interface LeadScoreInput {
  data_casamento?: string | null
  data_noivado?: string | null
  modelo_desejado?: string | null
  valor_pretendido?: number | null
  numeracao?: string | null
  perguntou_pagamento?: boolean
  solicitou_gravacao?: boolean
  demonstrou_intencao?: boolean
}

function dataProxima(data: string | null | undefined, dias: number): boolean {
  if (!data) return false
  try {
    const diff = differenceInCalendarDays(parseISO(data), startOfDay(new Date()))
    return diff >= 0 && diff <= dias
  } catch {
    return false
  }
}

// Heurística simples: cada sinal de intenção de compra soma 1 ponto (máx. 7),
// convertido para 1–5 estrelas. Não persiste em trigger — recalculado a cada save.
export function calcularLeadScore(lead: LeadScoreInput): number {
  let pontos = 0
  if (dataProxima(lead.data_casamento, 90) || dataProxima(lead.data_noivado, 90)) pontos++
  if (lead.modelo_desejado) pontos++
  if (lead.valor_pretendido) pontos++
  if (lead.numeracao) pontos++
  if (lead.perguntou_pagamento) pontos++
  if (lead.solicitou_gravacao) pontos++
  if (lead.demonstrou_intencao) pontos++
  return clamp(Math.ceil((pontos / 7) * 5), 1, 5)
}

// ── TEMPO RELATIVO (CRM) ───────────────────────────────────────
export function formatRelativeTime(dateStr: string | null | undefined): string {
  if (!dateStr) return ''
  try {
    const date = parseISO(dateStr)
    if (!isValid(date)) return ''
    const diffMs = Date.now() - date.getTime()
    const diffMins = Math.floor(diffMs / 60_000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)
    if (diffMins < 1) return 'agora'
    if (diffMins < 60) return `${diffMins}min`
    if (diffHours < 24) return `${diffHours}h`
    if (diffDays === 1) return 'ontem'
    if (diffDays < 7) return `${diffDays}d`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}sem`
    return `${Math.floor(diffDays / 30)}m`
  } catch {
    return ''
  }
}

// ── CATEGORIAS DE DESPESA ──────────────────────────────────────
export const CATEGORIAS_DESPESA = [
  'Reposição / aumento de estoque',
  'Investimentos',
  'Contas fixas',
  'Pró-labore',
  'Retiradas pessoais',
  'Marketing',
  'Comissão',
  'Serviços',
  'Transporte',
  'Logística',
  'Comida',
  'Limpeza / manutenção da loja',
  'Outros',
] as const

export type CategoriaDespesa = typeof CATEGORIAS_DESPESA[number]

// ── EXPORTAÇÃO CSV (Excel) ──────────────────────────────────────
export function exportarCsv(nomeArquivo: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escapar = (valor: string | number | null | undefined) => {
    const texto = String(valor ?? '')
    return /[";\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
  }
  const linhas = [headers, ...rows].map((linha) => linha.map(escapar).join(';'))
  const conteudo = '﻿' + linhas.join('\r\n')
  const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nomeArquivo.endsWith('.csv') ? nomeArquivo : `${nomeArquivo}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
