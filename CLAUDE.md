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

La app publicada es la **v161**. Esta parte explica qué se cambió desde la v131, por qué y cómo, para que cualquier sesión nueva siga igual. Si algo de aquí no coincide con el código, manda el código.

**¿Te mandó capturas de su banco?** Lee solo "Cuando mande capturas del banco". No hace falta leer el código.

**Orden para leer:** 1) Empieza aquí. 2) Reglas para trabajar con el dueño y Cómo trabajamos. 3) Lo de la parte que vas a tocar, en "Cómo se hizo". 4) Cómo probar y Cómo sacar una versión, antes de publicar.

## Empieza aquí
**Qué es.** Una app web de finanzas personales para una sola persona: el dueño. Dice cuánto puede gastar sin fallar en ningún pago. La usa en su iPhone desde el ícono de inicio. Es HTML, CSS y JavaScript sin librerías ni compilación: lo que está en el repositorio es lo que corre. Se publica con GitHub Pages desde `main`, en https://bysleyer.github.io/mi-dinero/.

**Hay tres repositorios:**
| Repositorio | Visible | Qué tiene |
|---|---|---|
| `bysleyer/mi-dinero` | Público | Esta app. Solo código |
| `bysleyer/mi-dinero-datos` | **Privado** | Sus datos (`datos.json`, que la app sube sola), las imágenes del personaje, el consejero automático y las pruebas. Nada de ahí se copia aquí. No edites `datos.json` a mano: solo se le agrega con `capturas/anotar.js` y con su sí |
| `bysleyer/tu-dinero` | Público | **Rinde**, la versión para otras personas. Tiene su propio `CLAUDE.md` |

**Rinde y Mi dinero son dos apps.** Rinde nació de una copia de esta y ya la usan sus amigos.
- **Lo que publicas en una no llega a la otra.** Hay que hacerlo y publicarlo en cada una.
- **Un error de aquí puede estar allá.** Es probable en menú, ventanas, cuentas y tarjetas, aportes y notificaciones. Puede estar o no en Futuro, Puedes gastar y el consejero, porque allá cambió la cuenta. No puede estar en sincronizar, renta atrasada, acuerdo ni préstamo semanal: Rinde no los tiene.
- Cuando él reporte un error, revisa también la otra app y díselo. Él decide si se arregla en las dos.
- `suave.js`, `barra.js` y `barra.css` son idénticos en las dos: si cambias uno, cópialo a la otra. `aportes.js`, `cuentas.js`, `cuentas-pantalla.js`, `avisosfono.js` y `avisosfono.css` son casi iguales: pasa el cambio a mano, porque cada una tiene lo suyo (moneda, renta, sincronizar). No copies el archivo entero.

**En qué punto estamos (2 ene 2027).** La v152 pasó a la app la maqueta del diseño de vidrio y las deudas en el Orden. La v153 corrigió lo que vio en su iPhone. La v154 cambió la ventana Gasté y puso el punto solo en todos los montos. La v155 corrigió seis fallas de la renta. La v156 corrige ocho formas en que la app podía engañarlo: salieron al atacarla, y él pidió arreglarlas todas. La v157 quita un texto que sobraba. La v158 corrige "¿Y si gasto…?", que no contestaba. La v159 resta sola las comisiones que siempre le cobran. La v160 dice si cada meta se cumple y cómo, y quita unos marcos de "Sobre ti". Las tres (v158 a v160) se publicaron juntas. La v161 agrega el bote de ahorros. Para volver atrás: `respaldo/v160`, `respaldo/v157` (lo que había antes de la v158), `respaldo/v156`, `respaldo/v155`, `respaldo/v154`, `respaldo/v153`, `respaldo/v152`, o `respaldo/v151` para el diseño de antes del vidrio. No hay nada a medias en el código. Queda esto:

*Falta que lo confirme en su iPhone:*
1. Que la ventana se cierre al guardar una cuenta, una tarjeta o un aporte.
2. Que en Hoy salga una vez "Mi dinero se actualizó".
3. Que las partes de Notificaciones se abran suaves aquí. En Rinde ya lo confirmó.
4. Modo claro: que cambie sola con el teléfono y que la hora se lea si la app queda fija en un modo y el iPhone en el otro.
5. Que las ventanas que suben lleguen hasta el borde de abajo y que al escribir un monto no se corran (v151). El mismo arreglo ya lo confirmó en Rinde.
6. De la v152: cerrar una ventana deslizando con el pulgar, que todo vaya fluido al bajar en Movimientos, que no haya manchas junto al menú de abajo ni detrás de la hora.
7. De la v153: que las ventanas lleguen al borde de abajo y que escribir un monto en "Pasar dinero" ya no acerque la pantalla.
8. De la v154: que al escribir un monto en cualquier ventana el teclado no se cierre y el punto quede bien, y que el teclado de Gasté responda al tocar rápido.

9. De la v155: que la renta pagada diga "Renta" y que un pago planeado a una deuda que no se hizo siga en "Lo que viene".
10. De la v156: que las preguntas nuevas (pago a medias, compra parecida, gasto que no hizo, cuenta en negativo) se entiendan y se cierren bien.
11. De la v159: que la comisión salga puesta al anotar el cheque, la renta y la luz. Él tiene que ponerlas antes en Más, Cobro y presupuesto, Comisiones.
12. De la v160: entrar a una meta, arrastrar la barra de "Por cobro" y cambiar el día; y que en "Sobre ti" ya no salgan los marcos.
13. De la v161: que el bote empiece el lunes 4 de enero, que el frasco gire, se agite y se rompa fluido (en computadora no se puede saber) y que las ventanas del bote se vean bien. Él tiene que poner el presupuesto de bebidas y agregar su cuenta de ahorro.

*Solo en Mi dinero, no en Rinde (se pasa solo si lo pide):* el vidrio, los avisos cortos, tocar un pago, cerrar deslizando y las deudas en el Orden. Rinde tampoco tiene las deudas en su Orden.

*Se le propuso y no ha contestado. No lo hagas hasta que diga que sí:*
1. Traer de Rinde el respaldo con contraseña y el botón único de guardar por el menú de compartir. Hoy el archivo de respaldo de aquí sale sin contraseña.
2. Pasar a Rinde el promedio sin compras de una sola vez (v142).

*Se sabe que falta y no lo ha pedido:* Futuro por cuenta, avisos propios de la tarjeta, anotar una devolución y preguntar si cobraron el recargo cuando la renta se atrasa (el recargo se guarda, pero no se suma).

*Lo que Rinde tiene y se recomendó no traer:* bienvenida, tutoriales (dijo que aquí no le hacen falta), elegir moneda y forma de cobro, "Pregúntale a tu IA" y borrar todos los datos. Los arreglos de iPhone, solo si él ve el error aquí.

## Dónde está cada cosa
Cada archivo empieza con un comentario que dice qué hace. Los comentarios y nombres internos usan a veces los nombres viejos (ver v144).

| Archivo | Qué hace |
|---|---|
| `index.html` | Todas las pantallas y ventanas, y el orden de los `<script>` |
| `almacen.js` | **Único lugar que lee y guarda.** Todo lleva el prefijo `midinero:`. La lista de claves está arriba del archivo |
| `app.js` | `Datos` (cifras y saldos), anotar, mensajes y funciones comunes |
| `proyeccion.js` | **La cuenta día por día.** De aquí sale todo lo que se dice del futuro |
| `plan.js` | Puedes gastar, Para después y lo apartado para cada pago |
| `cuentas.js` · `cuentas-pantalla.js` | Cuentas y tarjetas: la cuenta · las ventanas |
| `comisiones.js` | Lo que cobran siempre por retirar el cheque o pagar con tarjeta |
| `bote.js` · `bote-pantalla.js`, `bote.css` · `bote3d.js` | El bote: la cuenta · la tarjeta de Hoy y sus ventanas · el frasco de cristal con monedas en 3D (solo dibuja; no calcula dinero) |
| `metas-plan.js`, `metas-plan.css` | Dentro de una meta: si llega, cobro por cobro y qué cambiar. Solo prueba; no guarda |
| `aportes.js` · `metas.js` · `planeados.js` | Aportes programados · metas · compras planeadas |
| `pagos.js` · `pagosfijos.js` · `deudas.js` | Lo que vence · pagos fijos · Debo |
| `jornadas.js` · `calendario.js` | Días trabajados y próximo cheque · su calendario |
| `acuerdo.js` · `liberado.js` · `prestamo.js` · `mover.js` · `cubrir.js` | Acuerdo de renta · lo que se libera al terminar el préstamo · simular un préstamo · mover un pago · ¿Cómo lo cubro? |
| `motor.js` · `estratega.js` · `consejero.js` | Consejero: las cuentas · la pantalla · notas y lo que deja el consejero automático |
| `consejero/analizar.js` | Lo usa el consejero automático para leer los números de la app. **Si mueves o cambias nombres de `Plan`, `Proyeccion`, `Cubrir` o `Avisos`, comprueba que siga corriendo** |
| `avisosfono.js` · `frases.js` · `sw.js` · `servidor/avisos.js` | Notificaciones: pantalla y cálculo · textos · mostrarlas y funcionar sin internet · el servidor |
| `sincronizar.js` · `respaldo.js` · `papelera.js` · `version.js` | Sincronizar · respaldo · recuperar lo borrado · número de versión, novedades y copias automáticas |
| `piel*.js`, `piel.css` · `barra.*` · `suave.js` · `poses.js` | Diseño · menú de abajo · movimiento de las ventanas · personaje. No calculan |
| `tema.css` · `tema.js` | **Todos los colores**, en claro y oscuro · elegir el modo |
| `vidrio.css` · `ventanas.css` | El vidrio de toda la app · los avisos, tocar un pago y los tres tamaños de letra |
| `tocarpago.js` · `deslizar.js` | Tocar un pago en "Lo que viene" · cerrar las ventanas deslizando |
| `gaste.js`, `gaste.css` · `decimales.js` | La ventana Gasté en dos pasos · el punto que se pone solo en los campos de dinero |
| `estilos.css` | Estilos de base. `piel.css` y los demás lo corrigen encima |

**Cómo tocar algo sin romperlo**
- **Cambiar un texto:** búscalo en todos los archivos, porque el mismo nombre sale en varias pantallas. Cambia lo que se lee, no el identificador ni la clave guardada.
- **Cambiar un número:** cambia la cuenta en `proyeccion.js`, `plan.js`, `cuentas.js` o `motor.js`, nunca en la pantalla. Después mira Hoy, Futuro, Pagos y emergencias, Metas y Consejero: deben decir lo mismo.
- **Agregar una ventana que guarda:** al guardar llama a `Cuentas.listo()`.
- **Guardar un dato nuevo:** decide si va en todos los aparatos. Si sí, ponlo en `LISTAS`, `VALORES` o `MAPAS` de `sincronizar.js`. Si es solo de ese aparato, en `CLAVES_SIN_SYNC` de `almacen.js`. Agrégalo también al respaldo (`respaldo.js` y `reemplazarTodo` en `almacen.js`).
- **Borrar un registro de una lista:** se marca `borrado: true`; no se quita. Si lo quitas, vuelve de otro aparato.
- **Cambiar la forma de un dato guardado:** conviértelo en `migrar()` (`almacen.js`) y prueba con datos hechos en la versión anterior.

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
- **Ataca tu solución antes de enseñarla.** Vale para todo cambio y arreglo. Piensa qué es lo mejor para el usuario, busca dónde falla lo que planteaste, corrígelo y vuelve a buscar hasta que no quede nada. Al presentarla, dile qué puntos débiles encontraste y cómo quedó cada uno. Lo pidió el dueño.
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

## Cuando mande capturas del banco
Las manda cuando su dinero en la app no es igual al de sus cuentas. Quiere saber **qué falta por anotar**. No abras ni cambies el código de la app: todo se hace con dos programas del repositorio privado, `mi-dinero-datos/capturas/`. Si no tienes ese repositorio en la sesión, agrégalo.

**Las tres reglas**
1. **Primero dile qué falta y pregunta. No anotes nada hasta que diga que sí.** Mandar capturas no es pedir que se anoten.
2. **La fecha es la de la compra, no la de cuando se reflejó.** La de la compra viene en la descripción de la transacción. La que sale arriba es la de cuando se reflejó. Una de sus tarjetas solo enseña esa, y a veces llega días tarde: propón el día y pregúntaselo.
3. **Nada de lo suyo va en este repositorio:** ni montos, ni bancos, ni nombres.

**Paso 1. Lee las capturas.** Antes abre `capturas/LEEME.md`: dice cómo se ve cada banco y qué es cada nombre. Pasa cada renglón a `capturas.json`, en tu carpeta temporal:

```json
[{ "fecha": "2027-01-05", "monto": -10.50, "texto": "TAXI", "cuenta": "banco", "exacta": true }]
```

- `monto` negativo si sale y positivo si entra. `exacta: true` solo si la fecha es la de la compra.
- Las capturas se enciman: el último renglón de una suele ser el primero de otra. Cuéntalo una vez. Pero dos compras iguales el mismo día pueden ser de verdad: guíate por el saldo y por los renglones de al lado.
- Lo que no es un gasto normal lleva `"aparte": "motivo"`: pasar dinero entre sus cuentas, sacar o meter efectivo, una retención, algo pendiente.
- Si un renglón está tapado o cortado, no lo adivines: pídelo.

**Paso 2. Compara.** Solo lee, y baja lo último que subió el teléfono:

```bash
cd /home/user/mi-dinero-datos && NODE_PATH=$(npm root -g) node capturas/comparar.js RUTA/capturas.json
```

Busca el mismo monto, con 1 centavo de diferencia como mucho, desde 5 días antes de que se reflejara. Revisa tú cada parte de lo que sale:
- **No están en la app:** lo que falta. Debajo de cada una dice qué ha sido ese mismo monto en su historial, y cuántas veces. Úsalo para proponer qué fue y la categoría:
  - Mira primero el nombre que pone el banco y después el historial. Si los dos dicen lo mismo, propónlo sin preguntar qué fue.
  - Si ese monto ha sido cosas distintas, si no coincide con el nombre o si dice "monto nuevo", pregunta.
  - El monto **no dice el día** ni si ya está anotada. Eso se revisa y se pregunta igual.
- **Puede que ya estén, pero sumadas o en partes:** un cobro puede estar anotado en dos, o dos compras en una. No lo des por faltante.
- **En la app y no en las capturas:** casi siempre es efectivo, otra cuenta o días que no salen en las capturas. No digas que sobra ni lo borres; pregunta solo si parece repetido.
- **Con fecha corrida:** pudo emparejar dos compras distintas del mismo monto. Míralas.
- **Saldos:** pídele también una captura de los saldos y compáralos, cuenta por cuenta. **Solo lo que pasó después de la última corrección explica la diferencia;** lo de antes ya estaba en ese saldo. Los pendientes y las retenciones ya bajaron el saldo del banco: cuéntalos ahí, aunque no se anoten todavía. Pregunta por el efectivo que sacó.
- **Si aún no cuadra, camina hacia atrás:** parte del saldo real de hoy, deshaz cada movimiento del banco y llega al día de la última corrección. Si ese saldo no es el que se puso, el error está en la corrección, no en lo anotado. Cuenta también las compras repetidas (trenes, bebidas): cuántas dice el banco y cuántas la app; una pendiente puede ser la que ya anotó. No le digas "no lo encuentro" sin haber hecho esto, y no inventes un ajuste.

**Paso 3. Dile qué falta y espera.** Primero cuántas faltan y cuánto suman. Después una tabla numerada: día, monto, qué es, cuenta y categoría que propones. Aparte, lo pendiente y lo que no cuadra. Pregunta por número lo que no sepas: el día, qué fue, si ya estaba en el saldo.

**Paso 4. Anota solo lo que aprobó.** Pon esas en `nuevos.json` y córrelo sin guardar. Enseña cómo quedan los saldos:

```bash
cd /home/user/mi-dinero-datos && NODE_PATH=$(npm root -g) node capturas/anotar.js RUTA/nuevos.json
```

```json
[{ "tipo": "gasto", "monto": 10.50, "fecha": "2027-01-04", "categoria": "Transporte", "nota": "Taxi", "cuenta": "ID", "incluido": false }]
```

- El `ID` de cada cuenta sale al final del paso 2. `tipo` es `gasto`, `ingreso` o `traspaso` (este lleva además `"a": "ID"`, la cuenta que recibe).
- **`incluido` es lo que más descuadra.** Cada cuenta tiene una hora de última corrección, y la app resta lo que se anota después de esa hora **aunque la compra sea vieja**. Si la compra es de ese día o de antes, pregúntale si ya estaba en el saldo que corrigió. Si ya estaba, `true`: queda en su historial y no se resta otra vez.
- **Antes de anotar, confirma qué cuenta del banco es cada cuenta de la app.** La que la app crea sola puede guardar lo que sobró al separar las otras, y su saldo no es el de ningún banco. Enseña cada saldo que queda junto al de su banco; si uno no va a ser igual, dilo antes de anotar. Ya pasó: se supuso, se anotó y quedó un número que él no tenía.
- Pasar dinero entre sus cuentas es `traspaso`, no gasto ni ingreso. Si el cajero cobró comisión, la comisión es un gasto aparte.
- La categoría Súper baja el presupuesto de la semana. Si no sabes si fue la compra de la semana, pregunta.
- **Cheques, renta, deudas, recibos, pagos fijos y pagos de tarjeta los anota él en la app.** Ahí se marcan como pagados; desde aquí quedarían como gasto suelto y la app los seguiría pidiendo. El programa rechaza cheques y deudas, pero no puede reconocer un pago fijo: eso lo cuidas tú.

Si los saldos quedan como deben, repite el mismo comando con `--guardar` al final. Eso guarda en la rama `main` de sus datos: su sí a la lista es el permiso, solo para esa lista. Si dice que el teléfono guardó a la vez, repite la prueba y guarda otra vez. Nunca uses `--force`.

**Paso 5. Termina.** Dile cuántas anotaste y cómo quedó cada cuenta. Que abra la app con internet para verlas. Si algo quedó mal, lo borra él en Movimientos; no lo quites tú del archivo.

### Errores de diseño que ya pasaron: que no se repitan
Él los encontró en su iPhone y pidió que no vuelvan a pasar. Se vieron en Rinde, que comparte este diseño, y se corrigieron allá en su v3 (la ventana que no se cerraba al guardar, en su v7). La v140 trajo aquí las ventanas suaves y el cierre al guardar. La franja de abajo se arregló en la v151, cuando la vio aquí. Los demás arreglos de iPhone (fechas viejas, pantalla que se corre) y los tutoriales **no**: él dijo que en esta app no ve esos errores y que los tutoriales no le hacen falta. "Cerrar" sigue con otra forma. Lo nuevo que hagas aquí no debe traerlos.

| Qué se vio | Por qué pasó | Cómo se evita |
|---|---|---|
| El campo de la fecha se salía por la derecha | El iPhone le pone su propio ancho a `input type="date"` y no respeta el margen | Una caja propia dibuja el borde y recorta lo que sobre; el campo va adentro, sin borde ni relleno que lo ensanche |
| Toda la pantalla se corría de lado | Algo se salía del ancho, en ese caso la fecha | Nada pasa del ancho de la pantalla. Arregla lo que se sale; no lo escondas solamente |
| Franja negra debajo de las ventanas que suben | En iOS 26, con la app instalada, `100dvh` y `bottom: 0` se quedan cortos | Las ventanas miden `100lvh`. No muevas el menú de abajo por esto sin ver una captura suya |
| Debajo de una ventana quedaba un espacio vacío grande (Mi dinero, en claro) | Es la misma franja negra de la fila de arriba. En claro, el fondo y la ventana son casi del mismo gris y no parece una franja | Se arregló en la v151 al final de `cuentas.css`, sin mover el menú de abajo. Para verlo en computadora hay que imitarlo: un `body` más corto que la pantalla, con `transform`. Falta que lo confirme en su iPhone |
| "Entendido" casi no se leía en claro | El botón gris (`.es-bot.sec`) heredaba la letra blanca del botón azul | Todo botón que cambie de fondo lleva también su color de letra. Rinde tiene el mismo estilo: falta arreglarlo allá si él lo pide |
| Las ventanas de vidrio flotaban con un margen y se veía la app por debajo | En la v152 se les puso margen por los lados y abajo, como las del iPhone. No le gustó | Las ventanas que suben van pegadas a los lados y al borde de abajo, con esquinas redondas solo arriba (final de `vidrio.css`). Falta que lo confirme en su iPhone |
| La ventana de subir de nivel salía transparente, encima de Avisos, y no se leía | El vidrio volvió translúcido el color que usaba de fondo, y no tenía desenfoque. Además salía sin mirar si había otra ventana abierta | Lo que sale encima de todo usa `--encima`, casi sólido. Nivel y logros esperan a que no haya otra ventana (`Xp.hayVentana`). Si cambias un color de `tema.css` a translúcido, busca quién más lo usa de fondo. Falta que lo confirme en su iPhone |
| Al tocar el monto en "Pasar dinero" la pantalla se acercó y se corrió | El iPhone hace zoom si la letra de un campo mide menos de 16 px. La regla de los tres tamaños dejó en 14 los campos que están dentro de una etiqueta | Ningún campo baja de 16 px (final de `ventanas.css`). Al tocar tamaños de letra, mide todos los `input`, también los de las ventanas de cuentas. Falta que lo confirme en su iPhone |
| En "Sobre ti" salían marcos redondos con el texto pegado al borde | Son tarjetas dentro de otra tarjeta. `estratega.css` les quita la forma, pero el vidrio (v152) les volvía a poner la sombra y la luz | `vidrio.css` las salta (`.es-of .tarjeta`). Si metes una tarjeta dentro de otra, ábrela y mírala también con vidrio. Falta que lo confirme en su iPhone |
| La fecha vacía parecía una barra sin uso | El iPhone no muestra nada si no hay fecha | Un texto que diga qué hacer: "Elige el día" |
| "Cerrar" era casi un rectángulo | Tenía un radio distinto a los demás | Todos los botones son píldoras y los campos de una pantalla tienen la misma altura |
| El tutorial solo explicaba lo básico de Hoy | Se dio por hecho que lo demás se entendía | Se explica cada parte de cada pantalla, para alguien que nunca ha usado la app. Si cambias una parte, cambia su explicación |
| Al guardar una cuenta o tarjeta, la ventana se quedaba abierta con el formulario, aunque ya había guardado | Después de guardar se intentaba volver a la vista de antes. La causa exacta no se sabe: no se pudo repetir en computadora | Al guardar: primero se cierra la ventana, después se actualiza la pantalla y al final sale el aviso, igual que al anotar un gasto. Lo hace `Cuentas.listo()`; úsalo en toda ventana nueva que guarde. Falta que lo confirme en su iPhone |
| Al tocar un espacio vacío en una ventana de cuentas se borraba lo escrito y salía "Atrás" | La ventana entera lleva `data-cu` con el nombre de la vista, y el código de los botones la tomaba por un botón: volvía a dibujar la misma vista | El que escucha los toques descarta la ventana misma (`x.id === "hoja-explica"`). Si una caja y sus botones usan el mismo `data-`, comprueba que tocar la caja no haga nada |
| La ventana pegaba un brinco al subir y al cambiar de vista | Al abrir, empezaba a moverse mientras todavía se dibujaba y se perdían los primeros cuadros; además el borde del fondo se animaba y obligaba a redibujar toda la pantalla. Al cambiar de vista, el alto saltaba de golpe | Primero se dibuja fuera de la pantalla y después sube con un resorte sin rebote (`--resorte` en `estilos.css`, 0.64 s contando lo que tarda en asentarse). Con 0.46 s y arranque brusco le pareció rápido; con 0.8 s, un poco lento. Al cambiar lo de adentro, se desliza del alto viejo al nuevo. Anima solo `transform` y opacidad; nunca alto, borde ni sombra. Lo hace `suave.js`, igual en las dos apps: las ventanas `.hoja` y `.ventana` suben solas, y para cambiar lo de adentro se usa `Suave.cambia()`. Confirmado en su iPhone con la v10 de Rinde |
| El tutorial decía que los sobres evitan gastar de más y que la app aparta sola el dinero de una meta. No era cierto | Se escribió la explicación sin probar en la app qué cambiaba | **Ningún texto promete algo que no se haya probado antes en la app.** Antes de escribirlo, haz la acción y mira qué cambia en Tengo y en Puedes gastar. Si no cambia nada, el texto lo dice |
| En un teléfono de 320 px, en Tu consejero el personaje tapaba la cifra que falta | El personaje tenía ancho fijo y la cifra en pesos es más larga | Debajo de 350 px se achican los dos. Pasó en Rinde. Revisa siempre 320 px con montos largos |
| Al abrir "Cambiar aporte", no salía marcado para qué era | Se buscaba el destino como objeto, y la lista se vuelve a crear cada vez: nunca es el mismo | Compara por tipo e id, nunca el objeto. Abre cada ventana también en modo "cambiar" y mira que lo elegido esté marcado |
| "Ver Pagos y emergencias" salía aplastado en "¿De dónde sale Para después?" | Su clase (`cu-sec`) solo tenía estilo dentro de `.cu`, y esa ventana no lo es: salía con la forma del navegador | El estilo vale también en `#hoja-explica`. Si usas una clase fuera de donde nació, mide el botón: ninguno baja de 44 px |
| En claro, arriba salía una franja gris y entre el menú de abajo y "Anotar" una mancha gris | Se puso una franja negra detrás de la hora suponiendo que el iPhone la escribe en blanco; la escribe en negro y además aclara lo que haya detrás. La mancha era un desenfoque viejo del menú; se quitó primero solo en claro, creyendo que en oscuro no se notaba, y sí se notaba | No pongas nada detrás de la hora y no supongas cómo pinta el iPhone: pide una captura. El menú va sin desenfoque en los dos modos (`tema.css`). Un arreglo de un modo se mira también en el otro. Confirmado en su iPhone, arriba y abajo |

### Errores de cuentas y de datos que ya pasaron
| Qué se vio | Por qué pasó | Cómo se evita |
|---|---|---|
| Comer en la calle bajaba el dinero de las compras de la semana | "Comida" y "Súper" gastaban del mismo presupuesto | Solo la categoría Súper lo usa (v134, `CATEGORIAS_COMIDA`). Una categoría nueva no toca un presupuesto si él no lo pide |
| Metas decía una fecha y el consejero otra para lo mismo | El consejero restaba además lo que se gasta fuera del plan, y no lo decía | Si una pantalla supone algo más que otra, lo dice ahí mismo. Desde la v160 Metas cuenta la semana normal y la fecha principal del consejero no. Compara siempre las dos antes de publicar |
| El promedio de gastos alejaba la fecha de quedar sin deudas | Contaba compras de una sola vez como si fueran de todas las semanas | `sinEsperar()` las aparta (v142), y desde la v160 usa la semana normal y no el promedio, porque una sola semana rara lo subía. Enseña siempre de qué compras sale un promedio, para que él pueda corregirlo |
| Una deuda podía contarse dos veces al agregar la tarjeta que ya estaba en Debo | Quedaba en los dos lugares | Al agregarla se pregunta si ya está anotada en Debo. Las compras con crédito tampoco se suman como deuda: ya están en la cuenta como pago |
| Un aporte podía restarse dos veces | El consejero, "¿Cómo lo cubro?" y las metas ya reparten ese dinero | Esas cuentas se piden con `sinAportes` (v145) |
| Las notificaciones no se activaban y el mensaje no decía por qué | Todas las fallas daban el mismo mensaje. La causa de aquella vez no se supo; después se activaron | La pantalla dice en qué paso falló (v138). Todo mensaje de error dice qué pasó y qué hacer |
| Pareció que el aviso de prueba no había llegado | Un modo de concentración del iPhone lo guardó sin sonar | Antes de buscar una falla, pregunta si está en el centro de notificaciones y si tiene un modo puesto |
| Al anotar compras viejas desde capturas, el saldo podía bajar dos veces | La app decide qué resta por la hora en que se anotó, no por el día de la compra. Se vio al preparar la guía, antes de que pasara | `anotar.js` no guarda una compra anterior a la última corrección si no se dice si ya estaba incluida |
| Pedía contar el dinero aunque las cuentas se acababan de corregir | El aviso miraba solo la última vez en "¿Cuadra?" y no la corrección de una cuenta | Usa la fecha más reciente de las dos (`avisos.js`). |
| Para pagar una deuda, "¿Cómo lo cubro?" recomendaba comer más barato y pedir prestado | Las deudas no estaban en Pagos fijos, Orden: se cobraban antes que algunas facturas y nadie proponía moverlas | "Deudas" es una fila más del Orden (`Prioridad.DEUDAS`), de entrada después de las facturas, y él la sube o baja. "¿Cómo lo cubro?" propone primero pasar ese pago al próximo cheque, entero o en parte. Él lo encontró: la comida va antes que una deuda |
| Un gasto que se repite, movido a mano a otro día, desaparecía al volver a calcular | `Planeados.materializar` retiraba todo día que no fuera el de siempre | Una vez `movida` se respeta mientras siga la vez de donde salió (v152) |
| Un arreglo iba a decir que faltaba para la comida, cuando faltaba para una deuda | Se buscó para qué faltaba sin mirar el orden de él. No se publicó | Lo que no alcanza es siempre lo último del Orden (`Proyeccion.quienFalta`). No lo calcules de otra manera. El aviso nombra solo lo que de verdad no alcanza |
| Al saltar varias versiones, el aviso de Hoy iba a contar solo la última | Antes de la v143 no se guardaba desde qué versión venía. Se vio al probar, antes de publicar | Prueba la actualización desde la versión que él tiene, no solo desde la anterior |
| En las ventanas de cuentas, "12,50" se leía como 1,250 | Se quitaba la coma como si siempre separara miles | El campo pone el punto solo y la coma no cuenta (`decimales.js`). Rinde tiene el mismo error: falta arreglarlo allá si él lo pide |
| Con el punto automático no se podía escribir 0 y en "¿Y si cobro…?" se perdía un cero. Se vio al probar, antes de publicar | El cero se tomaba por vacío, y esa pantalla reescribía 6.50 como 6.5 | `decimales.js` respeta el cero y vuelve a poner los dos decimales. Prueba siempre 0 y montos que terminan en cero |
| El día después de vencer, la renta sin pagar salía de la cuenta y "Puedes gastar" la daba por libre. Igual si se movía a otro día | La cuenta solo miraba las rentas que aún no vencían; lo vencido pasaba a "atrasada", que se paga con lo que sobra | La renta de un mes se cuenta hasta que se paga (`Proyeccion.rentaMeses`, `vencida`). **Nada que se deba desaparece por cambiar de día.** Prueba cada pago el día antes, el día y el día después (v155) |
| Un pago planeado a una deuda se olvidaba al día siguiente | Se descartaba si su fecha ya pasó | Sigue pendiente hasta pagarlo, quitarlo o planear otro. De uno que se repite, solo la última vez. Corregido también en Rinde (v28) |
| Pagar una parte de la renta decía "Pagado" y el resto se perdía | Se miraba si había un pago, no cuánto | Se compara lo pagado con el monto. En Rinde pasaba con la Casa (v28) |
| Ajustar el saldo de la renta después de la factura podía dejar lo atrasado en $0 | El saldo incluía la renta del mes siguiente y la pantalla no lo decía | Se pregunta solo lo que ya venció y se dice el total para compararlo |
| El día de cobro y el fin de semana, "Puedes gastar" incluía el cheque que no se había anotado | La cuenta pone ese cheque hoy para no decir que falta dinero, y la pantalla lo tomaba por dinero que ya está | Lo que se puede gastar hoy sale solo de lo que hay (`sinCheque` en `Plan.semanaReal`). Lo que trae el cheque se dice aparte |
| Una factura pagada a medias decía "Pagado" | Bastaba con que hubiera un pago | Se pregunta si falta el resto o si llegó por menos. No supongas ninguna de las dos |
| Una compra de la misma categoría daba por pagada una factura vencida | Bastaba con que el monto se pareciera | Solo el mismo monto cuenta solo. Si se parece, se pregunta y la factura sigue contando |
| Un gasto planeado que no se hizo se dejaba de contar al otro día | Se descartaba al pasar su fecha | Cuenta hasta que él diga qué pasó, o hasta que llegue la vez que sigue |
| Futuro decía que una deuda no se alcanzaba y el consejero daba una fecha | Su aporte estaba en $0 y la pantalla no lo decía | Si una cuenta no da resultado por un ajuste de él, la pantalla nombra ese ajuste y lleva a cambiarlo |
| Una cuenta quedaba en negativo sin avisar | Nadie miraba el saldo antes de guardar | `Cuentas.seguro(mov)` pregunta antes. Úsalo en toda ventana nueva que saque dinero de una cuenta |
| Con el cheque sin anotar, "¿De dónde sale Puedes gastar?" enseñaba "Cómo llegas a ese día", y no había tal día | La v156 cambió la cuenta de arriba y dejó el detalle de abajo | Si cambias de dónde sale un número, mira la ventana completa, no solo la cifra (v157). En Rinde, v29 |
| En "¿Y si gasto…?" se escribía un monto y no salía nada | La pantalla esperaba el aviso `change` del campo. Desde la v154 el valor lo escribe la app, y por eso el iPhone no lo manda; Chrome sí, y por eso no se vio al probar | `decimales.js` avisa al salir del campo si el teléfono no lo hizo, y esa pantalla contesta mientras escribes. Prueba con `p-campos.js`, que imita al iPhone. Falta que lo confirme en su iPhone. Rinde no tiene el punto automático: no le pasa |
| El lunes, si no se había anotado el súper, ese dinero salía de lo apartado y Puedes gastar subía de golpe | El súper solo se apartaba hasta el domingo | Sigue apartado hasta el próximo cobro (`Bote.superSinComprar`), y desde el sábado lo cuida el bote. Menos de la mitad del presupuesto cuenta como "falta la compra" (v161) |
| Al agitar el bote, las monedas se metían unas dentro de otras. Se vio al atacarlo, antes de publicar | Solo se revisaban puntos del borde, y dos monedas cruzadas no se tocan por ahí | `separa()` en `bote3d.js` busca la dirección en que están menos metidas. `probar.js` lo mide agitándolo fuerte |
| La ventana del bote se salía 4 px de lado. Se vio al probar, antes de publicar | Se supuso que el margen de la ventana era de 20 px y es de 16 | Para llegar de borde a borde en una ventana que sube, el margen es -16 px. Mide también lo que se sale adentro de la ventana, no solo la página |
| No dejaba pagar la renta por adelantado antes de la factura | Se comparaba con lo que se debe hoy | El tope lo da `Proyeccion.topeRenta` |

**De antes de la v131** (el detalle está en el historial, versiones 121 a 126). Si tocas esto, vuelve a probarlo:
- **Fechas:** pagos del 29 al 31 en meses cortos, semanas con cambio de hora y semanas partidas entre dos meses.
- **Cheque:** el que ya llegó no se cuenta otra vez como esperado.
- **Renta:** entra al saldo el día que llega la factura y vence otro día. No son la misma fecha.
- **Sincronizar:** se combina campo por campo. Si se reemplaza todo junto, un aparato borra lo del otro.
- **Montos:** centavos exactos y con tope. Un número gigante se guardaba vacío y rompía el respaldo.
- **Orden de los `<script>`:** una vez la app no abrió porque un archivo usó otro que cargaba después.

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
4. **Actualiza** la versión publicada, "En qué punto estamos" (con su fecha) y "Hecho, pero no publicado". Quita lo que él ya confirmó o contestó.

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
| **v147** | Modo claro y oscuro: cambia solo con el teléfono, o se deja fijo en Más, Apariencia. El oscuro no cambió | Lo pidió para las dos apps | `tema.css`, `tema.js`, `arranque.js` |
| **v148** | En claro, sin la franja de arriba ni la mancha gris junto al menú de abajo. El oscuro no cambió | Mandó una captura: eran tonos diferentes | `tema.css` |
| **v149** | La mancha gris junto al menú de abajo, quitada también en oscuro | La vio en una captura | `tema.css` |
| **v150** | Logo nuevo: una M azul con una palomita blanca adentro. Quiere decir "puedes gastar, tus pagos están cubiertos" | El de antes (signo de $ en verde) le parecía muy simple | `iconos/` (el dibujo está en `logo.svg`; de ahí salen los tres PNG) |
| **v151** | Las ventanas que suben llegan hasta el borde de abajo del iPhone. El botón "Entendido" del aviso de novedades se lee en claro | Mandó una captura: debajo de la ventana quedaba mucho espacio vacío | Al final de `cuentas.css`; `estratega.css` |
| **v152** | Diseño de vidrio (Liquid Glass) en toda la app, claro y oscuro. Avisos de una línea que se abren al tocarlos. Tocar un pago en "Lo que viene" abre todo lo que se puede hacer: pagarlo, cambiarlo de día, saltarlo una vez, editarlo. Las ventanas se cierran deslizando desde cualquier punto, sin botón "Cerrar". Solo tres tamaños de letra en las ventanas. Las deudas tienen lugar en Pagos fijos, Orden | Los avisos eran largos y de tamaños desiguales; no quería subir hasta "Cerrar" con el pulgar; pidió el vidrio en toda la app; una deuda no debe ir antes que la comida | `vidrio.css`, `ventanas.css`, `tocarpago.js`, `deslizar.js`, `avisos.js`, `planeados.js`, `proyeccion.js`, `cubrir.js` |
| **v153** | Las ventanas que suben van pegadas al borde de abajo. Subir de nivel se lee y espera a que cierres la otra ventana. Los campos ya no hacen zoom | Mandó cuatro capturas de la v152 | Final de `vidrio.css` y de `ventanas.css`, `xp.js`, `logros.js` |
| **v154** | Gasté en dos pasos: monto con teclado grande y después la categoría, que al tocarla guarda. El punto se pone solo en todos los montos. Escribir "12,50" en una cuenta ya no se lee como 1,250 | Pidió que fuera más fácil; eligió la 2 de cuatro maquetas. Pidió los decimales en cada monto y que se pongan solos | `gaste.js`, `gaste.css`, `decimales.js`, los campos con `data-plata` |
| **v155** | La renta vencida, movida o pagada en parte se sigue contando. El pago planeado a una deuda no se olvida. Ajustar y adelantar la renta. Al pagarla dice "Renta", no "Pago de deuda" | Preguntó por qué la renta se maneja como deuda y pidió atacar cómo funcionaba; aprobó arreglar las seis fallas | `proyeccion.js`, `pagos.js`, `app.js`, `nav.js`, `deudas.js`, `avisos.js`, `poses.js` |
| **v156** | Puedes gastar no cuenta el cheque hasta anotarlo. Al lado dice lo que debe sin un pago planeado. Futuro dice cuánto suele gastar de más y si su aporte está en $0. Pregunta por la factura pagada a medias, la compra parecida y el gasto planeado que no se hizo. Avisa antes de dejar una cuenta en negativo | Pidió atacar la app y ver dónde podía engañarlo; de ocho puntos dijo "arregla los 8" | `plan.js`, `proyeccion.js`, `pagos.js`, `planeados.js`, `tocarpago.js`, `cuentas.js`, `futuro.js`, `piel.js`, `piel-futuro.js`, `explica.js` |
| **v157** | "¿De dónde sale Puedes gastar?" no enseña "Cómo llegas a ese día" cuando falta anotar el cheque | Se encontró al pasar la v156 a Rinde; dijo "quítalo" | `explica.js` |
| **v158** | "¿Y si gasto…?" contesta mientras escribes. Los demás campos de dinero que esperaban el mismo aviso también quedaron bien | Mandó una captura: puso un monto y no salió nada | `decimales.js`, `ysigasto.js` |
| **v159** | Comisiones fijas por retirar y por pagar la renta, la luz, el internet o el teléfono: se restan en la cuenta, salen puestas al anotar y ya no cuentan como gasto de más | Dijo que se las cobran siempre y que debían estar presupuestadas | `comisiones.js`, `campos.js`, `proyeccion.js`, `app.js`, `nav.js`, `motor.js` |
| **v160** | Cada meta dice si se cumple, qué poner en cada cobro y qué cambiar si no llega. Lo que gasta de más se mide con una semana normal, no con el promedio, y las metas ya lo cuentan. Sin marcos dentro de "Sobre ti" | Quería entrar a una meta y ver si la cumple y cómo; aprobó la maqueta y pidió calcular "con el más realista". Mandó dos capturas de los marcos | `metas-plan.js`, `metas.js`, `motor.js`, `planeados.js`, `estratega.js`, `vidrio.css` |
| **v161** | El bote: lo que sobra de transporte (cada día), súper (al terminar el sábado) y bebidas (presupuesto por semana) se guarda solo. Se abre al llegar a la meta. Romperlo antes sube la meta. Si se pasa, se resta. No cuenta en Futuro ni en Puedes gastar. Es un frasco de cristal en 3D con monedas: se gira, se agita y se rompe | Quería ver cuánto ahorra y gastarlo solo al llegar a la meta. Pidió la penitencia, que restara los días en que se pasa, que empezara un lunes sin contar lo de antes y que ese dinero no contara, porque lo pasa a un ahorro. El presupuesto de bebidas fue idea suya: con paquetes no hay gasto diario que comparar | `bote.js`, `bote-pantalla.js`, `bote3d.js`, `bote.css`, `proyeccion.js`, `cubrir.js`, `campos.js` |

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
- **v161, el bote:** el saldo no se guarda: sale de los movimientos cada vez (`Bote.estado`). Anotar tarde o borrar algo lo corrige solo.
  - `plan.bote.reglas` guarda cada cambio con su día: prender, apagar o cambiar un presupuesto no toca los días que ya cerraron.
  - `proyeccion.js` resta solo lo que sigue en Tengo (`aparte`). Lo que ya pasó a una cuenta de ahorro no está en Tengo: si se resta también, se cuenta dos veces. Por eso "Pasar dinero" pregunta si es del bote.
  - **Al cerrar un día, Puedes gastar no cambia:** lo que se deja de apartar entra al bote. Si tocas esto, corre `p-bote.js`.
  - En un movimiento, `bote` es cuánto es del bote y `paseo` es un viaje que no fue para el trabajo. Ninguno de los dos gasta los presupuestos.
  - Sin presupuesto de bebidas, las bebidas cuentan como antes. Con él, se apartan cada semana y salen del gasto de más.
- **v161, el frasco en 3D:** `bote3d.js` usa WebGL2, sin librerías. Recibe cuántas monedas y las dibuja.
  - La meta son 50 monedas. Hay un solo motor (`Bote.motor()`), que pasa de una ventana a otra (`Bote.monta`). Si el aparato no puede con WebGL2, sale el dibujo plano (`Bote.jarra`).
  - En Hoy va una foto, guardada en `midinero-foto-bote`, sin el prefijo de los datos: no va en copias ni en la sincronización. Así no se enciende el 3D al abrir la app.
  - Si nada se mueve, deja de dibujar. No le pongas una animación constante: gastaría batería.
  - Sobre el frasco el dedo mueve el frasco; fuera de él la ventana se desliza como siempre.
  - `PILA` son monedas ya asentadas. Si cambias los choques, hay que volver a calcularla con `propuestas/bote3d/pila.js` del repositorio privado.
- **v160, metas:** la única cuenta es `Metas.sugeridos`; la usan Hoy, la lista, la meta y "¿Y si gasto…?". Recibe lo que se prueba (`{ id, monto, fecha, precio, gasto }`) y no guarda nada.
  - Cuenta de entrada `Motor.sinEsperar().semana`, que ahora es la mediana de las últimas 4 semanas. Con `gasto: 0` da lo de antes. Las fechas grandes de Tu consejero, Estrategia, siguen sin ese gasto, y el texto lo dice.
  - Cada opción de "Cómo sí puedes" se prueba con la misma cuenta antes de enseñarla. No pongas una sin probarla: al mover la fecha o bajar el precio cambia lo que les toca a las otras metas.
  - Mientras se prueba otro plan no se ofrece aportar.
- **v159, comisiones:** viven en `plan.comisiones`. **Sin ninguna puesta, los números son los de la v158.** Un número se resta; 0 es que no cobran; vacío es que no se sabe: al pagar se pregunta y se recuerda. Ningún monto va en el código: la pantalla propone el que más se repite en su historial.
  - La del cheque lleva `delCheque`. Si el cheque pasa del máximo por retiro, se cobra otra vez (`Comisiones.veces`). Cada parte de un pago dividido lleva la suya.
  - Al guardar, es un gasto aparte (`comision`) unido al pago (`conComision`): se borran y se deshacen juntos.
  - Las de antes se reconocen por el monto y por tener cerca su cheque o su pago (`Comisiones.esperada`). El monto solo no basta: otro cargo del banco cuesta lo mismo que una de ellas.
- **v156, no suponer:** lo que la app no sabe se pregunta, y mientras no conteste se cuenta como pendiente.
  - **Nada de lo que se dice al lado se resta:** las deudas sin plan (`Plan.sinPlan`) y el gasto fuera del plan (`Motor.sinEsperar`) solo se dicen. Así lo aprobó.
  - Las respuestas viven en el movimiento, que ya se sincroniza: `parcial` (falta el resto; `Vencimientos.abonos` las suma) y `noEs` (las facturas que no es). Los pagos de antes de la v156 no llevan marca y siguen como pagados.
  - No se pregunta por el resto si el monto es un estimado ni si es una deuda: lo que no se paga sigue en su saldo.
  - Lo que espera respuesta va primero en "Lo que viene", porque en Hoy solo se ven tres filas.
  - `delCheque` marca la comida y el transporte que paga el cheque que llega. Una línea nueva que salga de ese cheque también lo lleva.
- **v155, renta:** `deudaRenta` guarda todo lo que se debe de renta. `rentaMeses` lo reparte por mes: lo que se debe de los meses con factura nunca pasa del saldo, y si sobra pago baja primero el mes más viejo. `rentaAtrasada` es solo lo de antes; `rentaVencida` suma además el mes que no se pagó (úsala para el día 15). Un mes vencido va en la cuenta; lo atrasado de antes, solo si se planeó pagarlo.
- **v152, vidrio:** `vidrio.css` carga al final y cambia las variables de `tema.css` por versiones translúcidas; se activa con la clase `vidrio` de `<html>`. Si la quitas, vuelve el diseño de antes.
  - Solo lo que flota (menú, Anotar, ventanas) lleva desenfoque. Las tarjetas son translúcidas sobre un fondo fijo, sin desenfoque: con desenfoque en cada una se traba al bajar. No se lo pongas.
  - Con "Reducir transparencia" o "Aumentar contraste" del iPhone, todo es sólido.
  - Un color nuevo va en `tema.css` y se mira si necesita su versión en `vidrio.css`. Mide el contraste de las letras de color en claro.
- **v152, avisos:** cada aviso de `Avisos.calcular` lleva `t` (título corto) y `s` (una línea). `texto` sigue completo porque lo usan Hoy, las notificaciones y el consejero automático. **Un aviso nuevo lleva `t` y `s`.** Las facturas van juntas en un renglón. "Ya lo vi, quitarlo" vuelve a salir si cambia su `firma`. Lo urgente no se puede quitar.
- **v154, Gasté:** `gaste.js` es solo la pantalla. Lo escrito vive en los campos de siempre de `nav.js` (`hoja-monto`, `hoja-nota`…), que quedan ocultos, y se guarda con `Nav.guardarHoja`. No los borres: los usan "Volver", Deshacer y el consejero. Me pagaron, Deuda y Emergencias siguen con la ventana de `nav.js`. Editar un gasto sale en un solo paso.
  - Las categorías van por uso, contado hasta el fin del mes pasado: no cambian de sitio a mitad de mes. "Por el monto, parece" sale si ese monto exacto ya se repitió.
- **v154, decimales:** un campo nuevo de dinero lleva `data-plata type="text" inputmode="numeric"`, y nunca `type="number"`. Horas, días y porcentajes no lo llevan. Pruébalo **escribiendo tecla por tecla un monto con ceros** (20000 debe dar 200.00): hay pantallas que vuelven a escribir el campo mientras se teclea.
- **v152, tocar un pago:** las filas guardan sus botones de antes, ocultos; la ventana los lee y los muestra. Si agregas una acción a un pago, ponla en su fila y sale sola.
- **v152, cerrar deslizando:** solo baja si la ventana ya está arriba del todo; si no, es desplazar. Si había algo escrito, sale "Volver". En computadora sigue "Cerrar". El botón existe oculto para VoiceOver y teclado: no lo borres.
- **v147, claro y oscuro:** los colores están todos en `tema.css`, cada uno en una variable con su valor oscuro y su valor claro. La letra dice para qué es: `--f` fondo, `--t` texto, `--b` borde, `--s` letra sobre un botón de color. **No escribas colores fijos en otro archivo:** en el otro modo no se leerían. `arranque.js` pone la clase `claro` antes de dibujar, para que no haya destello; `tema.js` la cambia. La elección es de cada aparato (`apariencia`): no se sincroniza ni va en el respaldo. En claro, el iPhone escribe solo la hora y la batería en negro (visto en una captura suya): no pongas nada detrás. No cambies el tipo de barra de estado: mueve toda la pantalla. **Toda pantalla nueva se mira en los dos modos**, también con dinero faltando. `tema.js` es idéntico en las dos apps.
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

Para el bote (v161) pidió monedas en vez de líquido, cristal con reflejos "como de verdad" pero no realista, y que monedas y vidrio caigan con peso. Las cicatrices doradas quedan tras romperlo.

El morado de la primera maqueta se cambió por **azul** porque él lo pidió. El personaje lo representa a él; no se copió el de la referencia.

En la v152 pidió **Liquid Glass** de Apple en toda la app. Es una imitación: en una app web no se puede usar el material de verdad. Se conservó todo lo demás: azul, personaje, orden y colores del dinero.

### Colores
Estos son los del modo oscuro. En claro: fondo `#f2f2f5`, tarjeta blanca, texto `#131316`, y verde, amarillo y rojo más oscuros para que se lean (`tema.css`).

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
- Ventanas: 28 px para el título, 17 para lo principal y 14 para lo demás. Él pidió solo tres tamaños, con jerarquía y sin espacios vacíos.
- Una ventana que sube no lleva botón "Cerrar": se desliza. Va pegada a los lados y al borde de abajo; no flota.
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

### Logo
- Escogió la **M con la palomita** (v150) entre nueve. Le gustan los de Claude, Uber, Lyft, McDonald's y Apple: una sola figura grande, plana, de dos o tres colores.
- **Descartó:** la moneda con gorro y su personaje en píxeles, y los de volumen con brillo ("no me gusta nada"). No uses el signo de $.
- El iPhone no cambia el ícono de una app ya agregada al inicio: hay que agregarla otra vez. El ícono nuevo guarda sus datos aparte y empieza vacío; los trae la sincronización. **Nunca le pidas borrar el viejo antes de comprobar que el nuevo tiene todo.**

### Personaje
- `poses.js` elige la pose: primero algo bueno que acaba de pasar, luego lo urgente, luego el día y al final cómo está el dinero.
- Las imágenes bajan del repositorio privado al sincronizar y se quedan en el aparato. Sin conexión configurada, la app funciona igual, sin personaje.
- Sin decidir: cuándo salen las poses "serio" y "trofeo", y si "bastante" empieza en $100.

## Cómo probar
Siempre con una copia de los datos y fuera de este repositorio. La app de prueba no se conecta a nada si no le pones la llave de sincronizar.

**1. Abrirla con sus datos.** Necesitas los dos repositorios, uno al lado del otro. Guarda esto como `abrir.js` en tu carpeta temporal y cambia lo que quieras mirar:

```js
const { chromium } = require("playwright"), fs = require("fs");
const APP = process.env.APP || "/home/user/mi-dinero", DATOS = "/home/user/mi-dinero-datos/datos.json";
(async () => {
  const s = JSON.parse(fs.readFileSync(DATOS)), c = {};
  for (const [k, v] of Object.entries(s.listas)) c[k] = v;
  for (const [k, v] of Object.entries(s.valores)) c[k] = v && "valor" in v ? v.valor : v;
  for (const [k, v] of Object.entries(s.mapas)) c[k] = v;
  const b = await chromium.launch();
  for (const ancho of [320, 390, 1280]) {
    const x = await b.newContext({ viewport: { width: ancho, height: 844 }, timezoneId: "America/New_York", locale: "es-US" }), p = await x.newPage();
    p.on("pageerror", e => console.log("ERROR", ancho, e.message));
    await p.addInitScript(c => {
      if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear();
      for (const k in c) localStorage.setItem("midinero:" + k, JSON.stringify(c[k]));
      localStorage.setItem("midinero:formato", "4");
      localStorage.setItem("midinero:config", JSON.stringify({ primerUso: false, ultimoRespaldo: new Date().toISOString() }));
    }, c);
    await p.goto("file://" + APP + "/index.html"); await p.waitForTimeout(600);
    for (const v of ["inicio", "futuro", "deudas", "plan", "consejero"]) {
      await p.evaluate(v => Nav.ir(v), v); await p.waitForTimeout(400);
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) console.log("SE SALE DEL ANCHO", ancho, v);
      await p.screenshot({ path: `${__dirname}/${v}-${ancho}.png` });
    }
  }
  await b.close();
})();
```

```bash
NODE_PATH=$(npm root -g) node abrir.js
```

Las capturas llevan datos suyos: no salen de tu carpeta temporal.

**2. Comparar con la versión anterior.** Saca la versión vieja con `git archive origin/main | tar x -C CARPETA`, ábrela con `APP=CARPETA` y compara los números de cada pantalla. Si no ibas a cambiar una cuenta, no debe cambiar ninguno. Usa la misma fecha en las dos (`p.clock.setFixedTime`).

**3. Correr las pruebas guardadas** (`mi-dinero-datos/pruebas`, ver su `README.md`). Varias son viejas y buscan pantallas que ya cambiaron. En la v161 dan esto; **solo importa lo que empeore**:

| Prueba | Pasa | Prueba | Pasa |
|---|---|---|---|
| `a-registro` | 35 de 38 | `i-auditoria` | 18 de 19 |
| `b-pantallas` | 54 de 58 | `j-archivos` | 8 de 10 |
| `c-datos` | 34 de 38 | `l-candado` | 22 de 24 |
| `d-plataforma` | 24 de 24 | `m-registro` | 37 de 38 |
| `e-solover` | 10 de 10 | `n-conciliacion` | 17 de 20 |
| `f-pagosfijos` | 65 de 65 | `o-facturas` | 17 de 17 |
| `p-gaste` | 16 de 16 | `p-renta` | 14 de 14 |
| `p-ocho` | 46 de 46 | `p-campos` | 18 de 18 |
| `p-comisiones` | 41 de 41 | `p-metas` | 26 de 26 |
| `p-bote` | 66 bien, 0 mal | `p-bote3d` | 10 bien, 0 mal |

- No corras más de cinco a la vez: con más, se caen por falta de tiempo y parece un error.
- `g-v48`, `j-patrones` y `k-grupo1` se caen antes de terminar, igual que en la v141.
- Las dos fallas de `j-archivos` no afectan la app: busca el número de versión en `app.js` y desde la v143 está en `version.js`, y el comentario "Orden" de `index.html` quedó atrasado.
- `todo.sh` compara con fotos de la v104, anteriores al diseño negro: las diferencias de pantalla no significan nada.

**4. Probar una actualización** con Playwright: usa `serviceWorkers: "block"`, porque con él activo la segunda apertura se cuelga. Es del programa de pruebas, no de la app.

**5. El consejero automático:** corre `node consejero/analizar.js /home/user/mi-dinero-datos/datos.json salida.json` con la salida en tu carpeta temporal. Debe terminar sin error.

## Cómo sacar una versión
1. Trabaja en tu rama, creada desde `origin/main`.
2. Sube el número en `VERSION_APP` (`version.js`) y en `CACHE` (`sw.js`): debe ser el mismo, o el teléfono se queda con archivos viejos. En `NOVEDADES` (`version.js`) escribe de 1 a 3 renglones cortos de lo que él va a notar. **Un arreglo se dice en una frase, sin detalle:** "Se corrigió un error visual." Lo pidió el dueño: explicar qué se movió y por qué es demasiado para quien usa la app. El detalle va aquí, no en el aviso. Hoy enseña hasta 4 renglones, los más nuevos primero.
3. Si agregas un archivo, ponlo en `index.html` y en `ARCHIVOS` de `sw.js`. Respeta el orden de los `<script>`, porque comparten nombres globales.
4. Prueba (ver "Cómo probar") y mira tú las capturas.
5. Agrega tu resumen a este archivo (ver "Cada sesión continúa este archivo").
6. Guarda el cambio en tu rama y súbela. **Pide permiso para pasarlo a `main`**, salvo que en ese mismo pedido ya haya dicho que lo publiques.
7. Con su permiso, guarda primero el punto de retorno (`VIEJA` es la versión que está publicada):

```bash
git fetch origin main && git push origin FETCH_HEAD:refs/heads/respaldo/vVIEJA
```

8. Publica. Si lo rechaza, no lo fuerces: `main` tiene algo que tu rama no. Tráelo a tu rama, vuelve a probar y repite.

```bash
git push origin HEAD:main
```

9. Espera 1 o 2 minutos y comprueba que ya salió tu número:

```bash
curl -s "https://bysleyer.github.io/mi-dinero/sw.js?$RANDOM" | grep "CACHE ="
```

10. Compara lo publicado con lo tuyo. No debe imprimir nada:

```bash
for f in $(git ls-files | grep -v "^\.\|^servidor\|^consejero/"); do curl -s "https://bysleyer.github.io/mi-dinero/$f?$RANDOM" | cmp -s - "$f" || echo "DISTINTO $f"; done
```

11. Dile qué cambió y qué debe mirar en su iPhone. El teléfono toma la versión nueva al abrir la app con internet; si no la ve, que la cierre del todo y la abra otra vez.

**Si una versión sale mal:** no bajes el número. Trae los archivos de la versión buena, sube a un número nuevo en `version.js` y `sw.js`, prueba y publica igual que arriba. Este comando deja la app como estaba y conserva este archivo:

```bash
git restore --source origin/respaldo/vNNN --staged --worktree . && git restore --source HEAD --staged --worktree CLAUDE.md
```

Sus datos no se tocan con eso. Si lo dañado fueran los datos, están las 3 copias en Más, Respaldo, Copias automáticas.

**El servidor de avisos va aparte.** `servidor/avisos.js` corre en Cloudflare con el nombre `avisos` y lo usan las dos apps. Pasarlo a `main` no lo actualiza: se sube con el conector de Cloudflare. El que corre allá anota además la respuesta de Apple al mandar un aviso; esas líneas están en la rama `claude/funny-heisenberg-hueq0b` y no en `main`. Si vas a cambiarlo, parte de esa rama. Mira también que `ORIGENES` siga teniendo la dirección de la app.

## Hecho, pero no publicado
La **v136** está en el historial (`01f469d`) y se deshizo antes de publicarse. Era para dos cosas:
- **Sobres semanales en "Se repiten":** no los pidió. No los pongas.
- **Promedio de gastos sin compras únicas:** ya se publicó en la v142.
