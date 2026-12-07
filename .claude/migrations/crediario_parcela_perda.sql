-- Baixa manual de parcela do crediário como "Não pago / Perda".
--
-- Regras (ver services/crediario.ts → marcarParcelaComoPerda / reverterPerdaParcela / excluirParcela):
--   * Decisão sempre manual, parcela a parcela (sem baixa automática por atraso).
--   * Parcela em 'perda' não entra no saldo/crediário pendente, não é recebimento
--     e não gera lançamento no Caixa. Continua gravada para histórico/auditoria.
--   * Cada marcação, reversão ou exclusão grava um evento em cliente_timeline.

-- 1. Novo valor no enum de status da parcela
alter type parcela_status add value if not exists 'perda';

-- 2. Rastro de quando/quem/por que a parcela foi baixada como perda
alter table public.crediario_parcelas
  add column if not exists perda_em timestamptz,
  add column if not exists perda_por uuid references public.profiles(id) on delete set null,
  add column if not exists perda_motivo text;

comment on column public.crediario_parcelas.perda_em is
  'Quando a parcela foi marcada manualmente como Não pago / Perda (null se não é perda).';
comment on column public.crediario_parcelas.perda_por is
  'Usuário (profiles.id) que marcou a parcela como perda.';
comment on column public.crediario_parcelas.perda_motivo is
  'Justificativa informada ao marcar a parcela como perda.';
