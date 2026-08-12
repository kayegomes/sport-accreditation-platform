# SporTV Credenciamento - TODO

## Fase 1: Modelagem do Banco de Dados e Estrutura de Perfis
- [x] Criar tabela de perfis de usuário (admin, fornecedor, consulta)
- [x] Criar tabela de eventos esportivos
- [x] Criar tabela de colaboradores (equipes)
- [x] Criar tabela de credenciamentos (vínculo colaborador-evento)
- [x] Criar tabela de logs de auditoria
- [x] Criar tabela de documentos anexados
- [x] Criar tabela de fornecedores/empresas
- [x] Criar tabela de funções de colaboradores
- [x] Criar tabela de notificações

## Fase 2: Implementação do Backend (tRPC Procedures)
- [x] Implementar procedures de autenticação e gestão de usuários
- [x] Implementar procedures de gestão de eventos (CRUD)
- [x] Implementar procedures de gestão de colaboradores (CRUD)
- [x] Implementar procedures de credenciamento (vincular colaborador a evento)
- [x] Implementar procedures de consulta pública (busca por CPF/nome)
- [x] Implementar procedures de logs de auditoria
- [x] Implementar procedures de gestão de documentos (upload/download)
- [x] Implementar middleware de controle de acesso por perfil (RBAC)

## Fase 3: Interface Administrativa e Dashboard
- [x] Criar layout dashboard com sidebar para navegação
- [x] Implementar página de dashboard com visão geral (eventos ativos, colaboradores, status)
- [x] Criar página de listagem e gestão de eventos
- [x] Criar formulário de criação/edição de eventos
- [x] Criar página de listagem e gestão de colaboradores
- [x] Criar formulário de cadastro/edição de colaboradores
- [ ] Implementar página de credenciamento (vincular colaboradores a eventos)
- [x] Criar página de consulta pública de credenciamento
- [ ] Implementar filtros avançados (evento, status, data, empresa, função)
- [ ] Criar página de visualização de logs de auditoria

## Fase 4: Exportação Excel e Importação em Lote
- [x] Implementar exportação de colaboradores em Excel
- [x] Implementar exportação de credenciais em Excel
- [ ] Implementar exportação de relatórios personalizados em Excel
- [x] Criar template de importação em lote (Excel/CSV)
- [x] Implementar validação de dados na importação
- [x] Implementar processamento de importação em lote
- [ ] Criar interface de upload e preview de importação

## Fase 5: Sistema de Logs, Notificações e Automação de Fluxo
- [x] Implementar registro automático de logs para todas operações
- [x] Criar sistema de notificações por e-mail
- [x] Implementar notificação automática D-10 (abertura de cadastro)
- [x] Implementar notificação automática D-4 (fechamento de cadastro)
- [x] Implementar notificação automática D-3 (liberação de credenciais)
- [ ] Implementar atualização automática de status de eventos baseada em datas
- [ ] Criar job/scheduler para verificação de datas críticas
- [ ] Implementar notificações de alterações importantes

## Fase 6: Testes, Validação e Checkpoint Final
- [x] Criar testes unitários para procedures críticas
- [x] Testar fluxo completo de credenciamento
- [x] Testar controle de acesso por perfil
- [x] Testar exportação e importação em lote
- [x] Testar sistema de notificações
- [x] Validar logs de auditoria
- [x] Criar dados de exemplo (mock data)
- [x] Criar checkpoint final do projeto

## Nova Funcionalidade: Página de Credenciamento Interativa

- [x] Criar página de credenciamento com seleção de evento
- [x] Implementar listagem de colaboradores disponíveis com busca/filtro
- [x] Adicionar seleção múltipla de colaboradores para credenciar
- [x] Mostrar limites de função por evento em tempo real
- [x] Implementar validação de quotas antes de credenciar
- [x] Adicionar indicadores visuais de limite atingido/disponível
- [x] Criar modal de confirmação com resumo do credenciamento
- [x] Implementar listagem de colaboradores já credenciados no evento
- [x] Adicionar funcionalidade de remover credenciamento
- [x] Criar testes para validação de limites e credenciamento


## Nova Funcionalidade: Página de Logs de Auditoria

- [x] Criar página AuditLogs.tsx com tabela de logs
- [x] Implementar filtros por usuário, ação, entidade e período
- [x] Adicionar visualização expandível de JSON (antes/depois)
- [x] Implementar badges coloridos por tipo de ação
- [x] Adicionar paginação de resultados
- [x] Formatar data/hora de forma legível
- [x] Implementar controle de acesso (apenas admin)
- [x] Criar testes para logs de auditoria


## Bug Fix: Página de Logs de Auditoria

- [x] Corrigir erro de Select.Item com value vazio no filtro de usuário


## Nova Funcionalidade: Gestão de Fornecedores e Funções

### Página de Fornecedores
- [x] Criar página Suppliers.tsx com tabela de fornecedores
- [x] Implementar modal de criação/edição de fornecedor
- [x] Adicionar campos: nome, CNPJ, contato, telefone, email
- [x] Implementar validação de CNPJ
- [x] Adicionar botão de exclusão (soft delete)
- [x] Implementar controle de acesso (apenas admin)
- [x] Adicionar busca/filtro de fornecedores

### Página de Funções
- [x] Criar página JobFunctions.tsx com tabela de funções
- [x] Implementar modal de criação/edição de função
- [x] Adicionar campos: nome, descrição, ativo
- [x] Adicionar botão de exclusão (soft delete)
- [x] Implementar controle de acesso (apenas admin)
- [x] Adicionar busca/filtro de funções

### Backend
- [x] Adicionar procedure de delete para suppliers
- [x] Adicionar procedure de delete para jobFunctions
- [x] Criar testes para CRUD de fornecedores
- [x] Criar testes para CRUD de funções


## Completar Fase 4: Exportação e Importação

### Exportação de Relatórios Personalizados
- [x] Criar página de relatórios com seleção de tipo de relatório
- [x] Implementar exportação de relatório de colaboradores por evento
- [x] Implementar exportação de relatório de credenciamentos por status
- [x] Implementar exportação de relatório de eventos por período
- [x] Adicionar filtros personalizáveis (data, evento, fornecedor, função)
- [x] Criar procedure para gerar relatórios agregados

### Interface de Upload e Preview de Importação
- [x] Criar modal de upload com drag-and-drop
- [x] Implementar preview de dados antes da importação
- [x] Adicionar validação visual de erros na tabela de preview
- [x] Mostrar resumo de registros válidos/inválidos
- [x] Permitir correção de erros antes de confirmar importação
- [x] Adicionar botão de download do template de importação


## FUNCIONALIDADE CRÍTICA: Controle de Acesso por Fornecedor

### Fase 1: Modelagem do Banco de Dados
- [x] Adicionar campo `supplier_id` (nullable) na tabela `users` (já existia)
- [x] Adicionar campo `is_confidential` (boolean) na tabela `events`
- [x] Criar tabela `event_suppliers` (id, event_id, supplier_id, granted_by, granted_at, active)
- [x] Criar índices para otimizar consultas de acesso
- [x] Migrar dados existentes (manter compatibilidade)

### Fase 2: Middleware e Controle de Acesso
- [x] Criar middleware `supplierAccessMiddleware` para verificar acesso a eventos
- [x] Implementar procedure `canAccessEvent(userId, eventId)` 
- [x] Atualizar procedures de eventos para filtrar por supplier_id
- [x] Implementar bloqueio de acesso direto via URL
- [x] Adicionar validação de eventos confidenciais
- [x] Filtrar eventos passados da listagem padrão
- [x] Registrar logs de tentativas de acesso não autorizado

### Fase 3: Gestão de Vínculos Evento-Fornecedor
- [x] Criar página de gestão de vínculos (admin only)
- [x] Implementar interface para vincular fornecedor a evento
- [x] Implementar interface para revogar vínculo
- [x] Mostrar histórico de vinculações/revogações
- [x] Adicionar filtros por evento/fornecedor
- [ ] Implementar notificação ao fornecedor quando vinculado

### Fase 4: Testes de Segurança
- [x] Testar acesso de usuário externo a evento vinculado
- [x] Testar bloqueio de acesso a evento não vinculado
- [x] Testar acesso admin a todos os eventos
- [x] Testar eventos confidenciais
- [x] Testar logs de tentativas de acesso não autorizado
- [x] Validar filtragem de eventos passados
- [x] Testar revogação de acessoecedores

## Módulo de Veículos e Importação em Lote Aprimorada

### Fase 1: Banco de Dados
- [x] Criar tabela `vehicles` (id, placa, modelo, marca, cor, ano, supplier_id, ativo, createdAt)
- [x] Criar tabela `event_vehicles` (id, event_id, vehicle_id, driver_name, driver_cpf, notes, status, createdAt)
- [x] Adicionar índices para consultas por evento e fornecedor

### Fase 2: Backend
- [x] Criar helpers de veículos em db.ts (CRUD + listagem por evento)
- [x] Criar vehiclesRouter com procedures de CRUD e vinculação a evento
- [x] Adicionar importação em lote de veículos (Excel/CSV)
- [x] Gerar template Excel para veículos
- [x] Atualizar template Excel de pessoas com campo evento opcional
- [x] Registrar logs de auditoria para veículos

### Fase 3: Frontend
- [x] Criar página Vehicles.tsx com listagem e formulário modal
- [ ] Adicionar aba/seção de veículos na página de eventos
- [ ] Criar componente VehicleForm.tsx
- [x] Integrar importação em lote de veículos na página de eventos
- [x] Adicionar menu "Veículos" na sidebar

### Fase 4: Templates Excel e Importação
- [x] Template Excel de pessoas com colunas obrigatórias e validação
- [x] Template Excel de veículos com colunas obrigatórias e validação
- [x] Importação em lote de pessoas direto no evento (sem cadastro prévio)
- [x] Importação em lote de veículos direto no evento
- [x] Preview de dados antes de confirmar importação

### Fase 5: Testes
- [x] Testes de CRUD de veículos
- [x] Testes de vinculação veículo-evento
- [x] Testes de importação em lote de veículos

## Melhoria: Veículos na Aba de Credenciamentos

- [x] Adicionar abas "Colaboradores" e "Veículos" na página de Credenciamentos
- [x] Listar veículos do fornecedor disponíveis para vincular ao evento
- [x] Mostrar veículos já vinculados ao evento com status e motorista
- [x] Permitir vincular/desvincular veículos do evento
- [x] Exibir placa, modelo, cor e nome do motorista na listagem
- [x] Busca/filtro de veículos por placa ou modelo

## Página de Gestão de Usuários (Admin Only)

- [x] Adicionar procedures tRPC: listUsers, updateUserRole, updateUserSupplier, toggleUserActive
- [x] Criar página Users.tsx com tabela de usuários
- [x] Implementar filtro por perfil e fornecedor
- [x] Adicionar modal para editar perfil e vínculo de fornecedor
- [x] Implementar desativar/reativar usuário (soft delete)
- [x] Adicionar item "Usuários" na sidebar (apenas admin)
- [x] Registrar logs de auditoria para alterações de usuários
- [x] Criar testes unitários para procedures de usuários

## Autenticação Email + Senha (substituição do Manus OAuth)

- [x] Adicionar campo `passwordHash` na tabela `users`
- [x] Instalar bcrypt e dependências
- [x] Criar helpers de auth no backend (hashPassword, verifyPassword, createSession)
- [x] Criar procedure `auth.login` (email + senha → JWT cookie)
- [x] Criar procedure `auth.register` (admin cria usuário com senha inicial)
- [x] Criar procedure `auth.changePassword` (usuário altera própria senha)
- [x] Criar tela de Login (/login) com formulário email + senha
- [x] Criar tela de primeiro acesso / troca de senha obrigatória
- [x] Adicionar botão "Novo Usuário" na página de Gestão de Usuários (admin)
- [x] Remover dependência das variáveis Manus OAuth
- [x] Atualizar DashboardLayout para usar novo fluxo de auth
- [x] Criar testes para auth email+senha

## Aprovação/Rejeição de Credenciamentos

- [x] Adicionar botões Aprovar/Rejeitar na listagem de credenciamentos (admin)
- [x] Implementar procedure `accreditations.updateStatus` com motivo de rejeição
- [x] Mostrar badge de status colorido (pendente/aprovado/rejeitado/cancelado)
- [x] Filtrar credenciamentos por status na página
- [x] Mesma funcionalidade para veículos credenciados
- [x] Registrar log de auditoria para aprovações/rejeições

## Exportação por Evento

- [x] Criar procedure `exports.byEvent` retornando todos os dados do evento
- [x] Exportar colaboradores credenciados com nome, CPF, função, status, fornecedor
- [x] Exportar veículos credenciados com placa, modelo, motorista, status, fornecedor
- [x] Gerar Excel com duas abas: Colaboradores e Veículos
- [x] Adicionar botão "Exportar Evento" na página de Credenciamentos
- [x] Filtro de status na exportação (apenas aprovados, ou todos)

## Reabertura de Eventos

- [x] Adicionar botão "Reabrir Evento" na listagem de eventos (admin, apenas para eventos encerrados/cancelados)
- [x] Implementar procedure `events.reopen` que muda status de volta para "aberto"
- [x] Registrar log de auditoria para reabertura

## Bug Fix: AuditLogs key prop

- [x] Corrigir erro "Each child in a list should have a unique key prop" no TableBody de AuditLogs.tsx

## Logo Globo

- [x] Upload da logo Globo para CDN
- [x] Adicionar logo na tela de Login
- [x] Adicionar logo na sidebar do DashboardLayout

## Bug Fix: Login não redireciona

- [x] Corrigir redirecionamento pós-login: tela de login não navega para tela principal após autenticação

## Bug Fix: Fornecedor ausente na tela de Colaboradores

- [x] Exibir coluna "Fornecedor" na listagem de colaboradores (visão admin)

## Email de Boas-Vindas ao Criar Usuário

- [x] Enviar email de boas-vindas com senha temporária e link de primeiro acesso ao criar usuário
- [x] Atualizar modal de criação de usuário para indicar que email será enviado

## Bug Fix: Email de boas-vindas não enviado

- [x] Diagnosticar e corrigir erro de envio de email via Resend

## Melhoria dos Logs de Auditoria

- [x] Substituir textos técnicos por descrições amigáveis (ex: "accreditation.update" → "Credenciamento aprovado")
- [x] Adicionar ícones/badges de categoria por tipo de ação
- [x] Exibir nome do usuário afetado e entidade de forma clara

## Novo Perfil "Gestor"

- [x] Adicionar role 'gestor' no enum do schema (drizzle/schema.ts)
- [x] Migrar banco com pnpm db:push
- [x] Atualizar procedure auth.createUser para aceitar role 'gestor'
- [x] Atualizar procedure users.updateRole para aceitar role 'gestor'
- [x] Controlar acesso nas procedures: gestor acessa Usuários, Eventos e Fornecedores
- [x] Atualizar sidebar para exibir itens corretos por perfil (admin/gestor/fornecedor/consulta)
- [x] Proteger rotas frontend por perfil

## Merge GitHub: Deadlines Automáticos e Seleção em Massa

- [x] Analisar arquivos modificados no GitHub e identificar novas funcionalidades
- [x] Mesclar deadlines automáticos no schema e backend
- [x] Mesclar seleção em massa no frontend
- [x] Verificar TypeScript e reinstalar dependências se necessário

## Merge GitHub: Deadlines Automáticos e Seleção em Massa

- [x] Implementar cálculo automático de Prazo de Cadastro (D-4) ao preencher data do evento
- [x] Implementar cálculo automático de Liberação de Credenciais (D-3) ao preencher data do evento
- [x] Exibir alerta quando prazo de cadastro já encerrou na página de Credenciamentos
- [x] Bloquear fornecedores de adicionar credenciamentos após prazo (admin pode continuar)
- [x] Mostrar badge "Prazo Encerrado" no seletor de eventos
- [x] Adicionar seleção em massa de colaboradores credenciados (checkboxes + Aprovar/Rejeitar Selecionados)
- [x] Adicionar seleção em massa de veículos vinculados ao evento (checkboxes + Aprovar/Rejeitar Selecionados)
- [x] Botão "Selecionar Todos" / "Desmarcar Todos" para colaboradores credenciados
- [x] Botão "Selecionar Todos" / "Desmarcar Todos" para veículos vinculados

## Merge GitHub: Exportação Estruturada e Edição Inteligente

- [x] Atualizar AccreditationExportData com campos supplierName, location, confronto, access, eventDate
- [x] Atualizar generateAccreditationsExcel para layout estruturado (cabeçalho CAMPEONATO/CONFRONTO/LOCAL + tabela EMPRESA/NOME/CPF/FUNÇÃO/ACESSO/STATUS)
- [x] Atualizar exportAccreditations no exportRouters para incluir supplier e campos extras
- [x] Adicionar campo access na tabela collaborators (schema + migração)
- [x] Atualizar CollaboratorForm com schema Zod opcional (edição parcial) e campo access
- [x] Atualizar EventForm com schema Zod opcional (edição parcial)
- [x] Atualizar procedures collaborators.update e events.update para aceitar campos parciais

## Bug Fix: Edição Inteligente - "No values to set"

- [x] Corrigir erro "No values to set" no CollaboratorForm quando todos os campos têm valores originais (objeto de update fica vazio)
- [x] Corrigir mesmo problema no EventForm

## Bug Fix: "No values to set" - Correção Definitiva no Backend

- [x] Investigar procedure collaborators.update no routers.ts para identificar a causa raiz
- [x] Corrigir para garantir que campos com valores originais sejam enviados corretamente
- [x] Testar edição sem alterações e com alterações parciais

## Melhoria: Exportação de Credenciamentos - Modelo Original

- [x] Atualizar generateAccreditationsExcel para seguir o modelo CREDENCIAMENTOORIGINALII.xlsx
- [x] Seção 1 (linha 6): tabela de pessoas — EMPRESA, NOME, CPF, FUNÇÃO, ACESSO (fundo azul tema)
- [x] Seção 2 (linha 13+): tabela de veículos — EMPRESA, MODELO, PLACA, COR, DATA E HORÁRIO DE CHEGADA (fundo #C5D9F1)
- [x] Cabeçalho linhas 2-4: CAMPEONATO (col C), valor (col F); CONFRONTO (col C); LOCAL (col C)
- [x] Atualizar exportAccreditations no exportRouters para incluir veículos do evento

## Bug Fix: Admin criar colaborador sem supplierId

- [x] Corrigir procedure collaborators.create para admin poder passar supplierId explicitamente
- [x] Atualizar CollaboratorForm para exibir seletor de fornecedor quando usuário é admin

## Feature: Status de Credenciamento por Fornecedor

- [x] Criar helper getSupplierAccreditationStatus no db.ts — retorna lista de fornecedores vinculados ao evento com contagem de credenciamentos (pendentes, aprovados, total)
- [x] Criar procedure events.supplierStatus no routers.ts — retorna status por fornecedor para um evento selecionado
- [x] Criar página SupplierStatus.tsx com seletor de evento e tabela de fornecedores (nome, total colaboradores, pendentes, aprovados, status geral)
- [x] Registrar rota /status-fornecedores no App.tsx e adicionar item no menu lateral
- [x] Exibir badge colorido: "Preenchido" (verde) se tem credenciamentos, "Pendente" (amarelo) se não tem nenhum

## Bug Fix: Card de Colaborador exibe ID da Função

- [x] Corrigir card de colaborador para exibir nome da função em vez do ID numérico

## Melhoria: Exportação Excel - Layout Oficial SporTV

- [x] Logo SporTV/Premiere no canto superior esquerdo (imagem embutida)
- [x] Data de exportação no canto superior direito
- [x] Rótulos CAMPEONATO / CONFRONTO / LOCAL sem coluna de valor separada
- [x] Tabela de pessoas com autoFiltro (setas): EMPRESA, NOME, CPF, FUNÇÃO, ACESSO
- [x] Tabela de veículos sem autoFiltro: EMPRESA, MODELO, PLACA, COR, DATA E HORÁRIO DE CHEGADA
- [x] Fundo azul claro (#BDD7EE) nos cabeçalhos das tabelas com bordas

## Bug Fix: Exportação ainda usa modelo antigo

- [x] Investigar qual procedure/função está sendo chamada no fluxo de exportação de credenciamentos
- [x] Corrigir para usar generateAccreditationsExcel (novo modelo com logo, data, autoFiltro)

## Feature: Status "Concluído" em Eventos com Data Passada

- [x] Adicionar lógica no frontend para calcular status do evento (ativo/concluído) com base na data
- [x] Exibir badge "Concluído" (cinza) em eventos com data passada na listagem
- [x] Manter eventos concluídos visíveis na lista (não sumir)
- [x] Adicionar filtro "Todos / Ativos / Concluídos" na página de Eventos

## Tarefa: Zerar Banco de Dados para Testes Internos

- [x] Apagar todos os dados de teste (credenciamentos, colaboradores, veículos, eventos, fornecedores, usuários não-admin)
- [x] Manter apenas o usuário admin (Lincoln)

## Feature: Campo "Confronto" no Evento

- [x] Adicionar coluna `confronto` (varchar, nullable) na tabela events do schema
- [x] Executar db:push para migrar o banco
- [x] Atualizar helpers createEvent e updateEvent no db.ts para incluir confronto
- [x] Atualizar procedures events.create e events.update no routers.ts para aceitar confronto
- [x] Adicionar campo Confronto no EventForm.tsx
- [x] Atualizar excelExport.ts para usar event.confronto na linha CONFRONTO do Excel
- [x] Atualizar exportRouters.ts para incluir confronto nos dados passados ao generateAccreditationsExcel

## Feature: Endpoint de Saúde

- [x] Adicionar GET /api/health no servidor Express retornando status, timestamp e uptime

## Feature: Campo "Data e Horário de Chegada" no Veículo + Revisão Geral

- [x] Adicionar coluna `arrivalDateTime` na tabela eventVehicles do schema
- [x] Executar db:push para migrar o banco
- [x] Adicionar campo "Data e Horário de Chegada" no formulário de vinculação de veículo (Accreditations.tsx)
- [x] Atualizar procedures vehicles.addToEvent e vehicles.updateInEvent no vehiclesRouter.ts
- [x] Atualizar getEventVehicles no db.ts para retornar arrivalDateTime no SELECT
- [x] excelExport.ts já usa arrivalDateTime na coluna "DATA E HORÁRIO DE CHEGADA" (verificado)
- [x] exportRouters.ts já mapeia ev.arrivalDateTime corretamente (verificado)

## Feature: Campo "Confronto" no Card do Evento

- [x] Exibir campo confronto no card do evento em Events.tsx (abaixo do título, se preenchido)

## Feature: Filtro de Status na Exportação Excel

- [x] Atualizar procedure `exports.exportAccreditations` para aceitar parâmetro `statusFilter` (array de status)
- [x] Atualizar procedure `exports.exportEventFull` para aceitar parâmetro `statusFilter`
- [x] Filtrar credenciamentos pelo status selecionado antes de gerar o Excel
- [x] Adicionar dialog de opções de exportação em Accreditations.tsx com checkboxes de status
- [x] Opções: Aprovado / Credenciado / Pendente / Rejeitado (multi-seleção)
- [x] Padrão sugerido: "Aprovado + Credenciado" pré-selecionado (lista final de acesso)
- [x] Exibir contagem de registros por status no dialog de exportação

## Bug Fix: Formulários de Edição sem Dados Pré-preenchidos

- [x] EventForm.tsx — corrigido com useEffect + form.reset() ao mudar o evento
- [x] CollaboratorForm.tsx — corrigido com useEffect + form.reset() ao mudar o colaborador
- [x] Suppliers.tsx (modal de edição) — já funcionava corretamente (estado local populado em openEditDialog)
- [x] JobFunctions.tsx (modal de edição) — já funcionava corretamente (estado local populado em openEditDialog)
- [x] Users.tsx (modal de edição) — já funcionava corretamente (estado local populado em openEditDialog)
- [x] Vehicles.tsx (modal de edição) — já funcionava corretamente (estado local populado em openEdit)

## Feature: Importação em Lote de Eventos via Excel

- [x] Analisar fluxo de batch import de colaboradores para replicar o padrão
- [x] Criar procedures `batchImports.batchImportEvents` e `batchImports.confirmBatchImportEvents` no backend
- [x] Criar `exports.downloadEventsTemplate` com template Excel (10 colunas, aba Instruções)
- [x] Implementar funções `generateEventsTemplate` e `parseEventsExcel` no excelExport.ts
- [x] Implementar modal de importação em lote em Events.tsx (upload → preview → confirmação)
- [x] Exibir erros de validação por linha no preview
- [x] Exibir resumo de sucesso/erro após importação
- [x] Adicionar botões "Template Excel" e "Importar em Lote" no cabeçalho da aba Eventos

## Bug Fix: Importação em Lote de Colaboradores + Templates Excel

- [x] Corrigir bug na importação em lote de colaboradores (linha 2 de exemplo era processada como dado real)
- [x] Adicionar coluna "Fornecedor" no template Excel de colaboradores
- [x] Template Excel de colaboradores: ler a partir da linha 2 (sobrescrever exemplo), ignorar linhas vazias
- [x] Template Excel de eventos: ler a partir da linha 2 (sobrescrever exemplo)
- [x] Alinhar nomes das colunas dos templates com os campos do formulário manual
- [x] Adicionar colunas Acesso e Informações do Veículo no template de colaboradores
- [x] processBatchImport: resolver supplierId e jobFunctionId por nome (lookup)

## Bug Fix: Card do Evento

- [x] Corrigir layout do card: confronto abaixo do nome (text-foreground/80), local e data na CardDescription
- [x] Corrigir bug de data: adicionar 'T12:00:00' para evitar problema de fuso horário UTC-3
- [x] Corrigir campos: exibir Prazo de Cadastro (D-4) e Liberação de Credenciais (D-3) separadamente no card

## Feature: Filtro de Período e Barra de Pesquisa na Aba Eventos

- [x] Adicionar barra de pesquisa por nome, local, confronto ou WO
- [x] Adicionar filtro de data inicial e data final (período do evento)
- [x] Filtros aplicados em tempo real (client-side, sem nova requisição)
- [x] Exibir contagem de eventos encontrados com os filtros ativos
- [x] Botão para limpar todos os filtros (aparece apenas quando algum filtro está ativo)

## Bug Fix: Templates Excel Desatualizados

- [x] Adicionar timestamp no nome dos templates (colaboradores, eventos, veículos) para evitar cache S3
- [x] Colunas do template de colaboradores: Nome Completo, CPF, Email, Telefone, Função, Acesso, Fornecedor, Informações do Veículo
- [x] Colunas do template de eventos: Nome do Evento, Data do Evento, Local, Confronto, WO, Federação, Tipo de Evento, Prazo de Cadastro, Liberação de Credenciais, Observações

## Feature: Alerta Automático por Email D-4

- [x] Criar função `getEventsWithDeadlineTomorrow` no db.ts (compara DATE com DATE_ADD(NOW(), INTERVAL 1 DAY))
- [x] Criar função `getSuppliersForEvent` no db.ts (fornecedores vinculados ao evento via event_suppliers)
- [x] Atualizar `sendD4Notification` para usar fornecedores vinculados ao evento (fallback para todos)
- [x] Criar arquivo `server/cronJobs.ts` com job diário às 08h (America/Sao_Paulo) usando node-cron
- [x] Registrar `startCronJobs()` no servidor principal após server.listen
- [x] Email HTML com cabeçalho vermelho, tabela de detalhes do evento e destaque no prazo
- [x] Registrar envio no banco de dados (tabela notifications) para auditoria

## Bug Fix: Layout do Card de Evento

- [x] Confronto como título principal (em cima, negrito grande, uppercase)
- [x] Nome do Evento abaixo do confronto (texto menor, muted)
- [x] Quando não há confronto, Nome do Evento permanece como título principal

## Feature: Upload de Foto do Colaborador

- [x] Criar procedure `collaborators.uploadPhoto` no backend (recebe base64, faz upload para S3, retorna URL)
- [x] Substituir campo "URL da Foto" por componente de upload com preview em CollaboratorForm.tsx
- [x] Preview da imagem atual ao editar colaborador (carrega foto existente do S3)
- [x] Botão para remover foto
- [x] Validação de tipo (apenas imagens) e tamanho máximo (5MB)
- [x] Botão desabilitado durante upload para evitar duplo envio

## Feature: Seleção Múltipla de Fornecedores em Conceder Acesso

- [x] Criar procedure `eventSuppliers.grantAccessBatch` para aceitar array de supplierIds
- [x] Atualizar modal "Conceder Acesso" em EventAccess.tsx com checkboxes para múltiplos fornecedores
- [x] Exibir apenas fornecedores que ainda não têm acesso ao evento (filtro automático)
- [x] Botão "Selecionar todos" / "Desmarcar todos" para concessão em massa
- [x] Barra de busca para filtrar fornecedores no modal
- [x] Contador de selecionados no botão de confirmação
- [x] Toast com resumo de concedidos vs. já existentes

## Bug Fix: Data com Um Dia a Menos nos Cards (Definitivo)

- [x] Investigar como as datas são armazenadas no banco (DATE vs DATETIME vs timestamp)
- [x] Verificar o que o Drizzle retorna para campos DATE (objeto Date com hora UTC 00:00:00)
- [x] Corrigir a exibição no frontend para não sofrer offset de fuso horário
- [x] Verificar se o bug afeta também o formulário de edição (EventForm.tsx)
- [x] Verificar se o bug afeta Prazo de Cadastro e Liberação de Credenciais

## Bug Fix: Perfil Gestor → Tecnologia

- [x] Renomear role 'gestor' para 'tecnologia' no schema do banco (enum MySQL)
- [x] Migrar o banco de dados com o novo enum
- [x] Atualizar todos os arquivos do servidor (routers.ts, db.ts, supplierAccessControl.ts, vehiclesRouter.ts, eventSupplierRouter.ts)
- [x] Corrigir getAccessibleEvents para incluir 'tecnologia' como role com acesso total a eventos
- [x] Corrigir Home.tsx para exibir o label correto para cada role
- [x] Atualizar todos os arquivos do frontend (DashboardLayout, Users, AuditLogs, Events, Collaborators, etc.)
- [x] Atualizar arquivos de teste para usar 'tecnologia' em vez de 'gestor'
- [x] Executar pnpm db:push para aplicar a migração
- [x] Executar testes para confirmar 0 falhas

## Feature: Esqueci Minha Senha (Forgot Password)
- [x] Adicionar tabela `password_reset_tokens` no schema (token, userId, expiresAt, usedAt)
- [x] Criar tabela no banco via SQL direto (db:push falhou por erro de require)
- [x] Adicionar funções de DB: createPasswordResetToken, getPasswordResetToken, markTokenAsUsed
- [x] Adicionar função sendPasswordResetEmail no emailService.ts
- [x] Adicionar procedure `auth.forgotPassword` (pública): recebe email, gera token, envia email
- [x] Adicionar procedure `auth.resetPassword` (pública): recebe token + nova senha, valida e atualiza
- [x] Criar página ForgotPassword.tsx com formulário de email
- [x] Criar página ResetPassword.tsx com formulário de nova senha + confirmação
- [x] Adicionar link "Esqueci minha senha" na página Login.tsx
- [x] Registrar rotas /esqueci-senha e /redefinir-senha no App.tsx
- [x] Escrever testes para os novos procedures (11 testes passando)

## Ajuste de Permissões: Perfil Tecnologia

- [x] Aba Eventos: remover botão "Novo Evento" e ações de editar/excluir para perfil tecnologia (somente visualização)
- [x] Aba Colaboradores: liberar cadastro de novos colaboradores para perfil tecnologia
- [x] Aba Usuários: remover botão "Novo Usuário" para perfil tecnologia (somente visualização)

## Feature: Novo Perfil "Esporte"
- [x] Atualizar enum `role` no schema do banco para incluir 'esporte'
- [x] Migrar banco de dados com o novo enum (via SQL direto)
- [x] Atualizar `fornecedorProcedure` no backend para incluir 'esporte'
- [x] Atualizar todas as verificações de role 'fornecedor' no routers.ts para incluir 'esporte'
- [x] Atualizar eventSupplierRouter.ts para incluir 'esporte'
- [x] Atualizar vehiclesRouter.ts para incluir 'esporte'
- [x] Atualizar exportRouters.ts para incluir 'esporte'
- [x] Atualizar labels/cores do perfil 'esporte' em Users.tsx
- [x] Adicionar 'esporte' nos filtros e selects de perfil em Users.tsx
- [x] Atualizar condicionais de UI em Collaborators.tsx para incluir 'esporte'
- [x] Atualizar condicionais de UI em Vehicles.tsx para incluir 'esporte'
- [x] Atualizar condicionais de UI em Accreditations.tsx para incluir 'esporte'
- [x] Atualizar menu lateral (DashboardLayout) para incluir 'esporte' nos itens de menu
- [x] Atualizar label do perfil na Home.tsx para exibir 'Esporte'

## Ajuste: Email e Telefone Opcionais no Cadastro de Colaboradores
- [x] Tornar colunas email e phone nullable no schema (drizzle/schema.ts)
- [x] Alterar colunas no banco via SQL (ALTER TABLE)
- [x] Remover obrigatoriedade de email e phone no procedure create do routers.ts
- [x] Remover obrigatoriedade de phone no procedure update do routers.ts
- [x] Atualizar schema de validação createCollaboratorSchema no CollaboratorForm.tsx
- [x] Remover asterisco (*) dos labels Telefone e Email no formulário
- [x] Atualizar cabeçalho do template Excel (remover * de Email e Telefone)
- [x] Atualizar instruções do template Excel (mover email/telefone para campos opcionais)
- [x] Atualizar validação do parseCollaboratorsExcel (email e phone não são mais obrigatórios)

## Feature: Importação em Lote de Fornecedores
- [x] Criar função `generateSuppliersTemplate` no excelExport.ts (template Excel com colunas: Nome*, CNPJ, Contato, Email, Telefone)
- [x] Criar função `parseSuppliersExcel` no excelExport.ts (parser com validação de campos obrigatórios)
- [x] Adicionar procedure `downloadSuppliersTemplate` no exportRouters.ts
- [x] Adicionar procedure `batchImportSuppliers` no exportRouters.ts (recebe base64, chama parser, cria fornecedores)
- [x] Adicionar botões "Template Excel" e "Importar Lote" na página Suppliers.tsx
- [x] Implementar dialog de importação com feedback de erros/sucessos

## Correção: Campo Fornecedor na Edição de Colaboradores (Admin)
- [x] Adicionar `supplierId` no editCollaboratorSchema (opcional) no CollaboratorForm.tsx
- [x] Exibir seletor de Fornecedor no modo edição somente para admin, pré-populado com o fornecedor atual
- [x] Adicionar `supplierId` no input da procedure `collaborators.update` no routers.ts

## Correção: Restrição de Colaboradores por Fornecedor (Tecnologia e Esporte)
- [x] Corrigir `collaborators.list`: tecnologia agora filtra por supplierId (igual a fornecedor/esporte); somente admin vê todos
- [x] Corrigir `collaborators.getById`: tecnologia incluída na verificação de ownership
- [x] Corrigir `collaborators.search`: tecnologia incluída no filtro por supplierId
- [x] Corrigir `collaborators.update`: tecnologia incluída na verificação de ownership
- [x] Corrigir `collaborators.delete`: tecnologia incluída na verificação de ownership
- [x] Corrigir `collaborators.create`: tecnologia usa supplierId próprio (não pode criar para outro fornecedor)

## Correção: Visibilidade de Colaboradores para Perfil Esporte
- [x] Adicionar coluna `createdByRole` na tabela `collaborators` no schema e banco
- [x] Gravar `createdByRole` ao criar colaborador (procedure create)
- [x] Ajustar `collaborators.list`: perfil Esporte vê colaboradores criados por Esporte ou ADM
- [x] Ajustar `collaborators.getById` e `collaborators.search` para a mesma regra
- [x] Atualizar `searchCollaborators` no db.ts para suportar filtro por createdByRoles

## Padronização: Textos em Caixa Alta
- [x] Aplicar text-transform: uppercase global no CSS (index.css) para todos os textos do sistema
- [x] Ajustar export Excel de credenciamentos: reduzir tamanho da logo SporTV (br: col 1, row 3)
- [x] Ajustar export Excel de credenciamentos: padronizar textos em maiúsculo nos dados de pessoas e veículos

## Feature: Campo de Busca por Nome ou CPF na Aba Colaboradores
- [x] Adicionar campo de input com ícone de lupa acima da listagem de colaboradores
- [x] Implementar debounce de 400ms para evitar requisições a cada tecla
- [x] Detectar automaticamente se o texto é CPF (dígitos) ou nome (texto)
- [x] Usar procedure `collaborators.search` com parâmetro `name` ou `cpf` conforme o input
- [x] Exibir contador de resultados quando há busca ativa
- [x] Botão X para limpar a busca rapidamente
- [x] Atualizar `searchCollaborators` no db.ts para incluir join com suppliers (retorna supplierName)
- [x] Respeitar restrições de visibilidade por perfil (esporte/tecnologia/fornecedor)

## Melhoria: Campo Acesso com Opções Fixas
- [x] Substituir campo de texto livre "Acesso" por Select com opções: TV Compound, Cabine, Tribuna, Campo, Zona Mista, Todos

## Melhoria: Template Excel de Eventos sem Prazo de Cadastro e Fechamento
- [x] Remover colunas "Prazo de Cadastro" e "Fechamento" do template Excel de eventos
- [x] Calcular automaticamente D-4 (Prazo de Cadastro) e D-3 (Fechamento) no parser a partir da Data do Evento
- [x] Atualizar linha de exemplo e instruções do template para refletir os campos calculados automaticamente

## Bug: Inconsistências Perfil Fornecedor
- [ ] Dashboard fornecedor: mostrar apenas eventos vinculados e colaboradores cadastrados por ele
- [ ] Aba Eventos: exibir apenas eventos vinculados ao fornecedor logado
- [ ] Aba Credenciamentos: exibir apenas eventos vinculados ao fornecedor logado

## Correção: Visibilidade de Colaboradores para Perfil Tecnologia
- [x] Adicionar coluna `createdBy` (userId) na tabela `collaborators` no schema e banco
- [x] Gravar `createdBy` ao criar colaborador (procedure create)
- [x] Ajustar `collaborators.list`: perfil Tecnologia vê apenas colaboradores que ele mesmo criou (filtro por createdBy = userId)
- [x] Ajustar `collaborators.getById`: tecnologia só pode ver colaborador se createdBy === userId
- [x] Ajustar `collaborators.search`: tecnologia filtra por createdBy = userId
- [x] Ajustar `collaborators.update` e `collaborators.delete`: tecnologia só pode editar/excluir se createdBy === userId
- [x] Adicionar função `getCollaboratorsByCreatedBy(userId)` no db.ts
- [x] Atualizar `searchCollaborators` no db.ts para suportar filtro por `createdBy`

## Ajuste: Novo Modelo de Export de Credenciamentos
- [x] Substituir logo única SporTV/Premiere por três logos separadas: Globo (esq), SporTV (centro), Premiere (abaixo SporTV)
- [x] Mover data de coluna H para coluna F (mesma coluna de ACESSO), alinhada à direita
- [x] Remover linhas de CAMPEONATO/CONFRONTO/LOCAL do cabeçalho
- [x] Tabela de pessoas começa na linha 7 (cabeçalho) e dados na linha 8
- [x] Logos carregadas localmente do servidor (server/logo_globo.png, server/logo_sportv.png, server/logo_premiere.png)

## Ajuste: Tamanho das Logos no Export Excel
- [x] Ajustar posicionamento das logos para corresponder ao modelo original (Globo menor à esquerda, SporTV maior ao centro, Premiere abaixo do SporTV)

## Remoção: Aprovação de Colaboradores/Veículos no Credenciamento
- [x] Remover status "pendente" — ao credenciar, colaborador/veículo entra direto como "aprovado"
- [x] Remover botões de aprovar/rejeitar da UI de credenciamentos
- [x] Remover procedures/lógica de aprovação do backend (routers.ts)
- [x] Atualizar procedure de criação de credenciamento para gravar status "aprovado" diretamente
- [x] Remover filtros/abas de "pendente" e "aprovação" da tela de credenciamentos

## Ajuste: Lista de Eventos em Acesso a Eventos
- [x] Exibir na seleção apenas eventos com data de realização a partir de hoje

## Preparação: Hospedagem Externa com Docker
- [x] Auditar variáveis de ambiente e dependências necessárias fora da plataforma atual
- [x] Criar Dockerfile de produção para aplicação Node.js
- [x] Criar guia de implantação externa e arquivo de variáveis de exemplo
- [x] Criar testes do adaptador de armazenamento S3 externo
- [x] Validar a compilação de produção antes da entrega

## Correção: CPF Duplicado sem Visibilidade para Fornecedor
- [x] Auditar a validação de CPF na criação manual e na importação por fornecedor
- [ ] Ajustar a regra para evitar bloqueio indevido quando o CPF pertence a outro fornecedor
- [ ] Cobrir os cenários de CPF entre fornecedores com testes automatizados
- [x] Reativar e atualizar no cadastro manual o colaborador inativo que tenha o mesmo CPF

## Contingência: Hospedagem e Backup Externos
- [x] Pesquisar plataformas de hospedagem temporária compatíveis com Docker
- [x] Documentar procedimento de backup verificável de código, banco de dados e arquivos

## Execução: Backup Completo
- [x] Gerar arquivo compactado do código versionado
- [x] Gerar dump completo e comprimido do banco de dados
- [x] Validar checksums e disponibilizar os arquivos para download

## Sincronização: GitHub
- [x] Enviar a versão atual do projeto para kayegomes/sport-accreditation-platform
