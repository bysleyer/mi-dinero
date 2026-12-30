/*
 * VERSIÓN: el número de la app, qué cambió en cada una y las copias automáticas.
 * Va antes de almacen.js: al llegar una versión nueva, la copia se hace antes de que nada toque los datos.
 *
 * Al sacar una versión: sube "numero" (y CACHE en sw.js, el mismo) y escribe en NOVEDADES de 1 a 3 renglones cortos,
 * en palabras sencillas. Si no hay nada que el dueño vaya a notar, no pongas nada: no sale el aviso.
 */
const VERSION_APP = { numero: 145, fecha: "30 dic 2026" };

const NOVEDADES = {
  145: ["Ahora puedes programar aportes: elige cuánto guardar y cada cuándo, y la app te lo recuerda. Está en Más, Pagos y emergencias, Emergencias.", "Los aportes se restan en Futuro y en Puedes gastar, solo si te caben."],
  144: ["Algunos nombres cambiaron. Plan y sobres es Pagos y emergencias. Datos fijos es Cobro y presupuesto. La Oficina es Sobre ti.", "Registrar ahora es Anotar, y el colchón es Emergencias. Todo hace lo mismo que antes."],
  143: ["Si algo sale mal con una actualización, puedes volver a tus datos de antes. Está en Más, Respaldo, Copias automáticas."]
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
      l = Object.keys(NOVEDADES).map(Number).filter(n => n > v.desde && n <= VERSION_APP.numero).sort((a, b) => b - a).flatMap(n => NOVEDADES[n]).slice(0, 3);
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
