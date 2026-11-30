-- =========================================================
-- THẺ XINH – dán toàn bộ file này vào Supabase > SQL Editor > Run
-- Chạy lại nhiều lần cũng không sao (an toàn).
-- =========================================================

-- 1) NHÓM (mỗi ví là 1 nhóm; mặc định chỉ mình chủ ví xem được)
create table if not exists public.thexinh_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Ví thẻ của tôi',
  invite_code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10)),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 2) THÀNH VIÊN NHÓM
create table if not exists public.thexinh_members (
  group_id uuid not null references public.thexinh_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- 3) LỜI MỜI BẰNG EMAIL (người được mời đăng nhập là tự vào nhóm)
create table if not exists public.thexinh_invites (
  group_id uuid not null references public.thexinh_groups(id) on delete cascade,
  email text not null,
  invited_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (group_id, email)
);

-- 4) DỮ LIỆU APP: thẻ, giao dịch, cài đặt
--    kind = 'card' | 'tx' | 'setting'
create table if not exists public.thexinh_docs (
  group_id uuid not null references public.thexinh_groups(id) on delete cascade,
  id text not null,
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (group_id, id)
);
create index if not exists thexinh_docs_updated_idx on public.thexinh_docs (group_id, updated_at);

-- Giờ cập nhật luôn lấy theo đồng hồ máy chủ (tránh lệch giờ giữa các điện thoại)
create or replace function public.thexinh_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists thexinh_docs_touch on public.thexinh_docs;
create trigger thexinh_docs_touch before insert or update on public.thexinh_docs
  for each row execute function public.thexinh_touch();

-- ---------- Hàm kiểm tra "tôi có thuộc nhóm này không" ----------
create or replace function public.thexinh_is_member(g uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.thexinh_members m where m.group_id = g and m.user_id = auth.uid());
$$;

-- ---------- BẬT ROW LEVEL SECURITY CHO MỌI BẢNG ----------
alter table public.thexinh_groups  enable row level security;
alter table public.thexinh_members enable row level security;
alter table public.thexinh_invites enable row level security;
alter table public.thexinh_docs    enable row level security;

-- Nhóm: chỉ thành viên xem/sửa tên; chỉ người tạo xoá
drop policy if exists thexinh_groups_select on public.thexinh_groups;
create policy thexinh_groups_select on public.thexinh_groups for select to authenticated
  using (public.thexinh_is_member(id));
drop policy if exists thexinh_groups_update on public.thexinh_groups;
create policy thexinh_groups_update on public.thexinh_groups for update to authenticated
  using (public.thexinh_is_member(id)) with check (public.thexinh_is_member(id));
drop policy if exists thexinh_groups_delete on public.thexinh_groups;
create policy thexinh_groups_delete on public.thexinh_groups for delete to authenticated
  using (created_by = auth.uid());
-- (tạo nhóm đi qua hàm thexinh_create_group bên dưới)

-- Thành viên: xem danh sách nhóm mình; tự rời nhóm
drop policy if exists thexinh_members_select on public.thexinh_members;
create policy thexinh_members_select on public.thexinh_members for select to authenticated
  using (public.thexinh_is_member(group_id));
drop policy if exists thexinh_members_delete on public.thexinh_members;
create policy thexinh_members_delete on public.thexinh_members for delete to authenticated
  using (user_id = auth.uid());

-- Lời mời: thành viên nhóm xem/tạo/xoá lời mời của nhóm
drop policy if exists thexinh_invites_all on public.thexinh_invites;
create policy thexinh_invites_all on public.thexinh_invites for all to authenticated
  using (public.thexinh_is_member(group_id)) with check (public.thexinh_is_member(group_id));

-- Dữ liệu: chỉ thành viên nhóm đọc/ghi
drop policy if exists thexinh_docs_all on public.thexinh_docs;
create policy thexinh_docs_all on public.thexinh_docs for all to authenticated
  using (public.thexinh_is_member(group_id)) with check (public.thexinh_is_member(group_id));

-- ---------- HÀM: tạo nhóm mới (người tạo tự thành chủ nhóm) ----------
create or replace function public.thexinh_create_group(p_name text)
returns public.thexinh_groups language plpgsql security definer set search_path = public as $$
declare g public.thexinh_groups;
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  insert into public.thexinh_groups(name, created_by) values (coalesce(nullif(trim(p_name),''),'Ví thẻ của tôi'), auth.uid()) returning * into g;
  insert into public.thexinh_members(group_id, user_id, email, role) values (g.id, auth.uid(), auth.jwt()->>'email', 'owner');
  return g;
end $$;

-- ---------- HÀM: vào nhóm bằng mã mời ----------
create or replace function public.thexinh_join_group(p_code text)
returns public.thexinh_groups language plpgsql security definer set search_path = public as $$
declare g public.thexinh_groups;
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  select * into g from public.thexinh_groups where invite_code = upper(trim(p_code));
  if g.id is null then raise exception 'Mã mời không đúng'; end if;
  insert into public.thexinh_members(group_id, user_id, email) values (g.id, auth.uid(), auth.jwt()->>'email')
  on conflict do nothing;
  return g;
end $$;

-- ---------- HÀM: nhận các lời mời gửi tới email của mình ----------
create or replace function public.thexinh_accept_invites()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then return 0; end if;
  insert into public.thexinh_members(group_id, user_id, email)
    select i.group_id, auth.uid(), i.email from public.thexinh_invites i
    where lower(i.email) = lower(auth.jwt()->>'email')
  on conflict do nothing;
  get diagnostics n = row_count;
  delete from public.thexinh_invites where lower(email) = lower(auth.jwt()->>'email');
  return n;
end $$;

revoke all on function public.thexinh_create_group(text) from anon;
revoke all on function public.thexinh_join_group(text) from anon;
revoke all on function public.thexinh_accept_invites() from anon;
grant execute on function public.thexinh_create_group(text) to authenticated;
grant execute on function public.thexinh_join_group(text) to authenticated;
grant execute on function public.thexinh_accept_invites() to authenticated;
grant execute on function public.thexinh_is_member(uuid) to authenticated;

grant select, update, delete on public.thexinh_groups to authenticated;
grant select, delete on public.thexinh_members to authenticated;
grant select, insert, update, delete on public.thexinh_invites to authenticated;
grant select, insert, update, delete on public.thexinh_docs to authenticated;
