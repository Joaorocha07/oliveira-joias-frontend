---
description: Schema real do banco Supabase — carregado automaticamente em toda sessão
---

# Schema do banco — Supabase (oliveira-joias)

URL do projeto: `https://ifpcohlidgadciluzvhw.supabase.co`  
Credenciais: `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` no `.env`

> Use o skill `/db` para consultar dados reais quando precisar verificar schema, debugar ou inspecionar conteúdo.

---

## Tabelas acessíveis (anon key)

### `produtos`
```
id, codigo, nome, descricao, categoria, material, peso_g,
fornecedor_id, custo, preco_venda, preco_minimo, imagem_url,
ativo, is_kit, observacoes, created_by, created_at, updated_at
```

### `produto_variacoes`
```
id, produto_id, nome, valor, estoque_atual, estoque_minimo,
custo_adicional, ativo, created_at, updated_at
```
> Estoque real fica aqui (`estoque_atual`). Movimentações em `estoque_movimentacoes`.

### `vendas`
```
id, numero, cliente_id, vendedor_id, status, forma_pagamento,
subtotal, desconto, total, valor_pago, troco, observacoes,
data_venda, created_at, updated_at,
tipo,              ← 'normal' | 'livre'
descricao_livre,   ← usado quando tipo='livre'
custo_livre,       ← custo interno para tipo='livre'
origem_id, origem_outro
```

### `venda_itens`
```
id, venda_id, produto_id, variacao_id, nome_produto, descricao,
quantidade, preco_unitario, custo_unitario, desconto, subtotal, created_at
```

### `crediario`
```
id, venda_id, cliente_id, total, entrada, saldo,
num_parcelas, valor_parcela, dia_vencimento,
status, observacoes, created_by, created_at, updated_at
```

### `crediario_parcelas`
```
id, crediario_id, cliente_id, numero, valor, valor_pago,
data_vencimento, data_pagamento, forma_pagamento,
status, observacoes, recebido_por, created_at, updated_at,
perda_em, perda_por, perda_motivo   ← preenchidos quando status='perda'
```
> `status` (enum `parcela_status`) aceita também `'perda'` ("Não Pago / Perda"), definido **só
> manualmente** pelo usuário em parcelas atrasadas (drawer do crediário → `marcarParcelaComoPerda()`
> em `services/crediario.ts`; sem baixa automática por atraso). Perda sai do saldo a receber, não é
> recebimento e não gera lançamento no Caixa; pode ser revertida (`reverterPerdaParcela`). Excluir
> parcela (`excluirParcela`) só vale para não pagas e reduz `crediario.total`. As três ações gravam
> evento em `cliente_timeline`. Critério único de saldo: `calcularSaldoCrediario()` em
> `utils/index.ts` (total − entrada − pagas − perdas), igual em `crediario.saldo`, tela, Painel e
> Relatórios. Migration: `.claude/migrations/crediario_parcela_perda.sql`.

### `clientes`
```
id, nome, cpf, rg, email, telefone, whatsapp, data_nascimento,
endereco, numero, complemento, bairro, cidade, estado, cep,
observacoes, ativo, created_by, created_at, updated_at,
-- CRM (funil de leads) --
status_funil,       ← 'novo_lead'|'primeiro_atendimento'|'orcamento'|'negociacao'|'follow_up'|
                       'pedido_confirmado'|'producao'|'pedido_entregue'|'pos_venda'|'lead_perdido'
lead_score,         ← 1-5, calculado por calcularLeadScore() em utils/index.ts a cada save
origem_id,          ← FK origens_cliente
origem_outro, instagram,
produto_interesse,  ← 'alianca_prata'|'alianca_ouro'|'alianca_moeda_antiga'|'alianca_aco'|'semijoias'|'outro'
valor_pretendido, data_casamento, data_noivado, quando_pretende_comprar,
modelo_desejado, numeracao,
vendedor_id,        ← FK profiles (role='vendedor')
perguntou_pagamento, solicitou_gravacao, demonstrou_intencao,  ← booleans, entram no lead_score
motivo_perda,       ← preenchido quando status_funil='lead_perdido'
ultimo_contato_em,  ← timestamptz, atualizado a cada nota/mudança de estágio/follow-up concluído
                       (base dos alertas de "sem resposta"/"esquecido" em services/follow-ups.ts)
status_qualificacao,← 'novo_lead'|'em_atendimento'|'fazendo_orcamento'|'interessado'|
                       'aguardando_resposta'|'follow_up_agendado'|'venda_concluida'|
                       'lead_perdido'|'nao_respondeu' — independente do status_funil (seção 3 do
                       doc de requisitos); editável na aba Timeline do modal de detalhe do cliente
parceiro_nome, parceiro_telefone  ← cadastro de casal (item 16 do doc), opcionais
```
> Leads e clientes convertidos coexistem na mesma tabela (decisão de projeto: sem tabela `leads`
> separada). Ver `.claude/migrations/crm_leads.sql`, `crm_leads_fix_timeline_fk.sql`,
> `crm_followups.sql`, `crm_status_qualificacao.sql` e `crm_extras.sql`.
>
> Vendedores (`profiles.role='vendedor'`) só enxergam os próprios leads no Kanban `/crm` (filtro por
> `vendedor_id` em `services/clientes.ts`); outros roles veem tudo. É uma restrição de UI/query, não
> RLS por role no banco.
>
> A agenda de follow-up (`/crm/follow-up` e `/crm/calendario`, `listarFollowUps()` em
> `services/follow-ups.ts`) é **compartilhada**: todos os vendedores veem todos os follow-ups
> pendentes, independente de quem cadastrou ou de qual vendedor está vinculado ao cliente. Antes
> havia o mesmo filtro por `vendedor_id`, o que fazia um vendedor não ver follow-ups agendados por
> outro — corrigido a pedido do usuário (a agenda de retornos precisa ser única para a equipe toda).
> Os cards de alerta (`listarAlertas`) continuam por vendedor quando chamados com `vendedorId`.
>
> `created_by` referencia `profiles(id)` (não `auth.users` como na maioria das outras tabelas) —
> importante ao escrever embeds do PostgREST: qualquer segunda FK para `profiles` (ex.: `vendedor_id`)
> exige o hint explícito `profiles!clientes_vendedor_id_fkey(...)`, senão dá erro `PGRST201`
> (relação ambígua).

### `custo_tipos`
```
id, nome, ativo, created_by, created_at, updated_at
```
> Catálogo de tipos de custo adicional (Mão de obra, Gravação, Banho / Acabamento, Solda / Conserto,
> Frete, Embalagem, Outro). Remoção é soft (`ativo=false`) — `venda_custos.tipo_nome` guarda snapshot.

### `venda_custos`
```
id, venda_id (FK vendas, cascade, nullable), servico_id (FK servicos, set null, nullable),
tipo_id (FK custo_tipos), tipo_nome, descricao, valor, data_custo, created_by, created_at, updated_at
```
> Custos adicionais da análise de lucro (`services/custos.ts`). Lançados no modal de nova/editar venda
> (só para quem não é `vendedor`) ou na aba "Custos adicionais" da tela `/servicos`. Custos com
> `venda_id` **não** geram lançamento no Caixa (só entram na análise de lucro — a pedido do usuário);
> custos só de OS geram saída em `lancamentos` com `referencia_id = venda_custos.id` e
> `referencia_tipo = 'servico_custo'`. `'venda_custo'` só existe em lançamentos antigos (anteriores
> a essa regra), que são removidos quando o custo é editado/salvo de novo.
> Lucro da venda = total − CMV (`venda_itens.custo_unitario × quantidade`, ou `custo_livre`) − custos
> adicionais. Nos relatórios, `'venda_custo'` é excluído das despesas operacionais para não descontar
> duas vezes; no crediário os custos são rateados pelo valor recebido, igual ao CMV. Custos só de OS
> entram em "Custos" do relatório de Serviços. Migration: `.claude/migrations/custos_adicionais.sql`.

### `cliente_timeline`
```
id, cliente_id, tipo ('nota'|'status'|'sistema'), descricao,
status_anterior, status_novo, created_by, created_at
```
> Log append-only da Timeline do cliente/lead — notas manuais e eventos automáticos de mudança de
> `status_funil`/follow-up (preenchidos por `services/clientes.ts` e `services/follow-ups.ts`). Sem
> `updated_at`, não é editável. `created_by` referencia `profiles(id)`.

### `cliente_followups`
```
id, cliente_id, data_agendada, horario, motivo,
status ('pendente'|'concluido'|'cancelado'), created_by, created_at, updated_at
```
> Agenda de retornos do CRM (`services/follow-ups.ts`). Agendar/reagendar/concluir/cancelar também
> gravam um evento em `cliente_timeline`; concluir atualiza `clientes.ultimo_contato_em`.

### `metas_mensais`
```
id, mes (date, sempre dia 1), vendedor_id (null = meta geral da loja),
valor_meta, created_by, created_at, updated_at
```
> `services/metas.ts`. Índices únicos parciais garantem no máximo 1 meta geral por mês
> (`vendedor_id is null`) e 1 meta por vendedor por mês. Editável direto no CRM Dashboard
> (ícone de lápis no card "Meta Mensal").

### `mensagens_modelo`
```
id, categoria, titulo, mensagem, ativo, created_by, created_at, updated_at
```
> Biblioteca de mensagens do CRM (`services/mensagens.ts`, CRUD em `/crm/mensagens`). Placeholders
> no texto: `{nome}`, `{produto}`, `{empresa}`, `{endereco}`, `{instagram}` — substituídos por
> `preencherMensagem()` antes de abrir o WhatsApp (`modal-whatsapp.tsx`). Seed inicial com ~11
> modelos cobrindo atendimento, pedido, pós-venda e promoção.

### `cliente_arquivos`
```
id, cliente_id, tipo ('foto'|'documento'), nome, url (= caminho no storage), created_by, created_at
```
> Fotos de modelos escolhidos e documentos/comprovantes do cliente (`services/arquivos.ts`, upload
> na aba Timeline do modal do cliente). `url` guarda o **path** dentro do bucket, não a URL pública
> — usar `getArquivoUrl(path)` pra montar a URL de exibição. Bucket: `crm-arquivos` (público, ver
> `crm_extras.sql`).

### `origens_cliente`
```
id, nome, ativo, created_at
```
> Catálogo de origens (Instagram, Google, Anúncio, Indicação, Outro, Vitrine, Facebook, WhatsApp).
> Referenciado por `origem_id` em `vendas`, `servicos` e `clientes`. Quando `nome='Outro'`, o texto
> livre vai no campo irmão `origem_outro` de cada tabela.
>
> Cadastro pelo sistema (`services/origens.ts`): qualquer usuário cria origem nova pelo botão
> "+ Nova origem" do campo `OrigemSelect` (`components/forms/origem-select.tsx`, usado em venda,
> serviço e lead); só admin renomeia/ativa/desativa e reclassifica registros "Outro" (texto de
> `origem_outro` → `origem_id`) no `modal-gerenciar-origens.tsx` (Leads e Relatórios → Leads). Sem
> exclusão: desativar só tira das listas. Nome único ignorando maiúsculas/espaços. Migration:
> `.claude/migrations/origens_cliente_cadastro.sql`.

### `servicos`
```
id, numero, cliente_id, tipo, descricao, observacoes_internas,
valor, custo_estimado, status,
data_entrada, data_previsao, data_conclusao, data_entrega,
forma_pagamento, pago, responsavel_id,
created_by, created_at, updated_at, origem_id, origem_outro
```

### `fornecedores`
```
id, nome, razao_social, cnpj, cpf, email, telefone, contato_nome,
endereco, numero, complemento, bairro, cidade, estado, cep,
categoria, observacoes, ativo, created_by, created_at, updated_at
```

### `profiles`
```
id, nome, email, role, ativo, avatar_url, telefone, created_at, updated_at, cpf,
comissao_percentual,  ← numeric(5,2), editável em /vendedores; usado no cálculo de
                         comissão do CRM (dashboard e relatórios)
menus_permitidos      ← text[] nullable, só usado quando role='vendedor'
```
> Vendedores = `profiles` com `role = 'vendedor'`. Não existe tabela `vendedores` separada.
>
> `role` é `'admin' | 'vendedor' | 'caixa' | 'visualizador'` (`UserRole` em `types/index.ts`).
> Só existiu um perfil `'funcionario'` no passado — foi unificado em `'vendedor'`, não usar mais.
> `menus_permitidos` guarda as chaves (`menuKey`) dos itens de menu liberados para aquele vendedor
> especificamente, configurado pelo admin em `/vendedores`; quando `null`, cai no conjunto padrão
> `VENDEDOR_DEFAULT_MENUS` (`lib/menus-config.ts`). Um pequeno conjunto (`caixa`, `contas_pagar`,
> `equipe`) fica sempre bloqueado para `vendedor` independente de `menus_permitidos`
> (`VENDEDOR_ALWAYS_BLOCKED`). `admin` sempre vê tudo; `caixa`/`visualizador` têm listas fixas, sem
> tela de configuração. Essa regra (`canAccessMenu()`) é usada tanto para esconder itens no menu
> lateral (`components/layout/sidebar.tsx`) quanto para bloquear acesso direto por URL
> (`components/layout/app-shell.tsx`, via `getMenuKeyForPath()`).

### `estoque_movimentacoes` (write-only via anon — RLS bloqueia leitura direta)
Campos inferidos do service:
```
id, variacao_id, produto_id, tipo (entrada|saida|ajuste|devolucao),
quantidade, quantidade_antes, quantidade_depois, motivo, created_by, created_at
```

### `lancamentos`
```
id, tipo ('entrada'|'saida'), descricao, valor, data_lancamento,
categoria_id, categoria_nome, forma_pagamento, referencia_id, referencia_tipo,
observacoes, editado, created_by, updated_by, created_at, updated_at
```
> Alimenta a tela Caixa & Financeiro (`app/(app)/caixa/page.tsx`). `referencia_tipo` é texto livre
> (sem FK/enum no banco) usado para rastrear a origem do lançamento: `'venda'`, `'servico'`,
> `'crediario'`, `'crediario_parcela'`, `'venda_estorno'`, `'follow_up'` (valor registrado ao
> concluir um follow-up do CRM, ver `services/follow-ups.ts`), `'venda_custo'`/`'servico_custo'`
> (custos adicionais, ver `venda_custos`), `'folha_pagamento'`/`'folha_vale'` (folha de pagamento). `referencia_id` aponta para o id da
> respectiva linha de origem. Lançamentos manuais (criados direto na tela Caixa) têm
> `referencia_id`/`referencia_tipo` nulos.
>
> **Painel Geral usa esta tabela como fonte dos recebimentos** (mesmo filtro por `data_lancamento`
> do Caixa): Vendas = `'venda'` + `'crediario_parcela'` de crediário de venda; Serviços = `'servico'`
> + `'crediario'` + parcelas de crediário de OS (`venda_id` nulo); o resto = outras entradas. A soma
> bate com "Total de Entradas" do Caixa. Não recalcular recebimentos a partir de
> `vendas`/`crediario.created_at`/`servicos.pago` no Painel — isso gerava divergência (fuso UTC em
> `created_at`, OS paga no crediário contada cheia).
>
> Atenção: em `services/servicos.ts`, `updateServicoStatus()` (usado no select rápido de status da
> tela `/servicos`) só atualiza `servicos.status`/`pago` — **não** cria/edita lançamento em caixa.
> Só o modal completo de edição (`updateServico()`) recria os lançamentos. Isso é uma inconsistência
> pré-existente, fora do escopo do que foi corrigido na sessão que documentou este bloco.

### `categorias`
```
id, nome
```
> Categorias de lançamento usadas no filtro/formulário da tela Caixa. Criar/renomear:
> `services/categorias-lancamento.ts`, pelo modal `modal-gerenciar-categorias-lancamento.tsx`.
> `lancamentos.categoria_nome` é cópia do nome e é a base do filtro e dos relatórios, por isso
> renomear também atualiza os lançamentos com aquele `categoria_id`. Permissão de escrita:
> `.claude/migrations/categorias_escrita.sql` (admin e caixa).

### `orcamentos`
```
id, numero, cliente_nome, cliente_telefone, modelo_nome, material, largura,
itens_inclusos (text[]), valor_vista, percentual_acrescimo, num_parcelas,
valor_parcelado, valor_parcela, prazo_fabricacao, observacoes,
created_by, created_at, updated_at
```
> `percentual_acrescimo`/`num_parcelas`/`valor_parcelado`/`valor_parcela` são calculados a partir de `material` no momento do save (ouro: +20% em 12x; outros: +10% em 3x) — ver `calcularCondicaoOrcamento` em `utils/index.ts`.
>
> `numero` **não é** identity/sequence — é calculado pelo app (`services/orcamentos.ts`) como `max(numero)+1` a cada criação, e renumerado (todos os posteriores decrescem 1) via RPC `renumerar_orcamentos_apos_delete` a cada exclusão. Objetivo: refletir sempre a quantidade atual de orçamentos (1..N sem lacunas), a pedido do usuário — ver `.claude/migrations/orcamento_renumeracao.sql`. Risco aceito: corrida em criações simultâneas pode gerar `numero` duplicado (baixa probabilidade, uso interno de poucos usuários).

### `orcamento_modelos`
```
id, nome, ativo, created_by, created_at, updated_at
```
> Catálogo de sugestões para o campo "Modelo" do orçamento (texto livre, sem FK em `orcamentos`).

### `orcamento_materiais`
```
id, nome, ativo, created_by, created_at, updated_at
```
> Catálogo de sugestões para o campo "Material" do orçamento (texto livre, sem FK em `orcamentos`). Mesma estrutura de `orcamento_modelos`. Seed: Ouro 10k, Ouro 16k, Ouro 18k, Prata 950 (`.claude/migrations/orcamento_materiais.sql`).

### `orcamento_configuracoes`
```
id, nome_empresa, contato, endereco, whatsapp, instagram, texto_rodape, cor_principal, created_at, updated_at
```
> Tabela singleton — sempre uma única linha com `id = '00000000-0000-0000-0000-000000000001'` (constante `ORCAMENTO_CONFIG_ID` em `services/orcamentos.ts`). Dados de marca usados no documento impresso do orçamento.

### `certificados`
```
id, numero (text, ex 'GAR-2026-0014', unique), venda_id (FK vendas), cliente_id, cliente_nome,
cliente_cpf, cliente_telefone, data_compra (date), modelo, material, largura, gramas, numeracao,
pedido_os, valor, vendedor_id (FK profiles), vendedor_nome, observacoes,
created_by, created_at, updated_at
```
> `venda_id` é opcional: ao vincular uma venda no formulário, `pedido_os` recebe o `vendas.numero`
> e cliente/valor são preenchidos se estiverem vazios. `pedido_os` continua editável à mão.
> Certificados de garantia vitalícia emitidos (tela `/cadastros` → `Certificados`, `services/certificados.ts`).
> `numero` é calculado pelo app: `GAR-<ano>-<seq4>`, onde seq = contagem de certificados daquele ano + 1
> (mesma corrida aceita dos orçamentos). `cliente_id`/`vendedor_id` são snapshots opcionais — o nome
> também é gravado (`cliente_nome`/`vendedor_nome`) para o PDF não depender de joins. O PDF (2 páginas,
> jsPDF programático + QR Code do WhatsApp) é gerado client-side em `utils/certificado-pdf.ts`.

### `certificado_modelos` / `certificado_materiais`
```
id, nome, ativo, created_by, created_at, updated_at
```
> Catálogos de sugestão para os selects "Modelo" e "Material" do formulário de certificado
> (com cadastro rápido via modal). Mesma estrutura de `orcamento_modelos`/`orcamento_materiais`.

### `certificado_configuracoes`
```
id, nome_empresa, subtitulo, endereco, whatsapp, telefone_secundario, instagram, cor_principal,
texto_introducao, termos_garantia (text[]), beneficios (text[]), nao_cobre (text[]),
recomendacoes (text[]), texto_declaracao, texto_agradecimento, texto_validade,
created_at, updated_at
```
> Tabela singleton — `id = '00000000-0000-0000-0000-000000000001'` (constante `CERTIFICADO_CONFIG_ID`
> em `services/certificados.ts`). Controla TODO o conteúdo textual do certificado em PDF, incluindo as
> listas de bullets. Placeholder `{empresa}` nos textos é trocado pelo `nome_empresa` na geração.
> Migration: `.claude/migrations/certificados.sql`.

### `folha_funcionarios` / `folha_pagamentos` / `folha_itens` / `folha_vales` (só admin)
```
folha_funcionarios: profile_id (PK, FK profiles), cargo, salario_base, chave_pix, ativo, observacoes,
                    created_at, updated_at
folha_pagamentos:   id, mes (date, dia 1), funcionario_id (FK profiles), funcionario_nome, cargo,
                    salario_base, comissao_percentual, base_comissao, valor_comissao,
                    total_proventos, total_descontos, valor_liquido, status ('aberta'|'paga'),
                    data_pagamento, forma_pagamento, lancamento_id (FK lancamentos), observacoes,
                    created_by, created_at, updated_at — unique (mes, funcionario_id)
folha_itens:        id, folha_id (FK, cascade), tipo ('provento'|'desconto'), descricao, valor,
                    created_by, created_at
folha_vales:        id, funcionario_id, data_vale, valor, descricao, forma_pagamento,
                    lancamento_id (FK lancamentos), folha_id (FK folha_pagamentos, null = a descontar),
                    created_by, created_at, updated_at
```
> Folha de pagamento de **controle interno** (tela `/folha-pagamento`, `services/folha.ts`) — sem
> INSS/IRRF/FGTS. Funcionários = `profiles`; salário fica em `folha_funcionarios` e **não** em
> `profiles`, porque `profiles` é legível por qualquer autenticado. RLS das 4 tabelas: só
> `public.is_admin()` (função criada na migration). Menu `folha_pagamento` sempre bloqueado para
> `vendedor` e fora das listas de `caixa`/`visualizador`.
>
> Líquido = salário base + comissão (`profiles.comissao_percentual` × soma de `vendas.total` do mês com
> `vendedor_id` = funcionário, exceto status `cancelado`/`orcamento`) + itens provento − itens desconto
> − vales. Enquanto `status='aberta'` a folha é recalculada (ao gerar e ao abrir o detalhe) e puxa os
> vales com `folha_id` nulo e `data_vale` até o fim do mês; paga = congelada.
>
> Caixa: o vale gera saída no dia (`referencia_tipo='folha_vale'`, categoria "Vale / Adiantamento");
> pagar a folha gera saída só do líquido (`referencia_tipo='folha_pagamento'`, categoria "Folha de
> pagamento"); estornar apaga esse lançamento. Holerite em PDF: `utils/holerite-pdf.ts` (dados da
> empresa de `orcamento_configuracoes`). Migration: `.claude/migrations/folha_pagamento.sql`.

---

### `catalogo_produtos` (Supabase, mas fora do domínio do frontend)
```
id, nome, slug, categoria, linha, material, largura, descricao,
valor, parcelas, valor_parcela, imagens (text[]), destaque, ativo, created_at, updated_at
```
> Catálogo público exibido no `oliveira-joias-portfolio` — **não** é a mesma coisa que `produtos`
> (que é o estoque interno do ERP). Só existe nesta base porque reaproveita o mesmo projeto
> Supabase. Escrita feita exclusivamente pelo `oliveira-joias-backend` (Express, fora deste
> repositório) via `service_role` key — RLS aqui só libera `select` para `anon`/`authenticated`
> onde `ativo = true`. O frontend consome via `POST/GET` ao backend (`services/catalogo.ts`,
> `NEXT_PUBLIC_BACKEND_URL`), tela `/portfolio` — nunca via `supabase.from('catalogo_produtos')`
> diretamente, mesmo sendo o mesmo banco.
>
> `valor_parcela` (`.claude/migrations/catalogo_produtos_valor_parcela.sql`) só é preenchido no modo
> "Manual" do parcelamento em `/portfolio` — usuário define quantidade (`parcelas`) e valor da
> parcela de forma independente, sem vínculo matemático com `valor`. Quando `null`, o valor de cada
> parcela é sempre `valor / parcelas` (modos "Por quantidade" e "Por valor da parcela"). Requer que o
> `oliveira-joias-backend` aceite/retorne esse campo em `POST/PUT /api/produtos` — mudança fora deste
> repositório.

### `admin_impersonacoes`
```
id, admin_id, admin_nome, vendedor_id, vendedor_nome, created_at
```
> Log de auditoria do fluxo "logar como vendedor" (admin personificando um vendedor —
> `app/login/personificar/page.tsx`). Só é escrita/lida pela rota server-side
> `app/api/admin/personificar/route.ts` via `lib/supabase-admin.ts` (service_role key) — RLS
> habilitada sem nenhuma policy para `anon`/`authenticated`, então o cliente nunca acessa essa
> tabela diretamente. Migration: `.claude/migrations/admin_impersonacoes.sql`.

## Relacionamentos principais

```
produtos ──< produto_variacoes (produto_id)
vendas ──< venda_itens (venda_id)
vendas ──< venda_custos (venda_id) >── custo_tipos (tipo_id)
servicos ──< venda_custos (servico_id)
vendas ──── crediario (venda_id)
crediario ──< crediario_parcelas (crediario_id)
clientes ──< vendas, crediario, servicos (cliente_id)
fornecedores ──< produtos (fornecedor_id)
profiles ──< vendas (vendedor_id), servicos (responsavel_id)
produto_variacoes ──< estoque_movimentacoes (variacao_id)
```
