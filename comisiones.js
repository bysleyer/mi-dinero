/*
 * COMISIONES: lo que cobran siempre por retirar el cheque o por pagar una factura con tarjeta (v159).
 * Se ponen en Cobro y presupuesto, Comisiones, y viven en plan.comisiones { retiro, maximo, renta, luz, internet, telefono }:
 *   un número = se resta en la cuenta y sale puesta al anotar; 0 = no cobran; vacío = no se sabe: al pagar se pregunta y se recuerda.
 * Sin ninguna puesta, la app calcula igual que antes. Al guardar, la comisión es un gasto aparte ("comision") unido a su pago ("conComision").
 */
const Comisiones = {
  PAGOS: { renta: "la renta", luz: "la luz", internet: "el internet", telefono: "el teléfono" },

  todas() { const c = Almacen.leerPlan().comisiones; return c && typeof c === "object" ? c : {}; },
  de(id) { const v = this.todas()[id]; return v == null || v === "" || !isFinite(v) ? null : Math.max(0, Number(v)); },
  hay() { return ["retiro", ...Object.keys(this.PAGOS)].some(id => this.de(id) > 0); },
  poner(id, v) { const p = Almacen.leerPlan(); p.comisiones = { ...this.todas(), [id]: v }; Almacen.guardarPlan(p); },

  // ---------- Cuánto cobran ----------
  veces(monto) { const m = this.de("maximo"); return m > 0 ? Math.max(1, Math.ceil(redondear(monto) / m)) : 1; },
  retiro(monto) { const c = this.de("retiro"); return c > 0 && monto > 0 ? redondear(c * this.veces(monto)) : 0; },

  // Líneas para la cuenta día por día (proyeccion.js)
  delCheque(fecha, monto) {
    const m = this.retiro(monto), n = this.veces(monto);
    return m > 0 ? [{ delCheque: true, fecha, orden: 0.05, tipo: "comision", id: "comision", nombre: `Comisión por retirar (${n} ${n === 1 ? "retiro" : "retiros"})`, monto: -m }] : [];
  },
  delPago(id, l) {
    const m = this.de(id);
    return m > 0 ? [{ fecha: l.fecha, orden: l.orden + 0.001, tipo: "comision", id: "comision", nombre: `Comisión al pagar ${this.PAGOS[id]}`, monto: -m }] : [];
  },
  // Qué comisión lleva un vencimiento (null = ninguna). La cuota de un plan no: se paga con la misma factura.
  deItem(item, p) {
    const a = (p && p.accion) || {};
    if (item.alerta) return null;
    if (item.id === "renta" || (item.id === "plandeuda" && item.deudaId === Plan.ID_DEUDA_RENTA)) return "renta";
    return this.PAGOS[item.id] && a.tipo === "gasto" ? item.id : null;
  },

  // ---------- Al anotar ----------
  // Qué comisión toca con lo que se está anotando: { id, monto (null = no se sabe), texto } o null
  toca(mov) {
    if (!this.hay()) return null;
    if (mov.tipo === "ingreso") return mov.tipoIngreso === "otro" || !(this.de("retiro") > 0) ? null
      : { id: "retiro", monto: this.retiro(mov.monto), texto: "Comisión por retirar", pie: this.veces(mov.monto) > 1 ? `${this.veces(mov.monto)} retiros de hasta ${dineroCorto(this.de("maximo"))}` : "" };
    const v = /^(luz|internet|telefono)(?:-0)?@/.exec(mov.vencimiento || "");
    const id = mov.tipo === "pagoDeuda" ? (mov.deudaId === Plan.ID_DEUDA_RENTA ? "renta" : null) : mov.tipo === "gasto" && v ? v[1] : null;
    if (!id || this.de(id) === 0) return null;
    return { id, monto: this.de(id), texto: "Comisión por pagar", pie: this.de(id) == null ? "La próxima vez ya sale puesta." : "" };
  },
  // Pone o quita el campo (ya dibujado) según lo que se anota. Lo que escribiste a mano no se toca.
  campo(pre, mov) {
    const c = $(`${pre}-comision-campo`), i = $(`${pre}-comision`); if (!c) return;
    const t = mov && this.toca(mov); c.hidden = !t;
    if (!t) { i.value = ""; delete i.dataset.mano; return; }
    if (c.dataset.de !== t.id) { c.dataset.de = t.id; delete i.dataset.mano; i.value = ""; }
    if (!i.dataset.mano) i.value = t.monto > 0 ? t.monto.toFixed(2) : "";
    c.querySelector("label").innerHTML = `${t.texto} <span class="opcional">(si te la cobraron)</span>`;
    c.querySelector("small").textContent = t.pie;
  },
  html(pre) { return `<div class="campo campo-comision" id="${pre}-comision-campo" hidden><label for="${pre}-comision"></label><div class="monto-caja"><span class="monto-signo" aria-hidden="true">$</span><input id="${pre}-comision" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="0.00"></div><small class="opcional"></small></div>`; },

  // Lo que está puesto en los formularios, con la forma de un movimiento
  enForm() {
    const t = formularioAbierto;
    if (t === "ingreso") return { tipo: t, tipoIngreso: $("f-tipo-ingreso").value, monto: Number($("f-monto").value) };
    if (t === "pagoDeuda") return { tipo: t, deudaId: $("f-deuda").value };
    return t === "gasto" ? { tipo: t, ...(formularioExtra || {}) } : null;
  },
  enHoja() {
    const t = Nav.tipoHoja();
    if (Nav.editando) return null;
    return t === "ingreso" ? { tipo: t, tipoIngreso: Nav.ingresoHoja, monto: Number($("hoja-monto").value) } : t === "pagoDeuda" ? { tipo: t, deudaId: Nav.deudaHoja } : null;
  },

  // Cuánto se anota con este movimiento: { id, monto } o null. Un recibo anotado desde Gasté no trae el campo: se pregunta.
  async leer(mov) {
    const c = $("f-comision-campo");
    if (c && !c.hidden) { const m = redondear(Number($("f-comision").value)); return m > 0 ? { id: c.dataset.de, monto: m } : null; }
    const id = mov.tipo === "gasto" && !mov.vencimiento && !mov.planeadoId && { Luz: "luz", Internet: "internet", "Teléfono": "telefono" }[mov.categoria], m = id && this.de(id);
    return m > 0 && await preguntar({ titulo: `¿Te cobraron la comisión al pagar ${this.PAGOS[id]}?`, filas: [["Comisión", dinero(m)]] }, `Sí, anotar ${dinero(m)}`, "No me la cobraron") ? { id, monto: m } : null;
  },
  // La guarda como gasto aparte y la une al pago. Va antes que el pago, para que el aviso ya diga cuánto queda.
  anotar(com, mov) {
    if (!com) return true;
    const n = com.id === "retiro" ? this.veces(mov.monto) : 1;
    const g = { tipo: "gasto", categoria: "Comisiones", monto: com.monto, fecha: mov.fecha, comision: com.id,
                nota: com.id === "retiro" ? `Por retirar${n > 1 && Math.abs(com.monto - this.retiro(mov.monto)) < 0.005 ? ` (${n} veces)` : ""}` : `Al pagar ${this.PAGOS[com.id]}` };
    if (mov.cuenta) g.cuenta = mov.cuenta;
    if (mov.incluidoEnCorreccion) g.incluidoEnCorreccion = true;
    Cuentas.poner(g);
    if (!Almacen.agregarMovimiento(g)) return false;
    mov.conComision = g.id;
    if (com.id !== "retiro" && this.de(com.id) == null) this.poner(com.id, com.monto);
    return true;
  },
  unida(mov) { return mov && mov.conComision ? Almacen.leerMovimientos().find(m => m.id === mov.conComision) || null : null; },

  // ---------- Lo que ya anotaste antes ----------
  // ¿Esta comisión ya se espera? Las nuevas llevan "comision"; las de antes se reconocen por el monto y por tener cerca su cheque o su pago.
  esperada(m, todos = Almacen.leerMovimientos()) {
    if (m.comision) return true;
    if (m.categoria !== "Comisiones") return false;
    const es = (a, n) => a > 0 && Math.abs(m.monto - a * n) < 0.01, r = this.de("retiro");
    if ((es(r, 1) || es(r, 2)) && todos.some(x => esCheque(x) && x.fecha <= m.fecha && x.fecha >= Jornadas.sumarDias(m.fecha, -7))) return true;
    return Object.keys(this.PAGOS).some(id => es(this.de(id), 1) && this.cerca(id, m, todos));
  },
  cerca(id, m, todos) {
    const a = Jornadas.sumarDias(m.fecha, -2), b = Jornadas.sumarDias(m.fecha, 2);
    return todos.some(x => x.fecha >= a && x.fecha <= b && (id === "renta" ? x.tipo === "pagoDeuda" && x.deudaId === Plan.ID_DEUDA_RENTA : (x.vencimiento || "").startsWith(`${id}-`)));
  },
  // El monto que más se repite en tu historial (dos veces o más), para no tener que recordarlo: { monto, veces } o null
  sugerida(id) {
    const todos = Almacen.leerMovimientos(), retira = m => /retir|cajero|atm/i.test(m.nota || ""), n = {};
    todos.filter(m => m.tipo === "gasto" && m.categoria === "Comisiones" && m.comision == null && (id === "retiro" ? retira(m) : !retira(m) && this.cerca(id, m, todos))).forEach(m => { n[m.monto] = (n[m.monto] || 0) + 1; });
    const [monto, veces] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || [];
    return veces > 1 ? { monto: Number(monto), veces } : null;
  }
};
document.addEventListener("input", e => { if (/^(f|hoja)-comision$/.test(e.target.id)) e.target.dataset.mano = "1"; });
