# SIGE — Escola Tamara (v1.2)

Aplicação web responsiva inicial, preparada para computador e telemóvel.

## Incluído
- Login por email e palavra-passe via Supabase Auth.
- Leitura do perfil e escola associada.
- Painel com contagem de alunos, funcionários e matrículas.
- Listagem e pesquisa de alunos.
- Formulário de cadastro de aluno.
- Geração automática do número de processo pelo trigger SQL já instalado.
- Navegação para módulos de matrículas e funcionários.
- Migração inicial de políticas RLS por escola e função.

## Antes de usar
1. No Supabase, abra SQL Editor e execute `supabase/01_security_policies.sql`.
2. Confirme que o utilizador administrador tem perfil ativo em `public.profiles`, associado à escola.
3. Em Project Settings > API, copie a Project URL e a chave `anon`/`publishable`.
4. Crie `.env` na raiz a partir de `.env.example`.
5. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

**Nunca use a chave `service_role` no navegador, no `.env` do Vite ou neste repositório.**

## Executar num computador
Requer Node.js 20 ou superior.

```bash
npm install
npm run dev
```

O Vite apresenta um endereço local para abrir no navegador.

Para validar a compilação:

```bash
npm run build
```

## Limites desta versão
- O módulo de cadastro e consulta de alunos está ligado à base de dados.
- Matrículas ainda dependem da configuração de anos letivos, classes e turmas.
- A criação de contas de funcionários não é feita diretamente pelo navegador. Deve ser implementada por Edge Function/servidor usando a chave `service_role` apenas no servidor, com validação de função e escola.
- O módulo financeiro, notas, assiduidade, impressão de ficha e recuperação de palavra-passe ainda serão desenvolvidos.
- O painel só apresenta dados reais depois de configurar as variáveis de ambiente e aplicar as políticas SQL.

## Segurança
A migração adiciona políticas de leitura/escrita com base na escola e na função. Revise e teste as políticas com contas de cada perfil antes de introduzir dados pessoais reais.
