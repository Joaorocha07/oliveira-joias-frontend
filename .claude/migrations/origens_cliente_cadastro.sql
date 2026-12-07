-- Cadastro de origens de cliente pelo sistema (catálogo origens_cliente).
--
-- * Qualquer usuário logado pode CRIAR uma origem nova direto no campo "Origem do cliente"
--   (venda, serviço, lead) — botão "+ Nova origem".
-- * Só admin renomeia / ativa / desativa (modal "Gerenciar origens"). Não há exclusão:
--   desativar tira a origem das listas sem quebrar vendas/serviços/clientes antigos.
-- * Reclassificar registros "Outro" (mover origem_outro → origem_id) é feito pelo admin e
--   depende das permissões de update que já existem em vendas, servicos e clientes.
-- Pode rodar mais de uma vez.

-- Evita duplicadas como "OLX" e "olx "
create unique index if not exists origens_cliente_nome_unico
  on public.origens_cliente (lower(btrim(nome)));

grant insert, update on public.origens_cliente to authenticated;

drop policy if exists origens_cliente_insert_autenticado on public.origens_cliente;
create policy origens_cliente_insert_autenticado on public.origens_cliente
  for insert to authenticated
  with check (true);

drop policy if exists origens_cliente_update_admin on public.origens_cliente;
create policy origens_cliente_update_admin on public.origens_cliente
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
