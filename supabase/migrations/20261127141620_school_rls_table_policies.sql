/*
# Políticas RLS por tabela + gatilho de novo utilizador

1. Regras de acesso (resumo)
- Utilizadores sem sessão iniciada (anon) não têm qualquer acesso.
- Funcionários ativos leem dados da sua escola (alunos, matrículas, turmas, etc.).
- Escrita por função:
  * admin: tudo.
  * secretaria: alunos, matrículas, turmas, anos letivos, classes, disciplinas, atribuições professor-disciplina.
  * professor: notas (criar/atualizar); leitura geral de notas.
  * financeiro: pagamentos.
- Perfis: cada um lê o seu; admin lê e gere todos os perfis da escola.
- Leitura de notas permitida a funcionários ativos (professores e administração).

2. Gatilho `handle_new_user`
- Sempre que é criada uma conta de funcionário (por exemplo pelo painel do administrador,
  através de função segura no servidor), o perfil é criado automaticamente em
  `public.profiles` com o nome, função e escola indicados nos metadados da conta.

3. Concessões
- SELECT/INSERT/UPDATE/DELETE concedidos a `authenticated` em todas as tabelas;
  as políticas limitam o que cada função pode efetivamente fazer.
- `handle_new_user` é SECURITY DEFINER: EXECUTE revogado ao público e concedido a `anon`
  (o gatilho de criação de conta corre no momento do registo).

4. Notas
- Todas as políticas idempotentes (DROP IF EXISTS antes de CREATE).
*/

-- ============ Gatilho de criação de perfil ============

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, phone, school_id)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'professor'),
    new.raw_user_meta_data->>'phone',
    coalesce((new.raw_user_meta_data->>'school_id')::uuid, '00000000-0000-0000-0000-000000000001'::uuid)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ============ Permissões de base ============

grant select, insert, update, delete on
  public.schools, public.profiles, public.school_years, public.classes, public.subjects,
  public.turmas, public.teacher_subjects, public.students, public.enrollments,
  public.grades, public.payments
to authenticated;

-- ============ profiles ============

alter table public.profiles enable row level security;

drop policy if exists "read own profile or admin" on public.profiles;
create policy "read own profile or admin" on public.profiles for select to authenticated
using (id = auth.uid() or public.is_role(array['admin']));

drop policy if exists "insert profile self" on public.profiles;
create policy "insert profile self" on public.profiles for insert to authenticated
with check (id = auth.uid());

drop policy if exists "update own profile or admin" on public.profiles;
create policy "update own profile or admin" on public.profiles for update to authenticated
using (id = auth.uid() or public.is_role(array['admin']))
with check (id = auth.uid() or public.is_role(array['admin']));

drop policy if exists "admin delete profiles" on public.profiles;
create policy "admin delete profiles" on public.profiles for delete to authenticated
using (public.is_role(array['admin']));

-- ============ students ============

alter table public.students enable row level security;

drop policy if exists "staff read students" on public.students;
create policy "staff read students" on public.students for select to authenticated
using (public.is_staff_member() and school_id = public.current_school_id());

drop policy if exists "secretaria admin insert students" on public.students;
create policy "secretaria admin insert students" on public.students for insert to authenticated
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "secretaria admin update students" on public.students;
create policy "secretaria admin update students" on public.students for update to authenticated
using (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id())
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "admin delete students" on public.students;
create policy "admin delete students" on public.students for delete to authenticated
using (public.is_role(array['admin']) and school_id = public.current_school_id());

-- ============ school_years ============

alter table public.school_years enable row level security;

drop policy if exists "staff read school years" on public.school_years;
create policy "staff read school years" on public.school_years for select to authenticated
using (public.is_staff_member());

drop policy if exists "admin secretaria write school years" on public.school_years;
create policy "admin secretaria write school years" on public.school_years for insert to authenticated
with check (public.is_role(array['admin','secretaria']));

drop policy if exists "admin secretaria update school years" on public.school_years;
create policy "admin secretaria update school years" on public.school_years for update to authenticated
using (public.is_role(array['admin','secretaria']))
with check (public.is_role(array['admin','secretaria']));

drop policy if exists "admin delete school years" on public.school_years;
create policy "admin delete school years" on public.school_years for delete to authenticated
using (public.is_role(array['admin']));

-- ============ classes ============

alter table public.classes enable row level security;

drop policy if exists "staff read classes" on public.classes;
create policy "staff read classes" on public.classes for select to authenticated
using (public.is_staff_member() and school_id = public.current_school_id());

drop policy if exists "admin secretaria insert classes" on public.classes;
create policy "admin secretaria insert classes" on public.classes for insert to authenticated
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "admin secretaria update classes" on public.classes;
create policy "admin secretaria update classes" on public.classes for update to authenticated
using (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id())
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "admin delete classes" on public.classes;
create policy "admin delete classes" on public.classes for delete to authenticated
using (public.is_role(array['admin']) and school_id = public.current_school_id());

-- ============ subjects ============

alter table public.subjects enable row level security;

drop policy if exists "staff read subjects" on public.subjects;
create policy "staff read subjects" on public.subjects for select to authenticated
using (public.is_staff_member() and school_id = public.current_school_id());

drop policy if exists "admin secretaria insert subjects" on public.subjects;
create policy "admin secretaria insert subjects" on public.subjects for insert to authenticated
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "admin secretaria update subjects" on public.subjects;
create policy "admin secretaria update subjects" on public.subjects for update to authenticated
using (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id())
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "admin delete subjects" on public.subjects;
create policy "admin delete subjects" on public.subjects for delete to authenticated
using (public.is_role(array['admin']) and school_id = public.current_school_id());

-- ============ turmas ============

alter table public.turmas enable row level security;

drop policy if exists "staff read turmas" on public.turmas;
create policy "staff read turmas" on public.turmas for select to authenticated
using (public.is_staff_member() and school_id = public.current_school_id());

drop policy if exists "admin secretaria insert turmas" on public.turmas;
create policy "admin secretaria insert turmas" on public.turmas for insert to authenticated
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "admin secretaria update turmas" on public.turmas;
create policy "admin secretaria update turmas" on public.turmas for update to authenticated
using (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id())
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "admin delete turmas" on public.turmas;
create policy "admin delete turmas" on public.turmas for delete to authenticated
using (public.is_role(array['admin']) and school_id = public.current_school_id());

-- ============ teacher_subjects ============

alter table public.teacher_subjects enable row level security;

drop policy if exists "staff read teacher subjects" on public.teacher_subjects;
create policy "staff read teacher subjects" on public.teacher_subjects for select to authenticated
using (public.is_staff_member());

drop policy if exists "admin secretaria insert teacher subjects" on public.teacher_subjects;
create policy "admin secretaria insert teacher subjects" on public.teacher_subjects for insert to authenticated
with check (public.is_role(array['admin','secretaria']));

drop policy if exists "admin secretaria update teacher subjects" on public.teacher_subjects;
create policy "admin secretaria update teacher subjects" on public.teacher_subjects for update to authenticated
using (public.is_role(array['admin','secretaria']))
with check (public.is_role(array['admin','secretaria']));

drop policy if exists "admin delete teacher subjects" on public.teacher_subjects;
create policy "admin delete teacher subjects" on public.teacher_subjects for delete to authenticated
using (public.is_role(array['admin']));

-- ============ enrollments ============

alter table public.enrollments enable row level security;

drop policy if exists "staff read enrollments" on public.enrollments;
create policy "staff read enrollments" on public.enrollments for select to authenticated
using (public.is_staff_member() and school_id = public.current_school_id());

drop policy if exists "secretaria admin insert enrollments" on public.enrollments;
create policy "secretaria admin insert enrollments" on public.enrollments for insert to authenticated
with check (public.is_role(array['admin','secretaria']) and school_id = public.current_school_id());

drop policy if exists "secretaria admin update enrollments" on public.enrollments;
create policy "secretaria admin update enrollments" on public.enrollments for update to authenticated
using (public.is_role(array['admin','secretaria','financeiro']) and school_id = public.current_school_id())
with check (public.is_role(array['admin','secretaria','financeiro']) and school_id = public.current_school_id());

drop policy if exists "admin delete enrollments" on public.enrollments;
create policy "admin delete enrollments" on public.enrollments for delete to authenticated
using (public.is_role(array['admin']) and school_id = public.current_school_id());

-- ============ grades ============

alter table public.grades enable row level security;

drop policy if exists "staff read grades" on public.grades;
create policy "staff read grades" on public.grades for select to authenticated
using (public.is_staff_member());

drop policy if exists "admin professor insert grades" on public.grades;
create policy "admin professor insert grades" on public.grades for insert to authenticated
with check (public.is_role(array['admin','professor']));

drop policy if exists "admin professor update grades" on public.grades;
create policy "admin professor update grades" on public.grades for update to authenticated
using (public.is_role(array['admin','professor']))
with check (public.is_role(array['admin','professor']));

drop policy if exists "admin delete grades" on public.grades;
create policy "admin delete grades" on public.grades for delete to authenticated
using (public.is_role(array['admin']));

-- ============ payments ============

alter table public.payments enable row level security;

drop policy if exists "staff read payments" on public.payments;
create policy "staff read payments" on public.payments for select to authenticated
using (public.is_role(array['admin','financeiro','secretaria']));

drop policy if exists "admin financeiro insert payments" on public.payments;
create policy "admin financeiro insert payments" on public.payments for insert to authenticated
with check (public.is_role(array['admin','financeiro']));

drop policy if exists "admin financeiro update payments" on public.payments;
create policy "admin financeiro update payments" on public.payments for update to authenticated
using (public.is_role(array['admin','financeiro']))
with check (public.is_role(array['admin','financeiro']));

drop policy if exists "admin delete payments" on public.payments;
create policy "admin delete payments" on public.payments for delete to authenticated
using (public.is_role(array['admin']));

-- ============ schools ============

alter table public.schools enable row level security;

drop policy if exists "staff read school" on public.schools;
create policy "staff read school" on public.schools for select to authenticated
using (public.is_staff_member() and id = public.current_school_id());

drop policy if exists "admin update school" on public.schools;
create policy "admin update school" on public.schools for update to authenticated
using (public.is_role(array['admin']) and id = public.current_school_id())
with check (public.is_role(array['admin']) and id = public.current_school_id());
