// Jobbott · cuentas: crea la empresa (con código de activación) y las cuentas de su gente.
// Las cuentas no usan correo real: el usuario entra con "usuario@empresa" y su contraseña.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const llaves = (() => { try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); } catch { return {}; } })();
const SECRETA = llaves.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const DOMINIO = 'cuentas.jobbott.invalid';
const ROLES = ['gerente', 'jefe', 'operario', 'ventas', 'admin'];

const adm = createClient(URL_SB, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resp = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const falla = (msg: string, status = 400) => resp({ error: msg }, status);

const correo = (usuario: string, clave: string) => `${usuario}.${clave}@${DOMINIO}`;
const limpiarUsuario = (u: unknown) => String(u || '').trim().toLowerCase();
const okUsuario = (u: string) => /^[a-z0-9][a-z0-9._-]{0,30}$/.test(u) && !u.includes('..');
const okClave = (c: string) => /^[a-z0-9][a-z0-9-]{1,18}[a-z0-9]$/.test(c);
// la misma regla que exige Auth en este proyecto: 12 o más, con mayúscula, minúscula y número
const okContrasena = (p: unknown) => typeof p === 'string' && p.length >= 12 && p.length <= 72 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p);
const MALA_CLAVE = 'La contraseña debe tener al menos 12 caracteres, con una mayúscula, una minúscula y un número.';
// mensajes de Auth en español
const enEspanol = (m = '') =>
  /Password should contain|weak_password|weak password/i.test(m) ? MALA_CLAVE
  : /Password should be at least/i.test(m) ? MALA_CLAVE
  : /already|registered|exists/i.test(m) ? 'Ese usuario ya existe.'
  : /same.*password|different from the old/i.test(m) ? 'La contraseña nueva debe ser distinta de la anterior.'
  : m || 'error';
const huella = async (t: string) => {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
};

// quién llama (solo para acciones del gerente)
const quien = async (req: Request) => {
  const t = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!t) return null;
  const { data, error } = await adm.auth.getUser(t);
  return error || !data.user ? null : data.user;
};
const rpc = async (fn: string, args: Record<string, unknown>) => {
  const { data, error } = await adm.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
};

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return falla('Método no permitido', 405);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return falla('Datos inválidos'); }
  const accion = String(b.accion || '');
  try {
    if (accion === 'empresa') {
      const nombre = String(b.nombre || '').trim(), clave = String(b.clave || '').trim().toLowerCase();
      const usuario = limpiarUsuario(b.usuario), quienEs = String(b.quien || '').trim();
      if (nombre.length < 2 || nombre.length > 80) return falla('Escribe el nombre de la empresa.');
      if (!okClave(clave)) return falla('El código de la empresa va en minúsculas, sin espacios: de 3 a 20 letras, números o guiones.');
      if (!okUsuario(usuario)) return falla('Tu usuario va en minúsculas, sin espacios (puede llevar punto o guion).');
      if (!quienEs) return falla('Escribe tu nombre.');
      if (!okContrasena(b.contrasena)) return falla(MALA_CLAVE);
      const h = await huella(String(b.codigo || ''));
      if (!(await rpc('jb_adm_codigo', { h }))) return falla('El código de activación no sirve o ya se usó.', 403);
      if (!(await rpc('jb_adm_clave_libre', { clave }))) return falla('Ese código de empresa ya existe. Escoge otro.');
      const { data, error } = await adm.auth.admin.createUser({ email: correo(usuario, clave), password: String(b.contrasena), email_confirm: true, user_metadata: { nombre: quienEs }, app_metadata: { app: 'jobbott' } });
      if (error || !data.user) return falla('No se pudo crear la cuenta: ' + enEspanol(error?.message));
      try {
        const e = await rpc('jb_adm_empresa', { h, nombre, clave, uid: data.user.id, usuario, quien: quienEs });
        return resp({ ok: true, empresa: e, entrar: `${usuario}@${clave}` });
      } catch (err) {
        await adm.auth.admin.deleteUser(data.user.id);
        throw err;
      }
    }

    // de aquí en adelante, solo el gerente de la empresa
    const yo = await quien(req);
    if (!yo) return falla('Tu sesión venció. Vuelve a entrar.', 401);
    const e = String(b.empresa || '');
    const info = await rpc('jb_adm_info', { e, caller: yo.id }) as { clave: string; rol: string | null } | null;
    if (!info || info.rol !== 'gerente') return falla('Solo el gerente puede manejar las cuentas.', 403);

    if (accion === 'usuario') {
      const usuario = limpiarUsuario(b.usuario), nombre = String(b.nombre || '').trim(), rol = String(b.rol || '');
      if (!okUsuario(usuario)) return falla('El usuario va en minúsculas, sin espacios (puede llevar punto o guion).');
      if (!nombre) return falla('Escribe el nombre de la persona.');
      if (!ROLES.includes(rol)) return falla('Escoge el rol.');
      if (!okContrasena(b.contrasena)) return falla(MALA_CLAVE);
      const { data, error } = await adm.auth.admin.createUser({ email: correo(usuario, info.clave), password: String(b.contrasena), email_confirm: true, user_metadata: { nombre }, app_metadata: { app: 'jobbott' } });
      if (error || !data.user) return falla(/already|registered|exists/i.test(error?.message || '') ? 'Ese usuario ya existe en la empresa.' : 'No se pudo crear la cuenta: ' + enEspanol(error?.message));
      try {
        await rpc('jb_adm_miembro', { e, uid: data.user.id, usuario, nombre, rol, emp: String(b.emp || '') });
      } catch (err) {
        await adm.auth.admin.deleteUser(data.user.id);
        throw err;
      }
      return resp({ ok: true, entrar: `${usuario}@${info.clave}` });
    }

    const uid = String(b.id || '');
    if (!(await rpc('jb_adm_es_de', { e, uid }))) return falla('Esa persona no es de esta empresa.', 404);

    if (accion === 'clave') {
      if (!okContrasena(b.contrasena)) return falla(MALA_CLAVE);
      const { error } = await adm.auth.admin.updateUserById(uid, { password: String(b.contrasena) });
      if (error) return falla('No se pudo cambiar la contraseña: ' + enEspanol(error.message));
      return resp({ ok: true });
    }

    if (accion === 'editar') {
      const cambios: Record<string, unknown> = {};
      if (b.rol !== undefined) { if (!ROLES.includes(String(b.rol))) return falla('Rol inválido.'); cambios.rol = String(b.rol); }
      if (b.nombre !== undefined) cambios.nombre = String(b.nombre);
      if (b.emp !== undefined) cambios.emp = String(b.emp || '');
      if (b.activo !== undefined) cambios.activo = !!b.activo;
      if (uid === yo.id && cambios.activo === false) return falla('No puedes desactivar tu propia cuenta.');
      await rpc('jb_adm_editar', { e, uid, cambios });
      if (cambios.activo !== undefined) {
        const { error } = await adm.auth.admin.updateUserById(uid, { ban_duration: cambios.activo ? 'none' : '876000h' });
        if (error) return falla('Se guardó, pero no se pudo bloquear la entrada: ' + error.message);
      }
      return resp({ ok: true });
    }

    return falla('Acción desconocida.');
  } catch (err) {
    return falla(err instanceof Error ? err.message : 'Error inesperado', 400);
  }
});
