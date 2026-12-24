/*
 * METAS (v128; flecha en Lo que viene v129): un gasto planeado que se junta con aportes en cada cobro. Idea del dueño (24 dic 2026).
 * Reglas:
 *  - Primero lo esencial: un aporte sugerido nunca usa dinero que la cuenta necesita para un pago (renta, servicios, comida…):
 *    su tope es lo libre de ese cobro (lo más bajo de ahí en adelante), igual que el reparto de deudas de proyeccion.js.
 *  - La meta no aparta nada por su cuenta: lo sugerido es solo una sugerencia. Libre solo baja cuando él anota un aporte.
 *  - Aportes parejos: lo que falta se reparte entre los cobros que quedan; si un cobro no da (la semana de la renta),
 *    aporta menos y los siguientes lo reponen. Si aporta menos (u "Esta vez no"), lo que falte se vuelve a repartir.
 *  - Lo aportado queda apartado, como un sobre: proyeccion.js lo resta desde hoy (Metas.apartados) hasta que lo compra.
 *  - El aporte que toca sale en "Lo que viene" como un pago más; el día de la meta sale "lo juntado" con "Ya lo compré".
 * Se guarda como un gasto planeado con meta: { hechos: { AAAA-MM-DD: monto } } (sin fechas elegidas: no se cuenta como gasto).
 * Salió de la maqueta propuestas/ysigasto (maqueta 3) del repositorio privado; el HTML y los estilos son los mismos.
 */
const Metas = {
  actual: null,
  origen: "pantalla-planeados",

  // ---------- La cuenta ----------
  minDesde(pr) {
    const fechas = Object.keys(pr.porDia).sort(), min = {};
    let m = Infinity;
    for (let i = fechas.length - 1; i >= 0; i--) { m = Math.min(m, pr.porDia[fechas[i]].saldoFin); min[fechas[i]] = m; }
    return min;
  },

  // pr: la cuenta SIN esta meta. hechos: { fecha: monto } aportes ya hechos (0 si dijo que esta vez no).
  plan({ pr, monto, fecha, hechos = {} }) {
    const min = this.minDesde(pr), hoyC = hoy();
    const cobros = [hoyC, ...pr.cheques.filter(c => c > hoyC && c <= fecha)].filter(f => min[f] !== undefined);
    // Lo aportado antes de hoy ya está apartado (se cuenta como llevado)
    const previo = redondear(Object.entries(hechos).filter(([f]) => f < hoyC).reduce((s, [, v]) => s + Number(v), 0));
    let llevas = previo;
    const pasos = cobros.map((f, i) => {
      const resta = redondear(monto - llevas);
      const tope = Math.max(0, redondear(min[f] - llevas));
      const quedan = cobros.length - i;
      let aporte, hecho = false;
      if (hechos[f] !== undefined) { aporte = Math.min(Number(hechos[f]), resta); hecho = true; }
      else {
        const parejo = resta / quedan;
        aporte = Math.min(resta, tope, i === cobros.length - 1 ? resta : Math.ceil(parejo)); // redondeado a dólares, el último exacto
        aporte = Math.max(0, redondear(aporte));
      }
      llevas = redondear(llevas + aporte);
      return { fecha: f, hoy: f === hoyC, aporte, tope, llevas, hecho, libreDespues: redondear(min[f] - llevas) };
    });
    const falta = redondear(Math.max(0, monto - llevas));
    // Si no se junta a tiempo: con los cobros que siguen (dando lo libre) ¿cuándo se completa?
    let logra = falta < 0.005 ? (pasos.filter(p => p.aporte > 0.005).slice(-1)[0] || {}).fecha || hoyC : null;
    if (!logra) {
      let lleva = llevas;
      for (const c of pr.cheques.filter(c => c > fecha && min[c] !== undefined)) {
        lleva = Math.max(lleva, Math.min(monto, redondear(min[c])));
        if (lleva >= monto - 0.005) { logra = c; break; }
      }
    }
    return { pasos, llevas, previo, falta, logra, monto, fecha, siguiente: pasos.find(p => !p.hecho && p.aporte > 0.005) || null };
  },

  leer(id) { return Almacen.leerPlaneados().find(g => g.id === id); },
  esMeta(g) { return !!(g && g.meta); },
  aportado(g) { return redondear(Object.values((g.meta || {}).hechos || {}).reduce((s, v) => s + Number(v), 0)); },
  // La cuenta sin esta meta (Planeados.motor ya excluye el gasto planeado, y con él lo que tiene apartado)
  calcular(g) {
    const m = Planeados.motor(g);
    return this.plan({ pr: m.pr, monto: g.monto, fecha: g.fechaLimite, hechos: (g.meta || {}).hechos || {} });
  },

  // Lo apartado de cada meta que sigue viva, para proyeccion.js (se resta desde hoy: es dinero que ya no está libre)
  apartados(excluirPlaneado = null) {
    const fuera = [].concat(excluirPlaneado || []);
    let lista = [];
    try { lista = Almacen.leerPlaneados(); } catch (e) { return []; }
    return lista.filter(g => this.esMeta(g) && !fuera.includes(g.id) && !Planeados.comprado(g))
      .map(g => ({ id: g.id, nombre: g.nombre, monto: this.aportado(g) })).filter(a => a.monto > 0.005);
  },

  crear({ nombre, monto, fecha }) {
    const g = Almacen.guardarPlaneado({ nombre, monto, fechaLimite: fecha, categoria: "Otros", tipo: "necesito", enPartes: false, partes: 1, meta: { hechos: {} } });
    return g.id;
  },

  // ---------- Pantalla de la meta ----------
  abrir(id, origen) {
    this.actual = id; this.origen = origen || (typeof Nav !== "undefined" ? Nav.visible() : "pantalla-planeados");
    document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; });
    $("pantalla-meta").hidden = false; window.scrollTo(0, 0);
    this.mostrar();
    if (typeof Nav !== "undefined" && Nav.marcar) Nav.marcar();
  },
  cerrar() {
    $("pantalla-meta").hidden = true;
    if (this.origen === "pantalla-planeados") return Planeados.abrirLista();
    $(this.origen || "pantalla-inicio").hidden = false;
    window.dispatchEvent(new Event("movimientos-cambiaron"));
  },
  mostrar() {
    const caja = $("pantalla-meta");
    if (!caja || caja.hidden) return;
    const g = this.leer(this.actual);
    if (!g) return this.cerrar();
    const p = this.calcular(g), dc = f => Futuro.diaCorto(f), may = s => s.replace(/^./, x => x.toUpperCase());
    const hechoTotal = this.aportado(g);
    const pct = n => Math.min(100, 100 * n / g.monto).toFixed(1);
    const sig = p.siguiente;
    const estado = p.falta > 0.005
      ? `<p class="mt-estado rojo">Para el ${dc(g.fechaLimite)} te faltarían ${dinero(p.falta)}.${p.logra ? ` Lo completarías el ${dc(p.logra)}.` : ""}</p>`
      : `<p class="mt-estado">Lo juntas completo el ${dc(p.logra)}, sin tocar tus pagos.</p>`;
    const filas = p.pasos.map(x => `<li class="mt-paso${x.hecho ? " hecho" : ""}${sig && x.fecha === sig.fecha ? " sig" : ""}">
          <span class="mt-p-dia">${x.hoy ? "Hoy" : may(dc(x.fecha))}${x.hoy ? "" : ' <span class="ysg-cobro">cobro</span>'}</span>
          <span class="mt-p-aporte">${x.hecho ? (x.aporte > 0.005 ? "✓ " + dineroCorto(x.aporte) : "Esta vez no") : x.aporte > 0.005 ? dineroCorto(x.aporte) : "$0"}</span>
          <span class="mt-p-nota">${x.aporte < 0.005 && !x.hecho ? "Ese cobro no da: va a tus pagos" : x.hecho ? "Aportado" : `Te quedarían libres ${dinero(x.libreDespues)}`}</span>
        </li>`).join("");
    caja.innerHTML = `
        <button id="mt-volver" class="volver">← Volver</button>
        <p class="ceja">Meta · para el ${dc(g.fechaLimite)}</p>
        <h1>${escapar(g.nombre)}</h1>
        <section class="tarjeta mt-progreso">
          <p class="mt-lleva"><b>${dineroCorto(hechoTotal)}</b> de ${dineroCorto(g.monto)}</p>
          <div class="ysg-j-barra"><div class="ysg-j-llega ${p.falta > 0.005 ? "corto" : ""}" style="width:${pct(p.llevas)}%"></div><div class="ysg-j-ya" style="width:${pct(hechoTotal)}%"></div></div>
          ${estado}
        </section>
        ${sig ? `<section class="tarjeta mt-aportar" id="mt-aportar">
          <p class="ysg-v-dia">${sig.hoy ? "Hoy" : may(dc(sig.fecha)) + " · día de cobro"}</p>
          <p class="mt-a-titulo">Aporta ${dineroCorto(sig.aporte)}</p>
          <p class="ysg-nota">Tus pagos ya están cubiertos. Si lo aportas, te quedan ${dinero(sig.libreDespues)} libres esa semana.</p>
          <div class="mt-a-botones">
            <button class="boton-grande deuda" data-mt-aporte="${sig.aporte}">Aporté ${dineroCorto(sig.aporte)}</button>
            <div class="mt-a-otra"><label class="ysg-monto chico"><span>$</span><input id="mt-otra" type="number" inputmode="decimal" min="0" step="1" placeholder="Otra cantidad"></label>
              <button class="boton-mediano" data-mt-otra>Aporté esto</button></div>
            <button class="enlace" data-mt-aporte="0">Esta vez no puedo</button>
          </div>
        </section>` : ""}
        <section class="tarjeta">
          <h2>Tus aportes</h2>
          <ul class="mt-pasos">${filas}</ul>
          <p class="ysg-nota">Lo sugerido nunca toca tus pagos. Tu Libre solo baja cuando anotas un aporte.</p>
        </section>`;
  },

  aportar(monto) {
    if (typeof Sync !== "undefined" && Sync.soloVer && Sync.soloVer()) return Pantalla.aviso("En Solo ver no se guardan cambios");
    const g = this.leer(this.actual), p = this.calcular(g);
    if (!p.siguiente) return;
    const hechos = { ...(g.meta.hechos || {}), [p.siguiente.fecha]: redondear(Math.max(0, monto)) };
    Almacen.guardarPlaneado({ id: g.id, meta: { ...g.meta, hechos } });
    Planeados.alCambiar(monto > 0.005 ? `Aporte de ${dinero(monto)} anotado` : "Listo: lo que falta se repartió en los otros cobros");
    this.mostrar();
  },

  // ---------- "¿Y si gasto…?" → "Planearlo para el …": el formulario crea la meta ----------
  pendiente: null, // { fecha, monto } cuando el formulario se abrió desde "¿Y si gasto…?"
  guardarDesdeFormulario(mostrarError) {
    const plan = this.pendiente;
    this.pendiente = null;
    const nombre = $("f-nombre").value.trim(), monto = redondear(Number($("f-monto").value)), fecha = $("f-fecha").value || plan.fecha;
    if (!nombre) { this.pendiente = plan; return mostrarError("Escribe el nombre."); }
    if (!(monto > 0)) { this.pendiente = plan; return mostrarError("El monto debe ser mayor que 0."); }
    if (fecha < hoy()) { this.pendiente = plan; return mostrarError("Esa fecha ya pasó. Elige hoy o un día que viene."); }
    const id = this.crear({ nombre, monto, fecha });
    cerrarFormulario();
    this.abrir(id, "pantalla-planeados");
    Planeados.alCambiar("Meta creada: tus aportes ya salen en Lo que viene");
  },

  // ---------- Lo que viene (Inicio): el aporte que toca y, el día de la meta, lo juntado ----------
  enLoQueViene(venc) {
    const lista = $("proximos-pagos");
    if (!lista) return;
    // Al abrir la app, "Lo que viene" se dibuja antes de que cargue futuro.js (la cuenta de la meta lo necesita): se vuelve a dibujar al terminar
    if (typeof Futuro === "undefined") { if (!this._esperando) { this._esperando = true; window.addEventListener("load", () => venc.mostrar(), { once: true }); } return; }
    const hasta = Jornadas.sumarDias(hoy(), venc.DIAS_ADELANTE);
    const filas = [];
    Almacen.leerPlaneados().filter(g => this.esMeta(g) && !Planeados.comprado(g)).forEach(g => {
      const p = this.calcular(g), s = p.siguiente;
      if (s && s.fecha <= hasta) {
        const con = p.pasos.filter(x => x.aporte > 0.005), dias = venc.diasHasta(s.fecha);
        filas.push({ fecha: s.fecha, html: `<li class="pago-fila mt-fila ${dias <= 3 ? "amarillo" : ""}">
            <div class="mov-info">
              <div class="mov-tipo">Aporte para ${escapar(g.nombre)} <span class="marca-meta">meta</span></div>
              <div class="mov-detalle">${venc.cuandoCorto(s.fecha, dias).replace("Vence", "Toca")} · ${con.indexOf(s) + 1} de ${con.length}</div>
            </div>
            <div class="pago-lado"><span class="mov-monto">${dineroCorto(s.aporte)}</span>
              <svg class="pago-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
              <button class="boton-chico lleno" data-meta-abrir="${g.id}">Aportar</button></div>
          </li>` });
      }
      const juntado = this.aportado(g);
      if (juntado > 0.005 && g.fechaLimite <= hasta) {
        const dias = venc.diasHasta(g.fechaLimite);
        filas.push({ fecha: g.fechaLimite, html: `<li class="pago-fila mt-fila ${dias <= 3 ? "amarillo" : ""}">
            <div class="mov-info">
              <div class="mov-tipo">${escapar(g.nombre)}: lo juntado <span class="marca-meta">meta</span></div>
              <div class="mov-detalle">${venc.cuandoCorto(g.fechaLimite, dias).replace("Vence", "Toca")} · ${dineroCorto(juntado)} de ${dineroCorto(g.monto)}</div>
            </div>
            <div class="pago-lado"><span class="mov-monto">${dineroCorto(juntado)}</span>
              <svg class="pago-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
              <button class="boton-chico lleno" data-meta-comprar="${g.id}">Ya lo compré</button></div>
          </li>` });
      }
    });
    if (!filas.length) return;
    if (lista.querySelector(".vacio")) lista.innerHTML = "";
    const previas = venc._filas || [];
    filas.forEach(f => {
      const lis = [...lista.children].filter(x => x.tagName === "LI" && !x.classList.contains("mt-fila"));
      const antes = lis.find((x, i) => previas[i] && previas[i].item.fecha > f.fecha);
      const t = document.createElement("template"); t.innerHTML = f.html.trim();
      antes ? lista.insertBefore(t.content.firstChild, antes) : lista.appendChild(t.content.firstChild);
    });
  },

  // ---------- Gastos planeados: la meta con su progreso; y "Llevas $X de $Y" en los gastos con una fecha ----------
  enLista() {
    if ($("pantalla-planeados").hidden) return;
    const pct = (n, de) => Math.min(100, 100 * n / de).toFixed(1);
    document.querySelectorAll("#pl-lista .pl-item").forEach(li => {
      const b = li.querySelector("[data-pl-cuando], [data-pl-editar]");
      const g = b && this.leer(b.dataset.plCuando || b.dataset.plEditar);
      if (!g || Planeados.repetido(g) || Planeados.comprado(g)) return;
      const estado = li.querySelector(".pl-estado");
      if (this.esMeta(g)) {
        const p = this.calcular(g), hecho = this.aportado(g);
        estado.innerHTML = `<span class="marca-meta">meta</span> ${p.siguiente ? `Próximo aporte: ${dinero(p.siguiente.aporte)} ${p.siguiente.hoy ? "hoy" : "el " + Futuro.diaCorto(p.siguiente.fecha)}` : "Sin aportes pendientes"}`;
        const caja = document.createElement("div");
        caja.className = "pl-juntar";
        caja.innerHTML = `<div class="ysg-j-barra chica"><div class="ysg-j-llega ${p.falta > 0.005 ? "corto" : ""}" style="width:${pct(p.llevas, g.monto)}%"></div><div class="ysg-j-ya" style="width:${pct(hecho, g.monto)}%"></div></div>
        <p>Llevas <b>${dinero(hecho)}</b> de ${dinero(g.monto)}${p.falta > 0.005 ? ` · <span class="rojo">te faltarían ${dinero(p.falta)}</span>` : ""}</p>`;
        estado.after(caja);
        const bt = li.querySelector(".pl-botones");
        bt.innerHTML = `<button class="boton-chico lleno" data-meta-abrir="${g.id}">Ver mis aportes</button>` +
          (hecho > 0.005 ? `<button class="boton-chico" data-pl-compre="${g.id}">Ya lo compré</button>` : "") +
          [...bt.querySelectorAll("[data-pl-editar], [data-pl-borrar]")].map(x => x.outerHTML).join("");
        return;
      }
      // Un gasto con una sola fecha elegida: cuánto ya hay para él hoy y si llega a su día
      if (!(g.elegido && g.elegido.length === 1) || g.elegido[0].fecha < hoy()) return;
      const pt = g.elegido[0], monto = Planeados.pendiente(g);
      if (!(monto > 0)) return;
      const j = YSG.juntar(Planeados.motor(g).pr, pt.fecha, monto);
      const caja = document.createElement("div");
      caja.className = "pl-juntar";
      caja.innerHTML = `<div class="ysg-j-barra chica"><div class="ysg-j-llega ${j.falta > 0.005 ? "corto" : ""}" style="width:${pct(j.total, monto)}%"></div><div class="ysg-j-ya" style="width:${pct(j.hoy, monto)}%"></div></div>
        <p>Llevas <b>${dinero(j.hoy)}</b> de ${dinero(monto)}${j.falta > 0.005 ? ` · <span class="rojo">para el ${Futuro.diaCorto(pt.fecha)} te faltarían ${dinero(j.falta)}</span>` : ` · para el ${Futuro.diaCorto(pt.fecha)} lo tienes completo`}</p>`;
      estado.after(caja);
    });
  },

  iniciar() {
    const main = document.createElement("main");
    main.id = "pantalla-meta"; main.className = "contenedor ysg mt"; main.hidden = true;
    document.body.insertBefore(main, $("pantalla-cuando"));
    main.addEventListener("click", e => {
      if (e.target.closest("#mt-volver")) return this.cerrar();
      const a = e.target.closest("[data-mt-aporte]"); if (a) return this.aportar(Number(a.dataset.mtAporte));
      if (e.target.closest("[data-mt-otra]")) { const v = Number($("mt-otra").value); if (v >= 0) this.aportar(v); }
    });
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-meta-abrir]"); if (b) return this.abrir(b.dataset.metaAbrir, Nav.visible());
      const c = e.target.closest("[data-meta-comprar]"); if (c) Planeados.comprar(c.dataset.metaComprar);
    });
    window.addEventListener("movimientos-cambiaron", () => this.mostrar());
  }
};
if (Datos.actual) Metas.iniciar();
