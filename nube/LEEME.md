# Jobbott en la nube

Jobbott guarda los datos de cada empresa en Supabase (base de datos Postgres, cuentas y archivos).

## Qué hay aquí

- `esquema.sql`: tablas, permisos por rol, funciones y la carpeta privada de archivos. Se puede aplicar varias veces sin dañar nada.
- `funciones/jobbott-cuentas/index.ts`: función del servidor que crea empresas (con código de activación) y cuentas de personas. Usa la llave secreta del proyecto, que nunca va en la página.

## Cómo funciona

- Cada empresa tiene un historial de cambios numerado (`jobbott.ops`). Un cambio solo entra si se hizo sobre la última versión. Si no, la nube devuelve lo que falta y el equipo lo junta y vuelve a intentar.
- La nube revisa cada cambio según el rol de quien lo sube (`jobbott.permite`). Las mismas reglas están en `js/nube.js` para avisar antes.
- El gerente guarda "fotos" del estado completo. Sirven para cargar rápido y como copia diaria (se guardan 90 días).
- Cada equipo guarda una copia local (IndexedDB). Así se puede abrir y trabajar sin internet, y lo hecho se sube al volver.
- Los archivos van en el bucket privado `jobbott`, en `<empresa>/<archivo>/<nombre>`, con un máximo de 25 MB.
- Las personas entran con `usuario@empresa`. Por dentro, eso se vuelve un correo que no existe: `usuario.empresa@cuentas.jobbott.invalid`.
- Contraseñas: 12 o más caracteres, con mayúscula, minúscula y número. Es la regla de Auth del proyecto actual. Si se cambia en Auth, hay que cambiar también `claveMala` en `js/nube.js` y `okContrasena` en la función.
- Todas las cuentas de Jobbott llevan `app_metadata.app = 'jobbott'`. Si el proyecto de Supabase lo usa también otra app, sus disparadores sobre `auth.users` y `auth.sessions` deben ignorar estas cuentas, y sus tablas no deben dejarlas entrar.

## Poner en marcha un proyecto nuevo

1. Aplicar `esquema.sql` en el proyecto.
2. Publicar la función `jobbott-cuentas` con verificación de JWT apagada, porque la función revisa la sesión por su cuenta.
3. Crear un código de activación. Se guarda solo su huella sha256, calculada en mayúsculas y sin guiones ni espacios:
   `insert into jobbott.codigos(hash, nota) values (encode(sha256('JBXXXX0001'::bytea), 'hex'), 'para quién');`
4. En `index.html`, llenar `window.JB_NUBE = { url: 'https://<proyecto>.supabase.co', key: '<llave publicable>' }`.

## Empresa nueva

Al crear la empresa, el gerente escoge cómo empezar:

- **Con la estructura de una fábrica de calzado**: áreas, líneas, referencias, insumos y proveedores de ejemplo, sin movimientos ni dinero.
- **Vacía**: solo unidades, presentaciones, una sede, la caja general y el cliente de mostrador.

En el Inicio, el gerente ve la tarjeta "Configura tu empresa" con 9 pasos en orden. Cada paso se marca solo cuando ya hay datos, y la tarjeta se va cuando todo está listo. Si alguien abre un formulario que necesita algo que aún no existe (por ejemplo, planear sin plantillas), Jobbott le dice qué crear primero y le da el botón para hacerlo.

La pantalla de entrada tiene el botón "Ver la demostración": abre la demo con datos de ejemplo, guardados solo en el navegador. Si `JB_NUBE` es `null`, la página abre directo en la demostración.

## Dinero entre personas

- **Transferir a la caja de otra persona**: el dinero sale de una vez de la caja de origen y queda "en camino". Entra a la caja de destino cuando la persona a cargo de esa caja la acepta desde su propia cuenta (en su celular o computador). Si la rechaza, o quien la envió la anula, el dinero vuelve a la caja de origen. Sirve también cuando el efectivo se entrega en la mano.
- A un banco o entre tus propias cajas, la transferencia entra de una vez.
- Para aceptar, la cuenta debe estar unida a su nombre de empleado (Cuentas → Editar → Empleado de la fábrica). El gerente puede aceptar o anular cualquiera, por si la persona no tiene cuenta.
- La nube revisa cada paso: una transferencia siempre queda a nombre de quien la envía, y solo la persona que recibe puede aceptarla o rechazarla.
- **Gastos y salidas de dinero**: el formulario muestra lo disponible en la caja o banco elegido. Si el valor es mayor, no deja guardar (o se registra a crédito).
