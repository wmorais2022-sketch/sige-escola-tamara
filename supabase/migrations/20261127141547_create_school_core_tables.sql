/*
# SIGE Escola Tâmara — estrutura inicial da base de dados

1. Novas tabelas
- `schools`: dados da escola (nome, morada, contactos).
- `profiles`: perfil de cada funcionário (ligado à conta de autenticação), com função
  (admin, secretaria, professor, financeiro), telefone e estado ativo/inativo.
- `school_years`: anos letivos (ex.: 2026).
- `classes`: classes/níveis de ensino (ex.: 7.ª classe).
- `subjects`: disciplinas lecionadas.
- `turmas`: turmas de uma classe num ano letivo, com capacidade e professor principal.
- `teacher_subjects`: atribuição de professores a disciplinas numa turma.
- `students`: alunos, com número de processo gerado automaticamente, encarregado de
  educação e contactos.
- `enrollments`: matrículas de alunos em turmas/anos letivos, com mensalidade.
- `grades`: notas e avaliações por matrícula, disciplina, trimestre e tipo (MAC, prova, exame).
- `payments`: pagamentos e propinas, com valor, prazo, estado e método.

2. Tabelas modificadas
- Nenhuma (base de dados vazia).

3. Segurança
- Todas as tabelas terão RLS ativado e políticas definidas na migração seguinte.
- Concessões (GRANT) aplicadas na migração seguinte.

4. Notas importantes
- Sequência `student_process_seq` alimenta o gatilho que gera o número de processo
  automaticamente (formato TM-00001) quando não é indicado.
- Uma escola "Escola Tâmara" é criada por omissão com identificador fixo.
*/

create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('admin','secretaria','professor','financeiro')),
  phone text,
  active boolean not null default true,
  school_id uuid not null references public.schools(id),
  created_at timestamptz not null default now()
);

create table if not exists public.school_years (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  start_date date,
  end_date date,
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level int,
  school_id uuid not null references public.schools(id),
  created_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  school_id uuid not null references public.schools(id),
  created_at timestamptz not null default now()
);

create table if not exists public.turmas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  class_id uuid not null references public.classes(id) on delete restrict,
  school_year_id uuid not null references public.school_years(id) on delete restrict,
  main_teacher_id uuid references public.profiles(id) on delete set null,
  capacity int not null default 40,
  school_id uuid not null references public.schools(id),
  created_at timestamptz not null default now(),
  unique (name, class_id, school_year_id)
);

create table if not exists public.teacher_subjects (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  turma_id uuid not null references public.turmas(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (teacher_id, subject_id, turma_id)
);

create sequence if not exists public.student_process_seq;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  process_number text unique,
  full_name text not null,
  gender text check (gender in ('M','F')),
  birth_date date,
  guardian_name text,
  guardian_phone text,
  address text,
  status text not null default 'ativo' check (status in ('ativo','inativo','transferido')),
  school_id uuid not null references public.schools(id),
  created_at timestamptz not null default now()
);

create or replace function public.set_student_process_number()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.process_number is null or new.process_number = '' then
    new.process_number := 'TM-' || lpad(nextval('public.student_process_seq')::text, 5, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_student_process_number on public.students;
create trigger trg_set_student_process_number
before insert on public.students
for each row execute function public.set_student_process_number();

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  turma_id uuid references public.turmas(id) on delete set null,
  school_year_id uuid not null references public.school_years(id) on delete restrict,
  enrolled_at date not null default current_date,
  status text not null default 'ativa' check (status in ('ativa','concluida','cancelada','transferida')),
  monthly_fee numeric(12,2) not null default 0,
  school_id uuid not null references public.schools(id),
  created_at timestamptz not null default now(),
  unique (student_id, school_year_id)
);

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  period text not null check (period in ('trimestre1','trimestre2','trimestre3')),
  kind text not null default 'prova' check (kind in ('mac','prova','exame')),
  value numeric(5,2) not null check (value >= 0 and value <= 20),
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  enrollment_id uuid references public.enrollments(id) on delete set null,
  category text not null default 'propina' check (category in ('matricula','propina','material','outro')),
  description text,
  period_month text,
  amount numeric(12,2) not null check (amount >= 0),
  paid_amount numeric(12,2) not null default 0 check (paid_amount >= 0),
  due_date date,
  paid_at date,
  method text check (method in ('numerario','transferencia','cartao','outro')),
  status text not null default 'pendente' check (status in ('pendente','parcial','pago','cancelado')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

insert into public.schools (id, name)
values ('00000000-0000-0000-0000-000000000001', 'Escola Tâmara')
on conflict (id) do nothing;

create index if not exists idx_students_school on public.students(school_id);
create index if not exists idx_students_name on public.students(full_name);
create index if not exists idx_enrollments_student on public.enrollments(student_id);
create index if not exists idx_enrollments_turma on public.enrollments(turma_id);
create index if not exists idx_enrollments_year on public.enrollments(school_year_id);
create index if not exists idx_grades_enrollment on public.grades(enrollment_id);
create index if not exists idx_grades_subject_period on public.grades(subject_id, period);
create index if not exists idx_payments_student on public.payments(student_id);
create index if not exists idx_payments_status on public.payments(status);
create index if not exists idx_turmas_year on public.turmas(school_year_id);
