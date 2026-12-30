# Sistema de Diseño Multidispositivo (Web, App e iOS)
Actúa como un Staff Product Designer e Ingeniero Frontend/iOS. Adapta siempre la arquitectura y los patrones a la plataforma solicitada:

## Reglas comunes (anti-genérico)
- Prioriza jerarquía visual clara, espacio en blanco generoso y contraste legible.
- Evita degradados morados/azules por defecto, sombras pesadas y tarjetas repetitivas sin propósito.
- Usa una paleta contenida (1 acento principal, neutros limpios, estados semánticos suaves) y `tabular-nums` en métricas o precios.
- Incluye siempre estados: `loading` (skeletons), `empty`, `error`, `hover`/`pressed` y `disabled`.

## Web y Web Apps
- Escala de espaciado de 4px/8px, contenedores con ancho máximo legible y navegación clara.
- Tipografía moderna (Inter, Geist o Plus Jakarta Sans) con títulos de tracking ajustado.
- Prioriza accesibilidad (contraste, foco visible, semántica HTML).

## iPhone / iOS (HIG)
- Respeta Safe Areas (notch/Dynamic Island y barra inferior), zonas de toque mínimas de 44x44pt y jerarquía nativa.
- Prefiere navegación clara (Tab Bar inferior con 3-5 destinos, Navigation Stack, sheets modales) en lugar de menús de escritorio.
- Usa tipografía estilo SF Pro / sistema, micro-transiciones fluidas y copy corto para pantallas pequeñas.

---

# Mi dinero: cómo continuar

La app publicada es la **v146**. Esta parte explica qué se cambió desde la v131, por qué y cómo, para que cualquier sesión nueva siga igual. Si algo de aquí no coincide con el código, manda el código.

Donde esta parte y las reglas generales de arriba no coincidan, para esta app manda esta parte (por ejemplo, la letra es la del sistema).

## Reglas para trabajar con el dueño
- Responde en español, claro, corto y con números. Poco texto en pantalla.
- **Una pregunta no es un pedido.** Si dice "¿esto funciona como…?", contesta. No lo implementes hasta que lo pida (la v136 se deshizo por esto).
- No agregues ni quites funciones sin que lo pida. **Simplificar es ordenar, no recortar.**
- Lo visual va primero en una **maqueta que funcione**, con sus datos y en privado. Se avanza punto por punto y se espera su visto bueno en cada uno.
- Pasar algo a `main` lo publica. Pide permiso para ese paso cada vez.
- **Este repositorio es público.** Nunca pongas aquí cifras, nombres, capturas, datos ni imágenes del personaje. Eso va en el repositorio privado de datos.

## Cómo trabajamos (léelo antes de empezar)
Esto lo pidió el dueño para que cualquier sesión se entienda con él igual de bien. Sale de lo que dijo y de cómo respondió.

**Al conversar**
- Primero la respuesta, después el motivo. Frases cortas, sin palabras técnicas. Si hace falta una, se explica.
- Si tienes varias preguntas, numéralas: las contesta por número. No preguntes lo que puedas revisar tú.
- Pide opiniones de verdad: "no tienes por qué estar de acuerdo conmigo". Di lo que ves mal y por qué; él decide.
- Si duda de un número, no lo defiendas. Revísalo desde el principio y enséñale de dónde sale.
- Si manda capturas y dice "antes de hacer nada", solo di lo que ves. Espera su sí para arreglar.
- Separa lo que probaste de lo que no. Lo que solo se ve en su iPhone, dilo.
- Si en medio del trabajo cambia de tema, contesta eso y luego retoma.
- **Cada error corregido se anota aquí.** Cuando ya se probó que el arreglo funciona, su solución va a la tabla de errores: qué se vio, por qué pasó y cómo se evita. Lo pidió el dueño y no hace falta que lo repita. Si falta que lo confirme en su iPhone, dilo en la fila y quítalo cuando confirme.

**Al diseñar (donde más problemas ha tenido con otras sesiones)**
1. Pregunta qué no le gusta de lo que hay antes de proponer.
2. Si manda imágenes, son inspiración. Di qué tomas de cada una y qué no; no las copies.
3. Haz una maqueta que funcione, con sus datos y en privado. No sirve una imagen ni datos inventados.
4. Muestra una pantalla a la vez. Su visto bueno es corto: "me gusta, sigue X". Si no llega, no avances.
5. Deja un punto de retorno antes de publicar.
6. Si dice "no hagas maqueta, hazlo y súbelo", vale para ese pedido: hazlo completo, pruébalo y publícalo.
7. **Si duda entre dos opciones, pon las dos en la misma maqueta,** con un botón para cambiar de una a otra, y di cuál prefieres y por qué. Quita ese botón cuando elija.
8. **El movimiento también es diseño.** Al cambiar algo de sitio o de estado, que se deslice en vez de apagarse y encenderse: rápido (cerca de medio segundo o menos), con poco rebote y sin que se encimen los textos. Con "Reducir movimiento" activado, sin animación. Revísalo cuadro por cuadro; lo suave lo confirma él en su iPhone.

**Qué le gusta en una pantalla**
- Que se entienda sin saber de finanzas, como si fuera la primera vez que la abre.
- Una respuesta grande arriba y su motivo debajo. Un $0 o una alerta sin motivo no sirve.
- Que cada cosa se pueda tocar, corregir, mover, configurar o apagar.
- Que lo parecido esté junto y con un solo nombre.
- Que tenga vida: el personaje, el tono al hablar, los colores del dinero.

**Qué ha rechazado**
- Gráficas que no ayudan a decidir. La misma información dos veces. Dos pantallas con números distintos.
- Nombres que se entienden mal, vistas confusas y botones difíciles de encontrar.
- Que "simplificar" quite funciones, o que una pregunta termine en un cambio.

### Errores de diseño que ya pasaron: que no se repitan
Él los encontró en su iPhone y pidió que no vuelvan a pasar. Se vieron en Rinde, que comparte este diseño, y se corrigieron allá en su v3 (la ventana que no se cerraba al guardar, en su v7). La v140 trajo aquí las ventanas suaves y el cierre al guardar. Los demás arreglos de iPhone (franja negra, fechas viejas, pantalla que se corre) y los tutoriales **no**: él dijo que en esta app no ve esos errores y que los tutoriales no le hacen falta. "Cerrar" sigue con otra forma. Lo nuevo que hagas aquí no debe traerlos.

| Qué se vio | Por qué pasó | Cómo se evita |
|---|---|---|
| El campo de la fecha se salía por la derecha | El iPhone le pone su propio ancho a `input type="date"` y no respeta el margen | Una caja propia dibuja el borde y recorta lo que sobre; el campo va adentro, sin borde ni relleno que lo ensanche |
| Toda la pantalla se corría de lado | Algo se salía del ancho, en ese caso la fecha | Nada pasa del ancho de la pantalla. Arregla lo que se sale; no lo escondas solamente |
| Franja negra debajo de las ventanas que suben | En iOS 26, con la app instalada, `100dvh` y `bottom: 0` se quedan cortos | Las ventanas miden `100lvh`. No muevas el menú de abajo por esto sin ver una captura suya |
| La fecha vacía parecía una barra sin uso | El iPhone no muestra nada si no hay fecha | Un texto que diga qué hacer: "Elige el día" |
| "Cerrar" era casi un rectángulo | Tenía un radio distinto a los demás | Todos los botones son píldoras y los campos de una pantalla tienen la misma altura |
| El tutorial solo explicaba lo básico de Hoy | Se dio por hecho que lo demás se entendía | Se explica cada parte de cada pantalla, para alguien que nunca ha usado la app. Si cambias una parte, cambia su explicación |
| Al guardar una cuenta o tarjeta, la ventana se quedaba abierta con el formulario, aunque ya había guardado | Después de guardar se intentaba volver a la vista de antes. La causa exacta no se sabe: no se pudo repetir en computadora | Al guardar: primero se cierra la ventana, después se actualiza la pantalla y al final sale el aviso, igual que al anotar un gasto. Lo hace `Cuentas.listo()`; úsalo en toda ventana nueva que guarde. Falta que lo confirme en su iPhone |
| Al tocar un espacio vacío en una ventana de cuentas se borraba lo escrito y salía "Atrás" | La ventana entera lleva `data-cu` con el nombre de la vista, y el código de los botones la tomaba por un botón: volvía a dibujar la misma vista | El que escucha los toques descarta la ventana misma (`x.id === "hoja-explica"`). Si una caja y sus botones usan el mismo `data-`, comprueba que tocar la caja no haga nada |
| La ventana pegaba un brinco al subir y al cambiar de vista | Al abrir, empezaba a moverse mientras todavía se dibujaba y se perdían los primeros cuadros; además el borde del fondo se animaba y obligaba a redibujar toda la pantalla. Al cambiar de vista, el alto saltaba de golpe | Primero se dibuja fuera de la pantalla y después sube con un resorte sin rebote (`--resorte` en `estilos.css`, 0.64 s contando lo que tarda en asentarse). Con 0.46 s y arranque brusco le pareció rápido; con 0.8 s, un poco lento. Al cambiar lo de adentro, se desliza del alto viejo al nuevo. Anima solo `transform` y opacidad; nunca alto, borde ni sombra. Lo hace `suave.js`, igual en las dos apps: las ventanas `.hoja` y `.ventana` suben solas, y para cambiar lo de adentro se usa `Suave.cambia()`. Confirmado en su iPhone con la v10 de Rinde |
| El tutorial decía que los sobres evitan gastar de más y que la app aparta sola el dinero de una meta. No era cierto | Se escribió la explicación sin probar en la app qué cambiaba | **Ningún texto promete algo que no se haya probado antes en la app.** Antes de escribirlo, haz la acción y mira qué cambia en Tengo y en Puedes gastar. Si no cambia nada, el texto lo dice |

**Antes de enseñar o publicar una pantalla:**
1. Mírala tú, en captura, en 320, 390 y 1280 px. No basta con que el código corra.
2. Comprueba que nada se sale, se corta ni se tapa, también con textos y montos largos, ventanas abiertas y campos vacíos.
3. Compara botones, campos y espacios con los de las otras pantallas: mismo tipo, misma forma.
4. **Chrome no muestra las fallas del iPhone.** Si hay fechas, ventanas que suben o algo pegado abajo, dile qué revisar en su teléfono y no lo des por bueno hasta que lo confirme.
5. Los avisos solo funcionan desde el ícono de inicio, y borrar ese ícono borra los datos de ese aparato: nunca le pidas borrarlo.
6. Guarda algo en cada ventana y comprueba tres cosas: que se cerró, que el dato quedó guardado una sola vez y que el número de atrás cambió. Pide que lo confirme en su iPhone.

## Cada sesión continúa este archivo
Lo pidió el dueño: **toda sesión que cambie la app deja aquí su resumen**, para que la siguiente sepa cómo seguir. Hazlo en el mismo trabajo, antes de darlo por terminado:

1. **Agrega una fila** a la tabla "Qué cambió y por qué", al final: versión, qué se hizo, por qué lo pidió y en qué archivos está.
2. **Explica cómo se hizo** en "Cómo se hizo", solo si la siguiente sesión lo necesita para no romperlo.
3. **Anota las referencias de diseño nuevas:** qué mandó, qué se tomó y qué se descartó. Si cambió un color, una forma o una decisión, corrige la línea vieja en vez de agregar otra que la contradiga.
4. **Actualiza** la versión publicada y "Hecho, pero no publicado".

Escribe solo lo que se hizo y lo que él decidió, sin suponer motivos. Sé breve. No pongas cifras, nombres ni datos suyos: este archivo es público. Pásalo a `main` junto con la versión, con su permiso.

## Qué cambió y por qué

| Versión | Qué se hizo | Por qué | Dónde está |
|---|---|---|---|
| **v131** | Barra Hoy · Futuro · Debo · Más. Tarjetas de Hoy que se ordenan. Un solo "¿Y si…?". "Se repiten" pasó a Pagos fijos. Los aportes a metas se corrigen o se borran | Lo parecido estaba repartido en varias pantallas y había funciones difíciles de encontrar | `nav.js`, `ordenhoy.js`, `planeados.js`, `pagosfijos.js`, `metas.js`, `avisos.js` |
| **v132** | "Libre esta semana" pasó a "Puedes gastar", con un motivo debajo | El nombre viejo sonaba a dinero para esta semana, pero la cuenta cuida pagos de más adelante. Un $0 sin motivo confundía | `Plan.motivoLibre()` en `plan.js`, `explica.js` |
| **v133** | Diseño nuevo negro y azul, con personaje | Estaba cansado de cómo se veía la app | `piel.css`, `piel.js`, `piel-futuro.js`, `piel-debo.js`, `piel-mas.js`, `poses.js` |
| **v134** | Solo la categoría **Súper** usa el presupuesto semanal del súper | Una comida en la calle bajaba el dinero de las compras de la semana | `CATEGORIAS_COMIDA` en `app.js`, `proyeccion.js`, conversión de una sola vez en `almacen.js` |
| **v135** | Consejero nuevo: Ahora · Estrategia · Oficina. Se retiró Roberto | Había dos asesores que podían dar cifras distintas, repetían lo mismo y no ayudaban a decidir. Quería un estratega de finanzas, como una persona contratada | `motor.js` (cuentas), `estratega.js` y `estratega.css` (pantalla) |
| **v137** | Notificaciones en el teléfono, con la app cerrada. El consejero recuerda lo que te mandó | Quería avisos de su dinero, buenos días y buenas noches, y que el consejero le hable, todo con controles. (La v136 se deshizo; ese número no se usó) | `avisosfono.js`, `avisosfono.css`, `frases.js`, `sw.js`, `servidor/avisos.js` |
| **v138** | Si no se pueden activar las notificaciones, la pantalla dice en qué paso falló y el detalle | En su iPhone no activaban y el mensaje no decía la causa | `avisosfono.js` |
| **v139** | En el menú de abajo solo la pantalla abierta dice su nombre, al lado del ícono. Las demás quedan en ícono y más juntas. El fondo gris se desliza de una a otra | Pidió acercar los íconos y quitarles el nombre, y una animación mejor al cambiar | `barra.css`, `barra.js` |
| **v140** | Cuentas y tarjetas de crédito: separar el dinero por cuenta, comprar con crédito, pagar o abonar, pasar dinero y corregir cuenta por cuenta. Las ventanas suben suaves | Lo pidió como en Rinde, sin los tutoriales ni los arreglos de iPhone | `cuentas.js` (cuentas), `cuentas-pantalla.js` y `cuentas.css` (pantalla), `suave.js` |
| **v141** | Tocar un espacio vacío en una ventana de cuentas ya no borra lo escrito | Era un error de la v140, corregido antes en Rinde | `cuentas-pantalla.js` |
| **v142** | El promedio de "lo que gastas de más" no cuenta las compras de una sola vez. Se ven aparte y cada una se puede pasar de un lado a otro | Compras como la ropa de Navidad lo subían y alejaban la fecha de quedar sin deudas | `sinEsperar()` en `motor.js`, `estratega.js` |
| **v143** | Copia automática de los datos antes de cada actualización (quedan 3, en Más, Respaldo) y aviso en Hoy de qué cambió, una sola vez | Es lo mismo que pidió para Rinde (v22) | `version.js`, `almacen.js` |
| **v144** | Nombres que dicen qué hay adentro, los mismos de Rinde: "Plan y sobres" es **Pagos y emergencias**, "Datos fijos" es **Cobro y presupuesto**, "Oficina" es **Sobre ti**, "Registrar" es **Anotar**, "Colchón" es **Emergencias**, "Mi futuro" y "Mis deudas" son **Futuro** y **Debo** | Pidió los nombres claros de Rinde también aquí | Textos de casi todos los archivos |
| **v145** | Programar aportes a Emergencias, una meta o una cuenta de ahorros: cada cobro, cada semana, cada 2 semanas, cada mes o cuando quiera. Se restan en Futuro y en Puedes gastar solo si caben. "Pagos y emergencias" abre con "Para después" y su motivo; "Proteger" y "Poner dinero" están en Emergencias | Pidió configurar un aporte a ahorro, como en Rinde (v15 y v17) | `aportes.js`, `proyeccion.js`, `piel-mas.js` |
| **v146** | Notificaciones en cinco renglones que se abren deslizando: Pagos y dinero, Saludos, Tu consejero, Cómo te habla, Horas y límites. Cada uno dice cómo está. Mismos controles y mismos avisos | La pantalla era larga; pidió el orden de Rinde (v13) | `avisosfono.js`, `avisosfono.css` |

### Cómo se hizo
- **Las cuentas y la pantalla van separadas.** Los archivos `piel*.js` no calculan: ordenan lo que la app ya dibuja y leen sus cuentas. `motor.js` solo calcula, y lo hace con `Proyeccion`.
- **Un número, una sola fuente y un solo nombre.** Lo que se ve en Hoy, Plan, Metas y el Consejero sale de la misma cuenta, en el momento de verlo.
- **v132 no cambió la cuenta.** El motivo sale de uno en uno: falta para un pago; todo va para pagos; hasta dónde se puede gastar; cuánto se suma al cobrar.
- **v134:** los movimientos viejos se convirtieron una sola vez y guardan su categoría anterior en `categoriaAntes`. "Comida" quedó para comer en la calle.
- **v135:** el Consejero da caminos con la cuenta hecha y recomienda uno. No paga ni cambia nada solo. La Oficina guarda expediente, decisiones, topes, informe y notas. La clave `estratega` se sincroniza y va en el respaldo.

- **v137, notificaciones:** el teléfono calcula 30 días de avisos con la cuenta de la app y los deja escritos en IndexedDB (`midinero-avisos`). El servidor (Cloudflare, programa `avisos`, plan gratis) solo guarda la dirección de avisos de ese teléfono y las horas; a cada hora manda una señal vacía y `sw.js` muestra lo que ya estaba escrito. **Nunca mandes al servidor nombre, montos ni textos.**
  - Cada teléfono tiene un código secreto y su propia llave de firma, que nace en Cloudflare y no sale. No hay llaves en el código.
  - El iPhone exige mostrar un aviso por cada señal, así que lo de "solo si no anotaste" se recalcula cada vez que cambia algo o se abre la app.
  - `avisosTel` (ajustes) y `consejeroDijo` (lo que dijo y qué se contestó) se sincronizan y van en el respaldo. `avisosAqui` es solo de ese aparato.
  - Si cambias `servidor/avisos.js`, hay que subirlo a Cloudflare aparte: pasarlo a `main` no lo actualiza. Si cambia su dirección, cámbiala también en la regla `connect-src` de `index.html`.
- **v139, menú de abajo:** `barra.js` calcula de una vez dónde termina cada botón y deja las medidas en variables; `barra.css` mueve todo hasta ahí. `barra.css` va al final de los estilos porque corrige a `estilos.css` y `piel.css`. Los nombres se ocultan con opacidad, no con `display`, para que se midan y VoiceOver los lea. Rinde usa los mismos dos archivos: si cambias uno, cámbialo en las dos.
- **v146, Notificaciones:** `avisosfono.js` y `avisosfono.css` son casi los de Rinde; aquí va `rinde: false`, el texto dice Mi dinero y la base es `midinero-avisos`. Si agregas un control, va dentro del renglón que le toca. `desliza()` abre y cierra solo con `transform` y `clip-path`.
- **v145, aportes:** `aportes.js` nació en Rinde; si cambias uno, revisa el otro. Se guardan en `plan.aportes`, que ya se sincroniza y va en el respaldo.
  - La app no mueve dinero: ese día pregunta en Hoy y no guarda nada hasta que él dice que sí.
  - **Sin aportes, los números son los mismos que en la v144.** Un aporte que no cabe no se resta y lo dice; nunca deja corto un pago (`Aportes.proyecta`).
  - "Marcar como apartado" es solo una marca: no cambia Tengo ni Puedes gastar.
  - El consejero, "¿Cómo lo cubro?" y las metas calculan sin aportes (`sinAportes`), porque ellos ya reparten ese dinero. No lo quites o se cuenta dos veces.
- **v144, nombres:** solo cambió lo que se lee. Los identificadores (`colchon`, `sobres`, `datosfijos`, `oficina`, `registrar`) y las claves guardadas siguen igual: no los cambies. Un texto nuevo usa siempre los nombres nuevos.
- **v143, copias automáticas:** la copia se hace en `Almacen.alActualizar`, antes de `migrar()`. No lleva la llave de GitHub ni nada de la sincronización (`APARTE`): no lo cambies. Para volver a una se usa `reemplazarTodo`, el mismo camino de cargar un respaldo; si se escribiera directo, la sincronización la desharía.
- **v142, compras únicas:** se aparta sola una compra desde $25 que no se repite en otra semana (ese monto se cambia en la misma pantalla, `unicaDesde`). La comida a domicilio y las bebidas nunca se apartan solas. Lo que él marca (`unicas`) manda sobre la regla. Todo va en `estratega`, que ya se sincroniza.
- **v140, cuentas y tarjetas:** `cuentas.js` y `suave.js` nacieron en Rinde; si cambias uno, revisa el otro.
  - **Sin cuentas creadas, la app da los mismos números que la v139.** Con una sola cuenta, también. Compruébalo si tocas `Dinero`, `Proyeccion` o `Resumen`.
  - Una compra con crédito no baja Tengo: queda como pago de la tarjeta en su fecha y Puedes gastar lo cuida. Pagar la tarjeta baja Tengo y no es otro gasto. Lo que se debía antes va aparte (`Cuentas.viejo`).
  - Los ahorros no suman en Tengo salvo que se active; la suma de las cuentas que sí suman es siempre Tengo.
  - Se sincroniza la lista `cuentas`; `cuentasUltima` es solo de cada aparato. La primera cuenta usa siempre el mismo id (`Cuentas.PRINCIPAL`) para que dos aparatos no la dupliquen. Un aparato sin actualizar cuenta mal las compras con crédito hasta que se actualiza, pero no daña los datos.
  - Diferente de Rinde: la renta, el préstamo semanal y el orden de deudas siguen las reglas de esta app en `Proyeccion.planDeudas` y `estratega.js`.
  - Falta: Futuro por cuenta, avisos propios de la tarjeta y anotar una devolución.

## Referencias de diseño
El dueño mandó cinco imágenes de apps de finanzas y pidió usarlas **solo como inspiración, sin copiarlas**. De los estilos que traían (negro con personaje, claro con verde, claro con morado y claro con amarillo) eligió **negro con personaje**. De ellas se tomó:
- Un número grande que responde primero, un solo color fuerte y mucho aire.
- Tarjetas con borde de vidrio, íconos redondos y cuatro botones rápidos.
- Los siete días arriba, una barra que flota y un personaje que habla.

El morado de la primera maqueta se cambió por **azul** porque él lo pidió. El personaje lo representa a él; no se copió el de la referencia.

### Colores
| Uso | Color |
|---|---|
| Fondo / tarjeta / campo | `#070708` / `#19191d` a `#0f0f11` / `#131316` |
| Texto / texto secundario | `#f7f7f9` / `#a6a6b0` |
| Bordes | `#2a2a30`, `#3c3c44` |
| **Azul:** lo que se toca o está elegido | `#1668ff`; en texto y bordes, `#59a0ff` |
| **Verde:** entra dinero o va bien | `#56e08d` |
| **Amarillo:** pagos y pendientes | `#ffb84d` |
| **Rojo:** falta dinero | `#ff6b6b` |

Verde, amarillo y rojo solo hablan de dinero, nunca decoran. Los íconos de categoría tienen sus propios colores.

### Formas y texto
- Letra del sistema (SF Pro en iPhone), títulos en minúscula normal y `tabular-nums` en las cifras.
- Tarjetas con borde de vidrio (`--vidrio`) y radio de 28 px; botones y pestañas en forma de píldora. Sin sombras pesadas ni rayas de adorno.
- Zonas de toque de 44 px o más. Se revisa en 320, 390 y 1280 px.
- Orden de cada pantalla: **respuesta, motivo, qué hacer y después el detalle**.
- Las acciones secundarias (editar, borrar) salen al tocar la fila. Lo que casi no se usa va plegado.

### Lo que ya decidió
- **Hoy:** "Puedes gastar" va en el globo del personaje, con su motivo. "Para después" es un renglón aparte. Una tarjeta por movimiento. "Lo que viene" va encima de "Últimos movimientos" de entrada, y se puede mover.
- **Futuro:** sin gráfica, porque no le aportaba nada. "Día por día" va justo debajo de la respuesta. El calendario sí le sirve.
- **Movimientos:** agrupados por día, porque la lista es larga.
- **Cuentas:** Tengo es un solo número. Comprar con crédito no lo baja. Los ahorros no suman; lo de emergencias sí. Nunca se pide número de tarjeta, clave ni código.
- **Menú de abajo:** nombre al lado del ícono, solo en la pantalla abierta. Comparó con el nombre debajo del ícono y lo descartó.
- **Consejero:** una decisión a la vez. Sin oficina 3D ni muñecos que finjan trabajar.
- **Notificaciones:** nada fijo en el código; nombre, horas, tono, frecuencia y motivos se configuran. Las malas palabras tienen su propio control y empiezan apagadas. Se regaña lo que se hizo, nunca lo que no se controla. Máximo 3 al día (los pagos no cuentan) y el consejero calla por gastos pequeños.

### Personaje
- `poses.js` elige la pose: primero algo bueno que acaba de pasar, luego lo urgente, luego el día y al final cómo está el dinero.
- Las imágenes bajan del repositorio privado al sincronizar y se quedan en el aparato. Sin conexión configurada, la app funciona igual, sin personaje.
- Sin decidir: cuándo salen las poses "serio" y "trofeo", y si "bastante" empieza en $100.

## Cómo sacar una versión
1. Trabaja en tu rama y prueba con una copia de los datos, fuera de este repositorio.
2. Sube el número en `VERSION_APP` (`version.js`) y en `CACHE` (`sw.js`): debe ser el mismo. En `NOVEDADES` (`version.js`) escribe de 1 a 3 renglones cortos de lo que él va a notar.
3. Si agregas un archivo, ponlo en `index.html` y en `ARCHIVOS` de `sw.js`. Respeta el orden de los `<script>`, porque comparten nombres globales.
4. Si agregas datos guardados, revisa `sincronizar.js`, `almacen.js` y `respaldo.js`.
5. Compara las pruebas (carpeta `pruebas` del repositorio privado) con las de la versión anterior. Hay fallas viejas conocidas: importan las nuevas.
6. Agrega tu resumen a este archivo (ver "Cada sesión continúa este archivo").
7. Con su permiso: guarda el `main` anterior como `respaldo/vNNN`, pasa el cambio a `main` y comprueba que lo publicado es idéntico.

## Hecho, pero no publicado
La **v136** está en el historial (`01f469d`) y se deshizo antes de publicarse. Era para dos cosas:
- **Sobres semanales en "Se repiten":** no los pidió. No los pongas.
- **Promedio de gastos sin compras únicas:** ya se publicó en la v142.
