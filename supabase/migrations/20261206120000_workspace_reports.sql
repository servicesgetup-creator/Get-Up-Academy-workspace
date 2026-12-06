-- Workspace summary reports: saved report snapshots built from one or more mission workbooks.
create table public.workspace_reports (
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(trim(title)) > 0),
 description text,
 scope_type text not null default 'manual' check (scope_type in ('manual','work_item','work_items','workbook')),
 report_kind text not null default 'manual' check (report_kind in ('manual','automatic')),
 summary text,
 report_data jsonb not null default '{}'::jsonb,
 status text not null default 'current' check (status in ('current','stale')),
 is_auto_refresh boolean not null default true,
 generated_at timestamptz,
 created_by uuid not null default auth.uid() references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.workspace_report_sources (
 id uuid primary key default gen_random_uuid(),
 report_id uuid not null references public.workspace_reports(id) on delete cascade,
 work_item_id uuid references public.work_items(id) on delete set null,
 workbook_id uuid references public.workbooks(id) on delete set null,
 created_at timestamptz not null default now(),
 check (work_item_id is not null or workbook_id is not null),
 unique(report_id,work_item_id,workbook_id)
);
create index workspace_reports_updated_idx on public.workspace_reports(updated_at desc);
create index workspace_report_sources_report_idx on public.workspace_report_sources(report_id);
create index workspace_report_sources_workbook_idx on public.workspace_report_sources(workbook_id);
create index workspace_report_sources_item_idx on public.workspace_report_sources(work_item_id);
create or replace function private.touch_workspace_report_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at=now(); return new; end; $$;
revoke all on function private.touch_workspace_report_updated_at() from public;
create trigger workspace_reports_touch before update on public.workspace_reports
for each row execute function private.touch_workspace_report_updated_at();

alter table public.workspace_reports enable row level security;
alter table public.workspace_report_sources enable row level security;
grant select,insert,update,delete on public.workspace_reports to authenticated;
grant select,insert,update,delete on public.workspace_report_sources to authenticated;
create policy workspace_reports_member_select on public.workspace_reports
 for select to authenticated using (private.is_workspace_member());
create policy workspace_reports_member_insert on public.workspace_reports
 for insert to authenticated with check (private.is_workspace_member() and created_by=(select auth.uid()));
create policy workspace_reports_member_update on public.workspace_reports
 for update to authenticated using (private.is_workspace_member()) with check (private.is_workspace_member());
create policy workspace_reports_member_delete on public.workspace_reports
 for delete to authenticated using (private.is_workspace_member());
create policy workspace_report_sources_member_select on public.workspace_report_sources
 for select to authenticated using (private.is_workspace_member());
create policy workspace_report_sources_member_insert on public.workspace_report_sources
 for insert to authenticated with check (private.is_workspace_member());
create policy workspace_report_sources_member_update on public.workspace_report_sources
 for update to authenticated using (private.is_workspace_member()) with check (private.is_workspace_member());
create policy workspace_report_sources_member_delete on public.workspace_report_sources
 for delete to authenticated using (private.is_workspace_member());

-- Any source workbook edit marks linked report snapshots stale; reports remain readable until refreshed.
create or replace function private.mark_workspace_reports_stale()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
 target_workbook uuid;
 target_row uuid;
begin
 if tg_table_name='workbooks' then
   target_workbook := coalesce((to_jsonb(new)->>'id')::uuid,(to_jsonb(old)->>'id')::uuid);
 elsif tg_table_name='workbook_rows' then
   target_row := coalesce((to_jsonb(new)->>'id')::uuid,(to_jsonb(old)->>'id')::uuid);
   select workbook_id into target_workbook from public.workbook_rows where id=target_row;
   if target_workbook is null then target_workbook := coalesce((to_jsonb(old)->>'workbook_id')::uuid,(to_jsonb(new)->>'workbook_id')::uuid); end if;
 elsif tg_table_name='workbook_cells' then
   target_row := coalesce((to_jsonb(new)->>'row_id')::uuid,(to_jsonb(old)->>'row_id')::uuid);
   select workbook_id into target_workbook from public.workbook_rows where id=target_row;
 elsif tg_table_name='workbook_columns' then
   target_workbook := coalesce((to_jsonb(new)->>'workbook_id')::uuid,(to_jsonb(old)->>'workbook_id')::uuid);
 else return null;
 end if;
 if target_workbook is not null then
   update public.workspace_reports r set status='stale'
   where r.is_auto_refresh=true and r.status<>'stale'
   and exists(select 1 from public.workspace_report_sources s where s.report_id=r.id and s.workbook_id=target_workbook);
 end if;
 if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function private.mark_workspace_reports_stale() from public,anon,authenticated;
create trigger workbooks_mark_reports_stale after update or delete on public.workbooks
for each row execute function private.mark_workspace_reports_stale();
create trigger workbook_rows_mark_reports_stale after insert or update or delete on public.workbook_rows
for each row execute function private.mark_workspace_reports_stale();
create trigger workbook_cells_mark_reports_stale after insert or update or delete on public.workbook_cells
for each row execute function private.mark_workspace_reports_stale();
create trigger workbook_columns_mark_reports_stale after insert or update or delete on public.workbook_columns
for each row execute function private.mark_workspace_reports_stale();
