/*
 * VERSIÓN: el número de la app, qué cambió en cada una y las copias automáticas.
 * Va antes de almacen.js: al llegar una versión nueva, la copia se hace antes de que nada toque los datos.
 *
 * Al sacar una versión: sube "numero" (y CACHE en sw.js, el mismo) y escribe en NOVEDADES de 1 a 3 renglones cortos,
 * en palabras sencillas. Si solo se arregló cómo se ve algo: "Se corrigió un error visual.", sin explicar cuál. Si no hay nada que el dueño vaya a notar, no pongas nada: no sale el aviso.
 */
const VERSION_APP = { numero: 161, fecha: "2 ene 2027" };

const NOVEDADES = {
  161: ["Tu bote: lo que te sobre de transporte, súper y bebidas se guarda solo desde el lunes 4. Es de cristal, con monedas: gíralo y agítalo. Al llegar a la meta lo puedes gastar.", "Las bebidas pueden tener su presupuesto por semana. Está dentro del bote.", "El súper que no has comprado ya no cuenta como dinero libre."],
  160: ["Entra a una meta y mira si la vas a cumplir, cuánto poner en cada cobro y qué cambiar si no llegas."],
  159: ["La app ya puede restar sola las comisiones que siempre te cobran por retirar o por pagar. Ponlas en Más, Cobro y presupuesto, Comisiones."],
  158: ["Se corrigió un error: ¿Y si gasto…? ya contesta mientras escribes."],
  157: ["Se quitó un texto que sobraba en la explicación de Puedes gastar."],
  156: ["Puedes gastar ya no cuenta un cheque hasta que lo anotes.", "Si pagas solo una parte de una factura, o no hiciste algo que planeaste, la app te pregunta qué pasó.", "Te avisa antes de dejar una cuenta en negativo."],
  155: ["Si no pagas la renta a tiempo, o pagas solo una parte, la app sigue contando lo que falta.", "Un pago que planeaste a una deuda sigue pendiente hasta que lo pagues o lo quites.", "Ya puedes pagar la renta por adelantado."],
  154: ["Anotar un gasto es más fácil: escribe el monto, sigue y toca la categoría. Al tocarla se guarda.", "En todos los montos el punto se pone solo: 997 es $9.97 y 20000 es $200.00."],
  153: ["Se corrigieron errores visuales en las ventanas que suben."],
  152: ["Diseño nuevo de vidrio en toda la app.", "Toca un pago en Lo que viene para moverlo de día, saltarlo o pagarlo. Las ventanas se cierran deslizando hacia abajo.", "Las deudas ya tienen su lugar en Pagos fijos, Orden."],
  151: ["Se corrigió un error visual."],
  147: ["Ahora hay modo claro y oscuro. Cambia solo, según el modo de tu teléfono. Si prefieres uno fijo, está en Más, Apariencia."],
  146: ["Notificaciones está ordenado en cinco partes que se abren al tocarlas. Lo que tenías elegido sigue igual."],
  145: ["Puedes programar aportes: cuánto guardar y cada cuándo. Está en Más, Pagos y emergencias, Emergencias."],
  144: ["Nombres nuevos: Pagos y emergencias (Plan y sobres), Cobro y presupuesto (Datos fijos), Sobre ti (Oficina), Emergencias (Colchón) y Anotar (Registrar)."],
  143: ["Si una actualización sale mal, puedes volver a tus datos de antes. Está en Más, Respaldo, Copias automáticas."]
};

const Version = {
  // "30 dic, 1:05 pm"
  cuando(iso) { const f = new Date(iso); return `${f.getDate()} ${["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][f.getMonth()]}, ${f.getHours() % 12 || 12}:${String(f.getMinutes()).padStart(2, "0")} ${f.getHours() < 12 ? "am" : "pm"}`; },
  cuantos(c) { try { return JSON.parse(c.claves.movimientos || "[]").filter(m => m && !m.borrado).length; } catch (e) { return 0; } },

  // ---------- Aviso en Hoy, una sola vez ----------
  aviso() {
    const v = Almacen.leerMapa("versionApp"), caja = $("novedades"); if (!caja) return;
    let titulo = "", l = [], pie = "";
    if (v.vuelta) { titulo = "Listo, volviste a la copia"; l = [`Tus datos están como el ${this.cuando(v.vuelta)}.`]; pie = "Lo que tenías antes de volver también quedó en Copias automáticas."; }
    else if (v.desde !== undefined) {
      l = Object.keys(NOVEDADES).map(Number).filter(n => n > v.desde && n <= VERSION_APP.numero).sort((a, b) => b - a).flatMap(n => NOVEDADES[n]).slice(0, 4);
      titulo = "Mi dinero se actualizó"; if (v.copia) pie = "Antes de actualizar guardé una copia de tus datos.";
    }
    caja.hidden = !l.length;
    caja.innerHTML = l.length ? `<h2>${titulo}</h2><ul>${l.map(x => `<li>${escapar(x)}</li>`).join("")}</ul>${pie ? `<p>${pie}</p>` : ""}<button type="button" class="es-bot sec">Entendido</button>` : "";
  },

  // ---------- Copias en Respaldo ----------
  dibujar() {
    const l = Almacen.leerLista("copias"); $("copias-cuenta").textContent = l.length || "Ninguna";
    $("copias-lista").innerHTML = l.length ? l.map((c, i) => { const n = this.cuantos(c);
      return `<div class="fila-papelera"><span><b>${escapar(this.cuando(c.cuando))}</b><small>${c.tipo === "vuelta" ? "Antes de volver a otra copia" : `Antes de la versión ${Number(c.version)}`}</small><small>${n} ${n === 1 ? "movimiento" : "movimientos"}</small></span><button type="button" class="boton-chico" data-copia="${i}" aria-label="Volver a la copia del ${escapar(this.cuando(c.cuando))}">Volver</button></div>`; }).join("")
      : '<p class="nota-sobre">Todavía no hay. La primera se guarda cuando la app se actualice.</p>';
    $("copias-error").textContent = "";
  },

  async volver(i) {
    const c = Almacen.leerLista("copias")[i]; if (!c) return;
    const si = await preguntar({ titulo: "¿Volver a esta copia?", filas: [["Es del", this.cuando(c.cuando)], ["Movimientos en la copia", String(this.cuantos(c))], ["Movimientos ahora", String(Almacen.leerMovimientos().length)]],
      nota: `Todo queda como ese día. Lo que anotaste o cambiaste después ya no se verá${Sync.activo() ? ", tampoco en tus otros aparatos" : ""}. Antes guardo lo de ahora, por si te arrepientes.` }, "Volver a la copia", "Cancelar");
    if (!si) return;
    if (!Almacen.volverACopia(c)) { $("copias-error").textContent = "No se pudo. No hay espacio en este teléfono y tus datos no cambiaron."; return; }
    scrollTo(0, 0); location.reload(); // arriba, donde sale el aviso
  },

  iniciar() {
    if (typeof Datos === "undefined" || !Datos.actual) return;
    this.aviso();
    $("novedades").addEventListener("click", e => { if (e.target.closest("button")) { Almacen.guardar("versionApp", { n: VERSION_APP.numero }); $("novedades").hidden = true; } });
    $("copias-lista").addEventListener("click", e => { const b = e.target.closest("[data-copia]"); if (b) this.volver(Number(b.dataset.copia)); });
    this.dibujar();
  }
};
document.addEventListener("DOMContentLoaded", () => { try { Version.iniciar(); } catch (e) { console.error(e); } });
