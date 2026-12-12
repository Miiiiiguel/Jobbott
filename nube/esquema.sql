-- Jobbott en la nube: empresas, usuarios con rol, historial de cambios (ops), fotos del estado y archivos.
-- Todo vive en el esquema "jobbott", que no se publica en la API: la app solo entra por las funciones jb_* de abajo.

create schema if not exists jobbott;

create table if not exists jobbott.empresas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(nombre) between 2 and 80),
  clave text not null unique check (clave ~ '^[a-z0-9][a-z0-9-]{1,18}[a-z0-9]$'),
  head bigint not null default 0,
  creada timestamptz not null default now()
);

create table if not exists jobbott.miembros (
  empresa_id uuid not null references jobbott.empresas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  usuario text not null check (usuario ~ '^[a-z0-9][a-z0-9._-]{0,30}$'),
  nombre text not null check (length(nombre) between 1 and 80),
  rol text not null check (rol in ('gerente', 'jefe', 'operario', 'ventas', 'admin')),
  emp text,
  activo boolean not null default true,
  creado timestamptz not null default now(),
  primary key (empresa_id, user_id),
  unique (empresa_id, usuario)
);
create index if not exists miembros_user on jobbott.miembros(user_id);

create table if not exists jobbott.ops (
  empresa_id uuid not null references jobbott.empresas(id) on delete cascade,
  n bigint not null,
  op jsonb not null,
  autor uuid,
  creado timestamptz not null default now(),
  primary key (empresa_id, n)
);

create table if not exists jobbott.fotos (
  empresa_id uuid not null references jobbott.empresas(id) on delete cascade,
  n bigint not null,
  datos text not null,
  z boolean not null default false,
  tam integer not null default 0,
  diaria boolean not null default false,
  autor uuid,
  creado timestamptz not null default now(),
  primary key (empresa_id, n)
);

-- códigos de activación para crear una empresa (solo se guarda su huella sha256)
create table if not exists jobbott.codigos (
  hash text primary key,
  nota text,
  usado timestamptz,
  empresa_id uuid references jobbott.empresas(id) on delete set null
);

alter table jobbott.empresas enable row level security;
alter table jobbott.miembros enable row level security;
alter table jobbott.ops enable row level security;
alter table jobbott.fotos enable row level security;
alter table jobbott.codigos enable row level security;

revoke all on all tables in schema jobbott from anon, authenticated;
revoke all on schema jobbott from anon;
grant usage on schema jobbott to authenticated;

-- rol de quien llama en una empresa (null si no es miembro activo)
create or replace function jobbott.rol(e uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.rol from jobbott.miembros m where m.empresa_id = e and m.user_id = (select auth.uid()) and m.activo;
$$;

-- versión segura para rutas de archivos: el primer tramo debe ser un uuid
create or replace function jobbott.rol_txt(t text) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if t is null or t !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return null; end if;
  return jobbott.rol(t::uuid);
end $$;

revoke all on function jobbott.rol(uuid) from public, anon;
revoke all on function jobbott.rol_txt(text) from public, anon;
grant execute on function jobbott.rol(uuid) to authenticated;
grant execute on function jobbott.rol_txt(text) to authenticated;

-- solo los miembros ven el historial (lo usa el aviso en vivo)
drop policy if exists "miembros leen ops" on jobbott.ops;
create policy "miembros leen ops" on jobbott.ops for select to authenticated using ((select jobbott.rol(empresa_id)) is not null);
grant select on jobbott.ops to authenticated;

-- qué puede hacer cada rol: acciones (c[].f) y partes de los datos que puede editar a mano (p[].k)
create or replace function jobbott.permite(r text, op jsonb, emp text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  cmds text[]; cols text[]; x jsonb; f text;
  base_cols text[] := array['seq'];
begin
  if r = 'gerente' then return null; end if;
  if op ? 't' then return 'Solo el gerente puede hacer esto.'; end if;
  if r = 'jefe' then
    cmds := array['emit', 'planear', 'comprarFaltante', 'producirInsumo', 'reponer', 'escanear', 'ajuste', 'enviar', 'compra', 'abono', 'nomina', 'trasladoAceptar', 'trasladoDevolver'];
    cols := array['plantillas', 'lineas', 'refs', 'mp', 'servicios', 'pinsumos', 'unidades', 'presentaciones', 'locs', 'centros', 'empleados', 'terceros', 'archivos'];
  elsif r = 'operario' then
    cmds := array['emit', 'escanear', 'reponer', 'trasladoAceptar', 'trasladoDevolver'];
    cols := array[]::text[];
  elsif r = 'ventas' then
    cmds := array['emit', 'venta', 'pedidoNuevo', 'pedidoCerrar', 'abono', 'cierre', 'manual', 'traslado', 'trasladoAceptar', 'trasladoDevolver'];
    cols := array['terceros', 'archivos', 'cajas', 'movs'];
  elsif r = 'admin' then
    cmds := array['emit', 'abono', 'manual', 'traslado', 'trasladoAceptar', 'trasladoDevolver', 'cierre', 'gasto', 'nomina', 'compra', 'comprarFaltante', 'cerrarPeriodo', 'ajuste'];
    cols := array['cajas', 'bancos', 'movs', 'terceros', 'empleados', 'servicios', 'archivos'];
  else
    return 'Rol desconocido.';
  end if;
  for x in select * from jsonb_array_elements(coalesce(op->'c', '[]'::jsonb)) loop
    f := x->>'f';
    if not (f = any(cmds)) then return 'Tu rol no permite esta acción (' || coalesce(f, '?') || ').'; end if;
    if r = 'operario' and f = 'escanear' and emp is not null and coalesce(x->'a'->1->>'emp', '') <> emp then
      return 'Solo puedes escanear a tu nombre.';
    end if;
    -- transferencias: quedan a nombre de quien las envía, y solo la persona que recibe las acepta o devuelve
    if f = 'traslado' and coalesce(x->'a'->0->>'por', '~') <> coalesce(emp, '') then
      return 'La transferencia debe quedar a tu nombre: actualiza la app y vuelve a intentarlo.';
    end if;
    if f in ('trasladoAceptar', 'trasladoDevolver') then
      if coalesce(emp, '') = '' then return 'Tu cuenta no está unida a tu nombre de empleado: pídele al gerente que la una para aceptar o devolver transferencias.'; end if;
      if coalesce(x->'a'->0->>'quien', '') <> emp then return 'Solo puedes aceptar o devolver transferencias a tu nombre.'; end if;
    end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(op->'p', '[]'::jsonb)) loop
    f := x->>'k';
    if not (f = any(cols || base_cols)) then return 'Tu rol no permite cambiar ' || coalesce(f, '?') || '.'; end if;
  end loop;
  return null;
end $$;

-- mis empresas
create or replace function public.jb_yo() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('empresa', e.id, 'nombre', e.nombre, 'clave', e.clave, 'rol', m.rol, 'usuario', m.usuario, 'quien', m.nombre, 'emp', m.emp, 'head', e.head) order by e.nombre), '[]'::jsonb)
  from jobbott.miembros m join jobbott.empresas e on e.id = m.empresa_id
  where m.user_id = (select auth.uid()) and m.activo;
$$;

-- traer la foto más reciente y los cambios que vienen después
create or replace function public.jb_cargar(e uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare h bigint; fn bigint; fd text; fz boolean; ft timestamptz;
begin
  if jobbott.rol(e) is null then raise exception 'No tienes acceso a esta empresa.' using errcode = '42501'; end if;
  select head into h from jobbott.empresas where id = e;
  select f.n, f.datos, f.z, f.creado into fn, fd, fz, ft from jobbott.fotos f where f.empresa_id = e order by f.n desc limit 1;
  return jsonb_build_object(
    'head', h,
    'foto', case when fn is null then null else jsonb_build_object('n', fn, 'datos', fd, 'z', fz, 'creado', ft) end,
    'ops', coalesce((select jsonb_agg(jsonb_build_object('n', o.n, 'op', o.op, 'autor', o.autor, 'creado', o.creado) order by o.n)
      from (select * from jobbott.ops where empresa_id = e and n > coalesce(fn, 0) order by n limit 2000) o), '[]'::jsonb));
end $$;

-- cambios desde un número
create or replace function public.jb_ops(e uuid, desde bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if jobbott.rol(e) is null then raise exception 'No tienes acceso a esta empresa.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'head', (select head from jobbott.empresas where id = e),
    'ops', coalesce((select jsonb_agg(jsonb_build_object('n', o.n, 'op', o.op, 'autor', o.autor, 'creado', o.creado) order by o.n)
      from (select * from jobbott.ops where empresa_id = e and n > desde order by n limit 1000) o), '[]'::jsonb));
end $$;

-- subir cambios: solo entran si se hicieron sobre la última versión (si no, devuelve lo que falta para ponerse al día)
create or replace function public.jb_push(e uuid, base bigint, ops jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text; me text; h bigint; o jsonb; msg text; i int := 0;
begin
  select m.rol, m.emp into r, me from jobbott.miembros m where m.empresa_id = e and m.user_id = (select auth.uid()) and m.activo;
  if r is null then raise exception 'No tienes acceso a esta empresa.' using errcode = '42501'; end if;
  if jsonb_typeof(ops) <> 'array' or jsonb_array_length(ops) = 0 or jsonb_array_length(ops) > 50 then raise exception 'Lote de cambios inválido.'; end if;
  select head into h from jobbott.empresas where id = e for update;
  if (select count(*) from jobbott.fotos where empresa_id = e) = 0 then raise exception 'La empresa todavía no tiene datos iniciales.'; end if;
  if h <> base then
    return jsonb_build_object('ok', false, 'head', h,
      'ops', coalesce((select jsonb_agg(jsonb_build_object('n', x.n, 'op', x.op, 'autor', x.autor, 'creado', x.creado) order by x.n)
        from (select * from jobbott.ops where empresa_id = e and n > base order by n limit 1000) x), '[]'::jsonb));
  end if;
  for o in select * from jsonb_array_elements(ops) loop
    if jsonb_typeof(o) <> 'object' or octet_length(o::text) > 600000 then raise exception 'Cambio inválido o demasiado grande.'; end if;
    msg := jobbott.permite(r, o, me);
    if msg is not null then raise exception '%', msg using errcode = '42501'; end if;
    i := i + 1;
    insert into jobbott.ops(empresa_id, n, op, autor) values (e, h + i, o, (select auth.uid()));
  end loop;
  update jobbott.empresas set head = h + i where id = e;
  return jsonb_build_object('ok', true, 'head', h + i);
end $$;

-- guardar una foto del estado (acelera la carga); se guardan las 3 últimas y una por día durante 90 días
create or replace function public.jb_foto(e uuid, n bigint, datos text, z boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare h bigint; d boolean; ultima bigint;
begin
  -- solo el gerente: una foto reemplaza los datos de todos, así que no puede venir de un rol con menos permisos
  if jobbott.rol(e) is distinct from 'gerente' then raise exception 'Solo el gerente guarda fotos de la empresa.' using errcode = '42501'; end if;
  if octet_length(datos) > 20000000 then raise exception 'La foto es demasiado grande.'; end if;
  select head into h from jobbott.empresas where id = e;
  if n < 1 or n > h then raise exception 'Número de foto inválido.'; end if;
  select max(f.n) into ultima from jobbott.fotos f where f.empresa_id = e;
  if ultima is not null and n <= ultima then return jsonb_build_object('ok', false); end if;
  d := not exists (select 1 from jobbott.fotos f where f.empresa_id = e and f.diaria and (f.creado at time zone 'America/Bogota')::date = (now() at time zone 'America/Bogota')::date);
  insert into jobbott.fotos(empresa_id, n, datos, z, tam, diaria, autor) values (e, n, datos, z, octet_length(datos), d, (select auth.uid()))
    on conflict do nothing;
  delete from jobbott.fotos f where f.empresa_id = e and f.n <> 0 and (
    (not f.diaria and f.n < (select min(x.n) from (select g.n from jobbott.fotos g where g.empresa_id = e order by g.n desc limit 3) x))
    or (f.diaria and f.creado < now() - interval '90 days'));
  return jsonb_build_object('ok', true, 'diaria', d);
end $$;

-- datos iniciales de una empresa nueva (solo el gerente, una sola vez)
create or replace function public.jb_iniciar(e uuid, datos text, z boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if jobbott.rol(e) is distinct from 'gerente' then raise exception 'Solo el gerente prepara la empresa.' using errcode = '42501'; end if;
  perform 1 from jobbott.empresas where id = e for update;
  if exists (select 1 from jobbott.fotos where empresa_id = e) then return jsonb_build_object('ok', false); end if;
  insert into jobbott.fotos(empresa_id, n, datos, z, tam, diaria, autor) values (e, 0, datos, z, octet_length(datos), true, (select auth.uid()));
  return jsonb_build_object('ok', true);
end $$;

-- restaurar una copia: queda como un cambio más en el historial (no se borra nada)
create or replace function public.jb_restaurar(e uuid, datos text, z boolean, nota text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare h bigint;
begin
  if jobbott.rol(e) is distinct from 'gerente' then raise exception 'Solo el gerente puede restaurar una copia.' using errcode = '42501'; end if;
  select head into h from jobbott.empresas where id = e for update;
  h := h + 1;
  insert into jobbott.ops(empresa_id, n, op, autor) values (e, h, jsonb_build_object('t', 'restaurar', 'nota', left(coalesce(nota, ''), 200)), (select auth.uid()));
  insert into jobbott.fotos(empresa_id, n, datos, z, tam, diaria, autor) values (e, h, datos, z, octet_length(datos), false, (select auth.uid()));
  update jobbott.empresas set head = h where id = e;
  return jsonb_build_object('ok', true, 'head', h);
end $$;

-- copias guardadas (para restaurar)
create or replace function public.jb_copias(e uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(jobbott.rol(e), '') not in ('gerente', 'admin') then raise exception 'Las copias de seguridad las maneja el gerente o caja y contabilidad.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('n', f.n, 'creado', f.creado, 'tam', f.tam, 'diaria', f.diaria) order by f.n desc)
    from jobbott.fotos f where f.empresa_id = e), '[]'::jsonb);
end $$;

-- una copia completa (para descargarla o restaurarla)
create or replace function public.jb_copia(e uuid, n bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(jobbott.rol(e), '') not in ('gerente', 'admin') then raise exception 'Las copias de seguridad las maneja el gerente o caja y contabilidad.' using errcode = '42501'; end if;
  return (select jsonb_build_object('n', f.n, 'datos', f.datos, 'z', f.z, 'creado', f.creado) from jobbott.fotos f where f.empresa_id = e and f.n = jb_copia.n);
end $$;

-- quiénes trabajan en la empresa (nombre y rol; para saber quién hizo cada cosa)
create or replace function public.jb_miembros(e uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if jobbott.rol(e) is null then raise exception 'No tienes acceso a esta empresa.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'usuario', m.usuario, 'nombre', m.nombre, 'rol', m.rol, 'emp', m.emp, 'activo', m.activo) order by m.activo desc, m.nombre)
    from jobbott.miembros m where m.empresa_id = e), '[]'::jsonb);
end $$;

revoke all on function public.jb_yo() from public, anon;
revoke all on function public.jb_cargar(uuid) from public, anon;
revoke all on function public.jb_ops(uuid, bigint) from public, anon;
revoke all on function public.jb_push(uuid, bigint, jsonb) from public, anon;
revoke all on function public.jb_foto(uuid, bigint, text, boolean) from public, anon;
revoke all on function public.jb_iniciar(uuid, text, boolean) from public, anon;
revoke all on function public.jb_restaurar(uuid, text, boolean, text) from public, anon;
revoke all on function public.jb_copias(uuid) from public, anon;
revoke all on function public.jb_copia(uuid, bigint) from public, anon;
revoke all on function public.jb_miembros(uuid) from public, anon;
grant execute on function public.jb_yo() to authenticated;
grant execute on function public.jb_cargar(uuid) to authenticated;
grant execute on function public.jb_ops(uuid, bigint) to authenticated;
grant execute on function public.jb_push(uuid, bigint, jsonb) to authenticated;
grant execute on function public.jb_foto(uuid, bigint, text, boolean) to authenticated;
grant execute on function public.jb_iniciar(uuid, text, boolean) to authenticated;
grant execute on function public.jb_restaurar(uuid, text, boolean, text) to authenticated;
grant execute on function public.jb_copias(uuid) to authenticated;
grant execute on function public.jb_copia(uuid, bigint) to authenticated;
grant execute on function public.jb_miembros(uuid) to authenticated;
revoke all on function jobbott.permite(text, jsonb, text) from public, anon, authenticated;

-- aviso en vivo de cambios nuevos
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'jobbott' and tablename = 'ops') then
    alter publication supabase_realtime add table jobbott.ops;
  end if;
end $$;

-- archivos: carpeta privada por empresa (<empresa>/<archivo>/<nombre>)
insert into storage.buckets (id, name, public, file_size_limit)
values ('jobbott', 'jobbott', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;

drop policy if exists "jobbott leer archivos" on storage.objects;
drop policy if exists "jobbott subir archivos" on storage.objects;
drop policy if exists "jobbott borrar archivos" on storage.objects;
create policy "jobbott leer archivos" on storage.objects for select to authenticated
  using (bucket_id = 'jobbott' and (select jobbott.rol_txt((storage.foldername(name))[1])) is not null);
create policy "jobbott subir archivos" on storage.objects for insert to authenticated
  with check (bucket_id = 'jobbott' and (select jobbott.rol_txt((storage.foldername(name))[1])) in ('gerente', 'jefe', 'ventas', 'admin'));
create policy "jobbott borrar archivos" on storage.objects for delete to authenticated
  using (bucket_id = 'jobbott' and (select jobbott.rol_txt((storage.foldername(name))[1])) in ('gerente', 'admin'));

-- ---------- funciones que solo usa el servidor (función "jobbott-cuentas", con la llave secreta) ----------
create or replace function public.jb_adm_codigo(h text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from jobbott.codigos c where c.hash = h and c.usado is null);
$$;

create or replace function public.jb_adm_empresa(h text, nombre text, clave text, uid uuid, usuario text, quien text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e uuid;
begin
  perform 1 from jobbott.codigos c where c.hash = h and c.usado is null for update;
  if not found then raise exception 'El código de activación no sirve o ya se usó.'; end if;
  if exists (select 1 from jobbott.empresas x where x.clave = jb_adm_empresa.clave) then raise exception 'Ese código de empresa ya existe. Escoge otro.'; end if;
  insert into jobbott.empresas(nombre, clave) values (jb_adm_empresa.nombre, jb_adm_empresa.clave) returning id into e;
  insert into jobbott.miembros(empresa_id, user_id, usuario, nombre, rol) values (e, uid, jb_adm_empresa.usuario, quien, 'gerente');
  update jobbott.codigos set usado = now(), empresa_id = e where hash = h;
  return e;
end $$;

create or replace function public.jb_adm_clave_libre(clave text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from jobbott.empresas x where x.clave = jb_adm_clave_libre.clave);
$$;

create or replace function public.jb_adm_info(e uuid, caller uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('clave', x.clave, 'rol', (select m.rol from jobbott.miembros m where m.empresa_id = e and m.user_id = caller and m.activo))
  from jobbott.empresas x where x.id = e;
$$;

create or replace function public.jb_adm_miembro(e uuid, uid uuid, usuario text, nombre text, rol text, emp text) returns void
language sql security definer set search_path = '' as $$
  insert into jobbott.miembros(empresa_id, user_id, usuario, nombre, rol, emp) values (e, uid, usuario, nombre, rol, nullif(emp, ''));
$$;

create or replace function public.jb_adm_es_de(e uuid, uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from jobbott.miembros m where m.empresa_id = e and m.user_id = uid);
$$;

create or replace function public.jb_adm_editar(e uuid, uid uuid, cambios jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m jobbott.miembros; quedan int;
begin
  select * into m from jobbott.miembros x where x.empresa_id = e and x.user_id = uid for update;
  if not found then raise exception 'Esa persona no es de esta empresa.'; end if;
  if m.rol = 'gerente' and ((cambios ? 'rol' and cambios->>'rol' <> 'gerente') or (cambios ? 'activo' and not (cambios->>'activo')::boolean)) then
    select count(*) into quedan from jobbott.miembros x where x.empresa_id = e and x.rol = 'gerente' and x.activo and x.user_id <> uid;
    if quedan = 0 then raise exception 'La empresa necesita al menos un gerente activo.'; end if;
  end if;
  update jobbott.miembros x set
    rol = coalesce(cambios->>'rol', x.rol),
    nombre = coalesce(nullif(trim(cambios->>'nombre'), ''), x.nombre),
    emp = case when cambios ? 'emp' then nullif(cambios->>'emp', '') else x.emp end,
    activo = coalesce((cambios->>'activo')::boolean, x.activo)
  where x.empresa_id = e and x.user_id = uid;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.jb_adm_codigo(text) from public, anon, authenticated;
revoke all on function public.jb_adm_empresa(text, text, text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.jb_adm_clave_libre(text) from public, anon, authenticated;
revoke all on function public.jb_adm_info(uuid, uuid) from public, anon, authenticated;
revoke all on function public.jb_adm_miembro(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.jb_adm_es_de(uuid, uuid) from public, anon, authenticated;
revoke all on function public.jb_adm_editar(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.jb_adm_codigo(text) to service_role;
grant execute on function public.jb_adm_empresa(text, text, text, uuid, text, text) to service_role;
grant execute on function public.jb_adm_clave_libre(text) to service_role;
grant execute on function public.jb_adm_info(uuid, uuid) to service_role;
grant execute on function public.jb_adm_miembro(uuid, uuid, text, text, text, text) to service_role;
grant execute on function public.jb_adm_es_de(uuid, uuid) to service_role;
grant execute on function public.jb_adm_editar(uuid, uuid, jsonb) to service_role;
