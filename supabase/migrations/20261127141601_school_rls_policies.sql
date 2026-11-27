/*
# Políticas de segurança por função (RLS) para o SIGE

1. Tabelas abrangidas
- Todas as tabelas criadas na migração anterior.

2. Funções auxiliares de segurança
- `is_staff_member()`: verifica se quem chama é um funcionário ativo.
- `is_role(roles)`: verifica se a função do utilizador atual está numa lista.
- `current_school_id()`: devolve a escola do funcionário atual.

3. Notas
- São SECURITY DEFINER para evitar recursão de RLS na tabela `profiles`.
- Migração de políticas propriamente dita aplicada em seguida, tabela a tabela.
*/

create or replace function public.is_staff_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and active = true
  );
$$;

create or replace function public.is_role(roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and active = true
      and role = any(roles)
  );
$$;

create or replace function public.current_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select school_id from public.profiles where id = auth.uid() and active = true;
$$;
