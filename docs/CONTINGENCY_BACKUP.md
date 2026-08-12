# Contingência de hospedagem e backup completo

Este roteiro preserva os três componentes que compõem a aplicação: **código**, **banco de dados** e **arquivos armazenados**. O backup só deve ser considerado concluído após uma conferência de integridade e, idealmente, uma restauração de teste.

> **Importante:** guarde senhas, chaves de API e URLs de conexão em um cofre de segredos. Nunca inclua arquivos `.env` ou credenciais em arquivos ZIP enviados por e-mail ou adicionados ao GitHub.

## Hospedagem temporária recomendada

| Opção | Adequação para os dias de contingência | Limitações relevantes |
|---|---|---|
| **Koyeb Free Instance** | Opção mais simples para testar o `Dockerfile` sem custo; aceita Docker e fornece uma instância gratuita. | Somente 512 MB de RAM, 0,1 vCPU, uma instância por organização e desligamento após uma hora sem tráfego. Não é indicada pelo próprio provedor para produção. [1] |
| **Render Free Web Service** | Interface simples, deploy direto a partir do repositório e suporte oficial a `Dockerfile`. | Desliga após 15 minutos sem tráfego e pode reiniciar; o próprio Render informa que o plano grátis não é para produção. [2] [3] |
| **Google Cloud Run** | Melhor alternativa temporária se for aceitável configurar conta de cobrança, pois executa diretamente a imagem Docker e possui franquia mensal de CPU, memória e requisições. | Serviços podem escalar a zero; o agendador de e-mails não deve depender do processo web nesse modo. [4] |
| **Oracle Cloud Always Free** | Melhor alternativa sem suspensão por inatividade quando houver capacidade: uma VM pode manter Docker e o agendador ativos. | Exige mais configuração operacional, verificação por cartão e disponibilidade de capacidade. Contas sem uso por 30 dias podem ser consideradas abandonadas. [5] |

Para uma janela de apenas dois ou três dias, **Koyeb ou Render** reduzem o esforço de publicação, mas não oferecem garantia de processo ativo. Se os alertas automáticos por e-mail precisarem continuar rodando no horário previsto, prefira uma **VM Oracle Always Free** ou uma pequena instância paga de outro provedor, mantendo `ENABLE_CRON_JOBS=true` em uma única instância.

## 1. Congelar e salvar uma versão do código

O projeto já possui o `Dockerfile` e o guia de implantação externa em `docs/DEPLOYMENT_EXTERNAL.md`. Antes da pausa, salve um checkpoint e faça também uma cópia independente do código.

```bash
# No diretório do projeto, após salvar o último checkpoint
git status
git log -1 --oneline
git archive --format=zip --output=sportv-credenciamento-codigo-AAAA-MM-DD.zip HEAD
sha256sum sportv-credenciamento-codigo-AAAA-MM-DD.zip > sportv-credenciamento-codigo-AAAA-MM-DD.zip.sha256
```

Envie o ZIP e o arquivo `.sha256` para um armazenamento externo confiável. Para redundância, mantenha também uma cópia em um repositório privado do GitHub. Antes de considerar o GitHub como backup, confirme que o commit mais recente está visível no repositório remoto.

## 2. Fazer backup lógico do banco de dados

Use uma máquina segura que tenha o cliente MySQL instalado e acesso ao banco. O valor de `DATABASE_URL` deve vir do gerenciador de segredos ou das informações de conexão do banco; não o exponha no terminal compartilhado.

```bash
# Exemplo: substitua pelos dados reais somente no ambiente seguro.
mysqldump \
  --single-transaction \
  --routines \
  --triggers \
  --events \
  --set-gtid-purged=OFF \
  --host=SEU_HOST \
  --port=3306 \
  --user=SEU_USUARIO \
  --databases sportv_credenciamento \
  > sportv-credenciamento-banco-AAAA-MM-DD.sql

gzip -9 sportv-credenciamento-banco-AAAA-MM-DD.sql
sha256sum sportv-credenciamento-banco-AAAA-MM-DD.sql.gz \
  > sportv-credenciamento-banco-AAAA-MM-DD.sql.gz.sha256
```

Em bancos TiDB, valide previamente a compatibilidade do dump com o provedor de destino. Para uma restauração de teste em MySQL, crie um banco vazio e execute:

```bash
gunzip -c sportv-credenciamento-banco-AAAA-MM-DD.sql.gz | mysql \
  --host=HOST_DE_TESTE --port=3306 --user=USUARIO_DE_TESTE
```

Após restaurar, confira pelo menos as tabelas de usuários, fornecedores, eventos, colaboradores, veículos, credenciamentos e logs. Compare as contagens de linhas entre origem e destino.

## 3. Preservar fotos e arquivos Excel

O banco armazena URLs para fotos, arquivos de importação e exportações Excel; os bytes ficam no armazenamento de objetos. Faça uma cópia desses objetos para um bucket externo (S3, R2 ou MinIO) antes da migração. A lista de URLs pode ser obtida das colunas de fotos dos colaboradores e dos registros de importação/exportação.

Valide que cada arquivo copiado pode ser aberto a partir do novo bucket. Na configuração da aplicação externa, use `STORAGE_PROVIDER=s3` e informe as credenciais do novo bucket conforme `docs/environment.external.example`.

## 4. Fazer o teste de restauração e publicar

Monte um ambiente de teste usando a imagem Docker, o banco restaurado e o bucket externo. Confirme, no mínimo, login por e-mail/senha, listagem de eventos, cadastro de colaborador, upload de foto, exportação de Excel e envio de e-mail. Só depois aponte o domínio para o provedor temporário.

Quando o domínio estiver no novo provedor, mantenha o ambiente anterior como contingência até concluir a validação. O endpoint `GET /api/health` pode ser usado pelo monitoramento da plataforma externa.

## Checklist de recuperação

- [ ] Checkpoint e ZIP do código com checksum armazenados fora do ambiente.
- [ ] Commit confirmado em repositório Git privado externo.
- [ ] Dump do banco comprimido, com checksum e restauração de teste aprovada.
- [ ] Fotos, importações e arquivos Excel copiados para bucket externo.
- [ ] Segredos cadastrados no novo provedor, sem inclusão em Git ou ZIP.
- [ ] Imagem Docker publicada e `/api/health` respondendo.
- [ ] Fluxos de login, credenciamento, exportação e e-mail validados.
- [ ] `ENABLE_CRON_JOBS=true` somente em uma instância.

## Referências

[1] [Koyeb — Instances](https://www.koyeb.com/docs/reference/instances)

[2] [Render — Deploy for Free](https://render.com/docs/free)

[3] [Render — Docker](https://render.com/docs/docker)

[4] [Google Cloud Run — Pricing](https://cloud.google.com/run/pricing)

[5] [Oracle Cloud — Free Tier](https://www.oracle.com/cloud/free/)
