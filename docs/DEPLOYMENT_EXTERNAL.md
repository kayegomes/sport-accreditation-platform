# Implantação externa com Docker

Este projeto é uma aplicação Node.js única: o servidor Express entrega a API tRPC e os arquivos estáticos do React compilado. O contêiner disponibiliza também o endpoint de monitoramento `GET /api/health`.

> **Antes da virada:** mantenha um backup validado do banco de dados e registre as variáveis de ambiente em um cofre de segredos do provedor escolhido. Não copie credenciais do ambiente atual para repositórios ou arquivos versionados.

## Serviços necessários

| Serviço | Finalidade | Configuração exigida |
|---|---|---|
| MySQL ou TiDB gerenciado | Dados de usuários, eventos, colaboradores e credenciamentos | `DATABASE_URL` |
| Bucket compatível com S3 | Fotos de colaboradores e arquivos Excel exportados | `STORAGE_PROVIDER=s3`, `S3_BUCKET`, credenciais e, se necessário, endpoint |
| Resend | E-mails de acesso e alertas dos eventos | `RESEND_API_KEY` |
| Hospedagem de contêiner | Execução do serviço web | Porta definida pelo provedor via `PORT` |

O modo externo usa login local por e-mail e senha. Serviços internos de autenticação, notificações, IA, mapas e armazenamento da plataforma atual não devem ser configurados como dependência da hospedagem externa. Para o fluxo atual de credenciamento, o único serviço interno substituído no código é o armazenamento de arquivos, que passa a aceitar S3 compatível.

## Preparação do ambiente

Use `docs/environment.external.example` como referência no gerenciador de segredos da plataforma externa ou em um arquivo seguro fora do repositório. Gere `JWT_SECRET` com material criptograficamente aleatório e não reutilize a chave de sessões já existente.

| Variável | Obrigatória | Observação |
|---|---:|---|
| `DATABASE_URL` | Sim | URL do MySQL/TiDB acessível pela hospedagem externa. |
| `JWT_SECRET` | Sim | Chave longa e secreta para cookies de sessão. |
| `RESEND_API_KEY` | Sim | Necessária para e-mails de primeiro acesso, redefinição de senha e alertas. |
| `STORAGE_PROVIDER` | Sim | Use `s3` fora do ambiente atual. |
| `S3_BUCKET`, `S3_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Sim | Credenciais de leitura e escrita do bucket. |
| `S3_ENDPOINT` | Condicional | Obrigatória para R2, MinIO e outros S3 compatíveis; deixe vazia para AWS S3. |
| `S3_PUBLIC_BASE_URL` | Opcional | URL pública/CDN do bucket. Sem ela, o sistema gera links assinados temporários. |
| `ENABLE_CRON_JOBS` | Sim | Use `true` em somente uma instância para evitar e-mails duplicados. |

## Banco de dados

Crie um banco vazio no provedor de dados e aplique o schema **antes** de encaminhar tráfego ao novo serviço. A execução pode ser feita a partir de uma cópia segura do código com as mesmas variáveis de produção:

```bash
pnpm install --frozen-lockfile
pnpm db:push
```

Para preservar o histórico, exporte e restaure o banco atual usando a ferramenta compatível com o provedor de origem e destino. Faça uma restauração de teste e confira usuários, eventos, credenciamentos, fornecedores, fotos e arquivos exportados antes da mudança de DNS.

## Build e execução local

```bash
docker build -t sportv-credenciamento:latest .
docker run --rm -p 3000:3000 --env-file /caminho/seguro/.env sportv-credenciamento:latest
```

Após iniciar, confirme `http://localhost:3000/api/health` e realize uma validação funcional de login, criação de colaborador, upload de foto, exportação Excel e envio de e-mail.

## Publicação em uma plataforma externa

Use uma plataforma que aceite imagens Docker e permita configurar variáveis de ambiente, domínio personalizado e verificação de saúde. Publique a imagem produzida pelo `Dockerfile`, configure a porta automática fornecida pelo provedor e aponte a verificação de saúde para `/api/health`.

O serviço executa o agendador de alertas por e-mail dentro da própria aplicação. Se a plataforma usar múltiplas réplicas, deixe `ENABLE_CRON_JOBS=true` em somente uma instância dedicada; nas demais, use `false`. Isso evita notificações repetidas.

## Troca de domínio com menor indisponibilidade

Mantenha a aplicação externa pronta, execute os testes de produção e só então atualize o DNS. Reduza o TTL do domínio com antecedência, preserve o ambiente atual como contingência e monitore `/api/health`, logs de erro e envio de e-mails durante a janela de mudança.

## Checklist operacional

- [ ] Backup do banco restaurado e validado no novo provedor.
- [ ] Bucket S3 criado e com permissões de leitura/escrita para a aplicação.
- [ ] E-mail de produção configurado e domínio remetente validado no Resend.
- [ ] Todas as variáveis de `.env.example` inseridas no gerenciador de segredos.
- [ ] Migrações aplicadas antes do primeiro acesso de usuários.
- [ ] Login, exportação, upload e e-mail de redefinição testados no novo domínio.
- [ ] Agendador ativo em apenas uma instância.
- [ ] DNS alterado somente após a validação completa.
