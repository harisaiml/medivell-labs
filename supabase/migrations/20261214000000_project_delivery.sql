create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null,
  name text not null check (length(btrim(name)) between 2 and 160),
  description text,
  status text not null default 'planning'
    check (status in ('planning', 'active', 'on_hold', 'completed', 'cancelled')),
  starts_on date,
  due_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_client_owner_fk foreign key (client_id, owner_id)
    references public.clients (id, owner_id) on delete restrict,
  constraint projects_id_owner_id_key unique (id, owner_id)
);

create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null,
  title text not null check (length(btrim(title)) between 2 and 160),
  description text,
  due_on date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_milestones_project_owner_fk foreign key (project_id, owner_id)
    references public.projects (id, owner_id) on delete cascade,
  constraint project_milestones_id_project_owner_key unique (id, project_id, owner_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null,
  milestone_id uuid,
  title text not null check (length(btrim(title)) between 2 and 160),
  description text,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'blocked', 'done')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  due_on date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_project_owner_fk foreign key (project_id, owner_id)
    references public.projects (id, owner_id) on delete cascade,
  constraint tasks_milestone_project_owner_fk foreign key (milestone_id, project_id, owner_id)
    references public.project_milestones (id, project_id, owner_id) on delete restrict
);

create index projects_owner_status_created_idx on public.projects (owner_id, status, created_at desc);
create index projects_owner_client_idx on public.projects (owner_id, client_id, created_at desc);
create index project_milestones_owner_project_due_idx on public.project_milestones (owner_id, project_id, due_on);
create index tasks_owner_project_status_due_idx on public.tasks (owner_id, project_id, status, due_on);
create index tasks_owner_milestone_idx on public.tasks (owner_id, milestone_id) where milestone_id is not null;

create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create trigger project_milestones_updated_at before update on public.project_milestones
  for each row execute function public.set_updated_at();
create trigger tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

alter table public.projects enable row level security;
alter table public.project_milestones enable row level security;
alter table public.tasks enable row level security;

create policy "Owner reads own projects" on public.projects for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own projects" on public.projects for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own projects" on public.projects for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Owner reads own project milestones" on public.project_milestones for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own project milestones" on public.project_milestones for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own project milestones" on public.project_milestones for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create policy "Owner reads own tasks" on public.tasks for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "Owner creates own tasks" on public.tasks for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "Owner updates own tasks" on public.tasks for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

revoke all on public.projects, public.project_milestones, public.tasks from anon, authenticated;
grant select, insert, update on public.projects, public.project_milestones, public.tasks to authenticated;
