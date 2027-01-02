/*
 * ORDENAR HOY (v131)
 * Las tarjetas de Hoy se ponen en el orden que tú quieras con flechas. Tengo, Libre y Para después siempre van arriba.
 * El orden se guarda solo en este aparato ("ordenHoy": lista de claves); no cambia ninguna cuenta.
 */
const OrdenHoy = {
  NORMAL: ["bote", "pagos", "movimientos", "cierre"],
  TARJETAS: {
    bote: { id: "bote", nombre: "Tu bote" },
    pagos: { id: "inicio-pagos", nombre: "Lo que viene" },
    movimientos: { id: "inicio-movimientos", nombre: "Últimos movimientos" },
    cierre: { id: "inicio-cierre", nombre: "Cierre de la semana", nota: "Sale de lunes a miércoles" }
  },

  // Lo guardado, sin claves desconocidas y con las que falten al final (por si un día hay más tarjetas)
  leer() {
    const o = Almacen.leer("ordenHoy");
    const validas = Array.isArray(o) ? o.filter((k, i) => this.NORMAL.includes(k) && o.indexOf(k) === i) : [];
    return [...(validas.includes("bote") ? [] : ["bote"]), ...validas, ...this.NORMAL.filter(k => k !== "bote" && !validas.includes(k))];
  },

  poner() {
    $("inicio-semana").after(...this.leer().map(k => $(this.TARJETAS[k].id)));
  },

  mover(clave, paso) {
    const o = this.leer(), i = o.indexOf(clave), j = i + paso;
    if (i < 0 || j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    this.guardar(o);
    const b = $("orden-hoy").querySelector(`[data-orden="${clave}"][data-paso="${paso}"]:not(:disabled)`) || $("orden-hoy").querySelector(`[data-orden="${clave}"]:not(:disabled)`);
    if (b) b.focus();
  },

  guardar(orden) {
    if (Almacen.guardar("ordenHoy", orden) === false) Pantalla.aviso("No se pudo guardar en este dispositivo.");
    this.poner();
    this.mostrar();
  },

  mostrar() {
    const o = this.leer();
    $("orden-hoy").innerHTML = `<h2>Ordenar Hoy</h2>
      <ul>${o.map((k, i) => { const t = this.TARJETAS[k]; return `<li><span>${t.nombre}${t.nota ? `<small>${t.nota}</small>` : ""}</span>
        <button type="button" data-orden="${k}" data-paso="-1" aria-label="Subir ${t.nombre}" ${i ? "" : "disabled"}>↑</button>
        <button type="button" data-orden="${k}" data-paso="1" aria-label="Bajar ${t.nombre}" ${i < o.length - 1 ? "" : "disabled"}>↓</button></li>`; }).join("")}</ul>
      <button type="button" class="boton-grande guardar" data-orden-listo>Listo</button>
      <button type="button" class="enlace" data-orden-normal>Volver al orden normal</button>`;
  },

  abrir() {
    document.body.classList.add("ordenando-hoy");
    $("orden-hoy").hidden = false;
    this.mostrar();
    window.scrollTo(0, 0);
  },

  cerrar() {
    document.body.classList.remove("ordenando-hoy");
    $("orden-hoy").hidden = true;
  },

  iniciar() {
    this.poner();
    $("ordenar-hoy").addEventListener("click", () => this.abrir());
    $("orden-hoy").addEventListener("click", e => {
      const b = e.target.closest("[data-orden]"); if (b) return this.mover(b.dataset.orden, Number(b.dataset.paso));
      if (e.target.closest("[data-orden-normal]")) return this.guardar([...this.NORMAL]);
      if (e.target.closest("[data-orden-listo]")) { this.cerrar(); window.scrollTo(0, 0); }
    });
  }
};

OrdenHoy.iniciar();
