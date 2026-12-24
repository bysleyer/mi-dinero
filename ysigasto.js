/*
 * ¿Y SI GASTO…? (v127)
 * Un gasto de prueba: no se guarda nada. Arriba, la respuesta en una frase con una barra (lo que cabe ese día contra lo que
 * quieres gastar); abajo, los días que importan (hoy, los cobros y el primero en que no afecta) en rojo o verde. Tocar un día lo elige.
 * No tiene cuentas propias: usa las de planeados.js (motor, evaluar, caben, sugerencias, prCon), así los números son los de siempre.
 * "Más opciones" abre la pantalla completa de antes (¿Cuándo lo compro? en modo prueba: en partes, mover un pago, comida extrema…).
 * Salió de la maqueta propuestas/ysigasto (opción D: B y C juntas) del repositorio privado; el HTML y los estilos son los mismos.
 */
const YSG = {
  monto: 0,
  dia: null,
  origen: "pantalla-futuro",
  _cache: null,

  // ---------- La cuenta (toda de la app) ----------
  gasto(monto, dia) {
    return { id: "temporal", temporal: true, nombre: "¿Y si gasto…?", monto, fecha: dia,
             fechaLimite: Jornadas.sumarDias(dia, 30), categoria: "Otros", tipo: "espera" };
  },

  calcular() {
    const clave = `${this.monto}|${this.dia}|${localStorage.getItem(Almacen.prefijo + "movimientos")}`;
    if (this._cache && this._cache.clave === clave) return this._cache;
    const g = this.gasto(this.monto, this.dia);
    const m = Planeados.motor(g);
    const e = Planeados.evaluar(m, this.dia, this.monto);
    const cabe = Planeados.caben(m, this.dia);
    const s = Planeados.sugerencias(m, g);
    const prCon = Planeados.prCon(m, [{ fecha: this.dia, monto: this.monto }]);
    // El primer día (desde el elegido) en que el gasto no afecta nada; si no hay en 30 días, el que menos falta deja (el "mejor" de la app)
    const verde = m.fechas.filter(f => f >= this.dia && f <= g.fechaLimite).find(f => (s.ev[f] || {}).color === "verde") || null;
    // Lo más bajo que quedas DESDE el día del gasto (lo de antes no cambia con el gasto)
    let bajo = null;
    m.fechas.filter(f => f >= this.dia).forEach(f => { const v = prCon.porDia[f].saldoFin; if (!bajo || v < bajo.saldo) bajo = { fecha: f, saldo: redondear(v) }; });
    return this._cache = { clave, g, m, e, cabe, s, prCon, verde, hueco: s.hueco, bajo };
  },

  // Para la lista de días: hoy, el día elegido, los días de cobro y el primer día sin problema
  fechasClave(c) {
    const hoyC = hoy(), fin = Jornadas.sumarDias(hoyC, 30);
    const set = new Set([hoyC]);
    c.m.pr.cheques.filter(f => f > hoyC && f <= fin).slice(0, 4).forEach(f => set.add(f));
    if (c.verde) set.add(c.verde);
    return [...set].filter(f => c.m.pr.porDia[f]).sort();
  },

  // ---------- Textos ----------
  dc(f) { return Futuro.diaCorto(f); },
  limpio(n) { return n.replace(/\s*\(.*\)\s*$/, "").trim(); },
  esCobro(c, f) { return c.m.pr.cheques.includes(f); },
  // Los pagos que el gasto deja cortos ese día (la renta primero); si la app no lo marca por pago, los que no alcanzan ese día
  paraQue(e, prCon = null) {
    if (!e || !e.diaAgrega && !(e.cambian || []).length) return "";
    let n = (e.cambian || []).filter(x => !e.diaAgrega || x.fecha === e.diaAgrega).map(x => this.limpio(x.nombre));
    if (!n.length && prCon && e.diaAgrega && prCon.porDia[e.diaAgrega]) n = Proyeccion.quienFalta(prCon, e.diaAgrega).cortos;
    n = [...new Set(n)].sort((a, b) => /^Renta/.test(b) - /^Renta/.test(a)).slice(0, 3);
    if (!n.length) return "";
    const uno = x => /^Renta/.test(x) ? "la " + x.charAt(0).toLowerCase() + x.slice(1) : x.toLowerCase();
    return " para " + (n.length === 1 ? uno(n[0]) : `${n.slice(0, -1).map(uno).join(", ")} y ${uno(n[n.length - 1])}`);
  },

  // El veredicto en una frase y una línea debajo
  veredicto(c, f = this.dia) {
    const e = f === this.dia ? c.e : Planeados.evaluar(c.m, f, this.monto);
    if (e.color === "gris") return { color: "rojo", titulo: "Ese día todavía no hay dinero", sub: "" };
    if (e.color === "rojo") {
      return { color: "rojo", e,
        titulo: e.agrega > 0 ? `Te quedarías corto ${dinero(e.agrega)}` : "Deja un pago sin cubrir",
        sub: (() => {
          const pc = f === this.dia ? c.prCon : Planeados.prCon(c.m, [{ fecha: f, monto: this.monto }]);
          const cuando = e.diaAgrega ? `El ${Jornadas.textoDia(e.diaAgrega).toLowerCase()}` : "Ese día";
          const para = this.paraQue(e, pc);
          // Si la app no puede decir qué pago queda corto (el gasto cae el mismo día de los pagos), se dice en cuánto quedarías
          return para ? `${cuando}${para}.` : e.diaAgrega && pc.porDia[e.diaAgrega] ? `${cuando} quedarías en ${Futuro.plata(pc.porDia[e.diaAgrega].saldoFin)}.` : `${cuando}.`;
        })() };
    }
    if (e.color === "amarillo") {
      const que = e.corre.renta > 0 ? ["la renta atrasada", e.corre.renta] : e.corre.colchon > 0 ? ["el colchón", e.corre.colchon] : ["el préstamo del amigo", e.corre.amigo];
      const dias = que[1] === Infinity ? "mucho" : `${que[1]} ${que[1] === 1 ? "día" : "días"}`;
      return { color: "amarillo", e, titulo: "Te alcanza", sub: `Pero ${que[0]} se termina de pagar ${dias} después.` };
    }
    const b0 = f === this.dia && c.bajo ? c.bajo : e.minCon;
    const b = { ...b0, saldo: b0.saldo < 0 && b0.saldo > -Planeados.TOLERANCIA ? 0 : b0.saldo }; // menos de $1 la app lo cuenta como redondeo
    return { color: "verde", e, titulo: "Te alcanza", sub: `Después de gastarlo, lo más bajo que quedarías es ${Futuro.plata(b.saldo)}, el ${this.dc(b.fecha)}.` };
  },

  // ---------- Pantalla ----------
  abrir(monto = null, fecha = hoy(), origen = "pantalla-futuro") {
    this.monto = monto > 0 ? redondear(monto) : 0;
    this.dia = fecha < hoy() ? hoy() : fecha;
    this.origen = origen;
    document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; });
    $("pantalla-ysg").hidden = false;
    window.scrollTo(0, 0);
    this.mostrar();
    if (typeof Nav !== "undefined" && Nav.marcar) Nav.marcar();
    if (!this.monto) setTimeout(() => $("ysg-monto") && $("ysg-monto").focus(), 50);
  },

  cerrar() {
    $("pantalla-ysg").hidden = true;
    $(this.origen || "pantalla-futuro").hidden = false;
    window.dispatchEvent(new Event("movimientos-cambiaron"));
  },

  cabeza() {
    return `
      <button id="ysg-volver" class="volver">← Volver</button>
      <h1>¿Y si gasto…?</h1>
      <p class="ysg-solo">Solo para ver. No se guarda nada.</p>
      <label class="ysg-monto" for="ysg-monto"><span>$</span>
        <input id="ysg-monto" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" value="${this.monto > 0 ? this.monto : ""}" aria-label="¿Cuánto quieres gastar?">
      </label>`;
  },

  acciones(f = this.dia) {
    return `<div class="ysg-acciones">
        ${f === hoy() ? `<button class="boton-grande deuda" data-ysg-gaste>Lo gasté</button>` : ""}
        <button class="boton-mediano" data-ysg-guardar="${f}">${f === hoy() ? "Guardarlo como gasto planeado" : `Planearlo para el ${this.dc(f)}`}</button>
        <button class="enlace ysg-mas" data-ysg-mas>Más opciones (en partes, mover un pago…)</button>
      </div>`;
  },

  mostrar() {
    if ($("pantalla-ysg").hidden) return;
    const caja = $("pantalla-ysg");
    if (!(this.monto > 0)) {
      caja.innerHTML = this.cabeza() +
        `<p class="ysg-vacio">Escribe cuánto quieres gastar y te digo cómo te afecta.</p>`;
      return;
    }
    const c = this.calcular();
    caja.innerHTML = this.cabeza() + this.cuerpo(c);
  },

  barra(c) {
    const cabe = c.cabe, monto = this.monto;
    const total = Math.max(monto, cabe, 1);
    const pct = n => (100 * n / total).toFixed(1);
    const dentro = Math.min(monto, cabe), fuera = Math.max(0, monto - cabe);
    const pasa = fuera > 0.005;
    const barra = `<div class="ysg-barra" role="img" aria-label="Caben ${dinero(cabe)}; tu gasto es ${dinero(monto)}">
        <div class="ysg-barra-cupo" style="width:${pct(cabe)}%"></div>
        <div class="ysg-barra-gasto" style="width:${pct(dentro)}%"></div>
        ${pasa ? `<div class="ysg-barra-pasa" style="left:${pct(cabe)}%;width:${pct(fuera)}%"></div>` : ""}
        <div class="ysg-barra-marca" style="left:${pct(cabe)}%"></div>
      </div>
      <div class="ysg-barra-pie">
        <span>Caben <b>${dinero(cabe)}</b></span>
        <span class="${pasa ? "rojo" : ""}">${pasa ? `Te pasas por <b>${dinero(fuera)}</b>` : `Te sobran <b>${dinero(cabe - monto)}</b>`}</span>
      </div>`;
    return { html: barra, pasa };
  },

  // ---------- La respuesta con su barra arriba y la lista de fechas abajo ----------
  cuerpo(c) {
    const v = this.veredicto(c), h = hoy();
    const { html: barra } = this.barra(c);
    const cuando = this.dia === h ? "Hoy" : this.dc(this.dia).replace(/^./, s => s.toUpperCase());
    return `
      <section class="tarjeta ysg-veredicto ${v.color}" role="status">
        <p class="ysg-v-dia">${cuando}${this.esCobro(c, this.dia) ? " · día de cobro" : ""}</p>
        <p class="ysg-v-titulo">${v.titulo}</p>${v.sub ? `<p class="ysg-v-sub">${escapar(v.sub)}</p>` : ""}
        ${barra}
      </section>` + this.listaFechas(c) + this.acciones(this.dia);
  },

  // Los días que importan, en rojo o verde
  listaFechas(c) {
    const h = hoy();
    const filas = this.fechasClave(c).map(f => {
      const v = this.veredicto(c, f), abierto = f === this.dia;
      const linea = v.color === "rojo" ? (v.e && v.e.agrega > 0 ? `Te faltarían ${dinero(v.e.agrega)} el ${this.dc(v.e.diaAgrega)}` : v.titulo)
        : v.color === "amarillo" ? v.sub.replace("Pero ", "").replace(/^./, s => s.toUpperCase()) : `Sin problema`;
      return `<li class="ysg-fila ${v.color}${abierto ? " abierta" : ""}">
          <button class="ysg-fila-boton" data-ysg-dia="${f}" aria-pressed="${abierto}">
            <span class="ysg-fila-dia">${f === h ? "Hoy" : this.dc(f).replace(/^./, s => s.toUpperCase())}${this.esCobro(c, f) ? ` <span class="ysg-cobro">cobro</span>` : ""}</span>
            <span class="ysg-fila-txt">${escapar(linea)}</span>
            <span class="ysg-dot ${v.color}" aria-hidden="true"></span>
          </button>
        </li>`;
    }).join("");
    return `<section class="tarjeta">
        <h2>¿Cuándo te conviene gastar ${dineroCorto(this.monto)}?</h2>
        <ul class="ysg-filas">${filas}</ul>
        <label class="ysg-otra">Otro día <input id="ysg-fecha" type="date" min="${h}" value="${this.dia}"></label>
      </section>
      ${c.hueco ? `<p class="ysg-nota">Aunque no gastes nada, el ${this.dc(c.hueco.fecha)} ya te faltan ${dinero(c.hueco.falta)}.</p>` : ""}`;
  },

  // ---------- Eventos ----------
  iniciar() {
    const main = document.createElement("main");
    main.id = "pantalla-ysg"; main.className = "contenedor ysg"; main.hidden = true;
    document.body.insertBefore(main, $("pantalla-cuando"));
    main.addEventListener("click", e => {
      if (e.target.closest("#ysg-volver")) return this.cerrar();
      const d = e.target.closest("[data-ysg-dia]");
      if (d) { this.dia = d.dataset.ysgDia; this.mostrar(); return; }
      if (e.target.closest("[data-ysg-gaste]")) { const m = this.monto, f = this.dia; this.cerrar(); abrirFormulario("gasto", { monto: m, fecha: f }); return; }
      const gu = e.target.closest("[data-ysg-guardar]");
      if (gu) {
        const m = this.monto, f = gu.dataset.ysgGuardar; this.cerrar();
        abrirFormulario("planeado"); $("f-monto").value = m.toFixed(2); $("f-fecha").value = f; return;
      }
      if (e.target.closest("[data-ysg-mas]")) { $("pantalla-ysg").hidden = true; Planeados.abrirCompleto(this.monto, this.dia, this.origen); }
    });
    main.addEventListener("change", e => {
      if (e.target.id === "ysg-monto") { this.monto = Math.max(0, redondear(Number(e.target.value) || 0)); this.mostrar(); }
      if (e.target.id === "ysg-fecha" && e.target.value) { this.dia = e.target.value < hoy() ? hoy() : e.target.value; this.mostrar(); }
    });
    main.addEventListener("keydown", e => { if (e.target.id === "ysg-monto" && e.key === "Enter") e.target.blur(); });
    window.addEventListener("movimientos-cambiaron", () => { this._cache = null; this.mostrar(); });
  }
};
if (Datos.actual) YSG.iniciar();
