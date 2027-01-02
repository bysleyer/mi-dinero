/*
 * CUENTAS Y TARJETAS: los datos y las cuentas. Lo que se ve está en cuentas-pantalla.js.
 * "Tengo" es la suma de tus cuentas; una compra con crédito no lo baja: queda como pago de la tarjeta en su fecha
 * y "Puedes gastar" lo cuida desde ahí, igual que cualquier otro pago. Sin cuentas creadas, no cambia nada de la app.
 * Una cuenta: { id, nombre, tipo: efectivo | banco | ahorro | credito, enTengo, principal, base, momento, desde }.
 *   base y momento: lo que había (en una tarjeta, lo que ya se debía) y desde cuándo cuentan sus movimientos.
 *   Crédito: pago y corte (días del mes), pagoViejo (al mes, a lo que ya se debía), limite, saltos (pagos pasados al siguiente), deudaId (si estaba en Debo).
 * Un movimiento lleva "cuenta"; sin ella es de la principal. "traspaso" { cuenta, a } y "pagoTarjeta" { cuenta, tarjeta } no son gastos.
 */
const Cuentas = {
  BANCO: '<path d="M3.500 9.500 12 4.500l8.500 5z"/><path d="M6 10v7M10 10v7M14 10v7M18 10v7M3.500 19.500h17"/>',
  PRINCIPAL: "principal", // siempre el mismo id: si la creas en dos aparatos a la vez, al sincronizar queda una sola y no se suma dos veces
  // ---------- Datos ----------
  lista() { return Almacen.leerLista("cuentas").filter(c => !c.borrado); },
  hay() { return this.lista().length > 0; },
  de(id) { return this.lista().find(c => c.id === id); },
  dinero() { return this.lista().filter(c => c.tipo !== "credito"); },
  tarjetas() { return this.lista().filter(c => c.tipo === "credito"); },
  enTengo() { return this.dinero().filter(c => c.enTengo); },
  principal() { const l = this.dinero(); return l.find(c => c.principal) || l[0]; },
  guardar(c) {
    const l = Almacen.leerLista("cuentas"), i = l.findIndex(x => x.id === c.id);
    if (i >= 0) l[i] = { ...l[i], ...c, modificado: Almacen.ahora() };
    else { c.id = c.id || Almacen.nuevoId(); l.push({ ...c, modificado: Almacen.ahora() }); }
    Almacen.guardar("cuentas", l); return c.id;
  },
  nombre(c) { return c ? c.nombre : ""; },
  nombreDe(id) { return this.nombre(Almacen.leerLista("cuentas").find(c => c.id === id)); }, // también las que ya quitaste
  dia(f) { return Futuro.diaCorto(f).toLowerCase().replace(/^\S+ (?=\d)/, ""); },
  fecha(f) { return f === hoy() ? "hoy" : `el ${this.dia(f)}`; },
  pago(c) { return /tarjeta/i.test(c.nombre) ? c.nombre : `Tarjeta ${c.nombre}`; },
  // De qué cuenta es un movimiento: lo que no lo dice (los viejos) es de la principal
  // (los de una cuenta que ya quitaste siguen siendo suyos: no pasan a otra)
  cuentaDe(m) { return m.cuenta && Almacen.leerLista("cuentas").some(c => c.id === m.cuenta) ? m.cuenta : (this.principal() || {}).id; },
  delta(m, id) {
    if (m.tipo === "traspaso") return (m.a === id ? m.monto : 0) - (m.cuenta === id ? m.monto : 0);
    // "Me dieron en efectivo": de la cuenta sale todo y lo que te dieron entra a Efectivo (el gasto es la diferencia)
    const dio = this.dieron(m); if (dio) return (this.cuentaDe(m) === id ? -(m.monto + dio) : 0) + (m.efectivoA === id ? dio : 0);
    if (this.cuentaDe(m) !== id) return 0;
    return m.tipo === "ingreso" ? m.monto : ["gasto", "pagoDeuda", "pagoTarjeta"].includes(m.tipo) ? -m.monto : 0;
  },
  dieron(m) { return m.tipo === "gasto" && m.efectivoA && m.efectivoRecibido > 0 ? m.efectivoRecibido : 0; },
  efectivo() { return this.dinero().find(c => c.tipo === "efectivo") || this.principal(); },
  // "Ya estaba incluido": no vuelve a contar en esa cuenta. Un pago a la tarjeta sí baja lo que debes en ella
  cuentan(c) { return Almacen.leerMovimientos().filter(m => m.creado > c.momento && (!m.incluidoEnCorreccion || (m.tipo === "pagoTarjeta" && m.tarjeta === c.id))); },
  // ¿Este movimiento cuenta en los números de hoy? (súper y transporte ya gastados)
  vale(m) { const c = this.de(this.cuentaDe(m)); return !!c && m.creado > c.momento && !m.incluidoEnCorreccion; },
  // ¿Pudo estar ya en lo que contaste de esa cuenta? Igual que Dinero.podriaEstarIncluido, pero con la fecha de esa cuenta
  incluido(id, fecha) {
    const c = this.de(id); if (!c || !c.momento || !fecha) return null;
    const f = Resumen.aClave(new Date(c.momento));
    return fecha < f || (fecha === f && hoy() > f) ? { monto: Number(c.base) || 0, momento: c.momento, cuenta: c } : null;
  },
  saldo(c) { return redondear(this.cuentan(c).reduce((s, m) => s + this.delta(m, c.id), Number(c.base) || 0)); },
  total() { return redondear(this.enTengo().reduce((s, c) => s + this.saldo(c), this._pruebaDio || 0)); },

  // ---------- Tarjeta de crédito: qué se paga y cuándo ----------
  // El primer día "dia" del mes desde una fecha (31 en un mes corto = su último día).
  // No usa Jornadas ni Vencimientos: esta cuenta hace falta al arrancar, antes de que carguen
  siguiente(f, dia, conHoy) {
    const [a, m] = f.split("-").map(Number);
    for (let k = 0; k < 3; k++) {
      const y = a + Math.floor((m - 1 + k) / 12), n = (m - 1 + k) % 12 + 1, x = `${y}-${String(n).padStart(2, "0")}-${String(Math.min(dia, new Date(y, n, 0).getDate())).padStart(2, "0")}`;
      if (conHoy ? x >= f : x > f) return x;
    }
  },
  // Con día de corte, lo comprado después del corte va al pago siguiente. Sin corte, al próximo día de pago.
  sePaga(c, f) { return this.siguiente(c.corte ? this.siguiente(f, c.corte, true) : f, c.pago, false); },
  estado(c) {
    const movs = this.cuentan(c), saltos = c.saltos || [];
    const compras = movs.filter(m => m.tipo === "gasto" && m.cuenta === c.id).map(m => this.dieron(m) ? { ...m, monto: redondear(m.monto + this.dieron(m)) } : m), pagos = movs.filter(m => m.tipo === "pagoTarjeta" && m.tarjeta === c.id);
    if (this._prueba && this._prueba.cuenta === c.id) compras.push(this._prueba);
    const viejo = Number(c.base) || 0, suma = l => redondear(l.reduce((s, m) => s + m.monto, 0));
    const mover = f => { while (saltos.includes(f)) f = this.siguiente(f, c.pago, false); return f; };
    const debe = compras.map(m => ({ fecha: mover(this.sePaga(c, m.fecha)), monto: m.monto, mov: m }));
    if (viejo > 0 && c.pagoViejo > 0) {
      let resta = viejo, f = this.siguiente(c.desde, c.pago, false);
      for (let k = 0; k < 240 && resta > 0.005; k++, f = this.siguiente(f, c.pago, false)) {
        if (saltos.includes(f)) continue;
        const x = redondear(Math.min(c.pagoViejo, resta)); debe.push({ fecha: f, monto: x, viejo: true }); resta = redondear(resta - x);
      }
    }
    debe.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.viejo ? 1 : 0) - (b.viejo ? 1 : 0));
    // Cada pago cubre primero lo que toca, luego las compras que siguen y al final acorta lo que ya debías
    const viejoDe = {};
    pagos.slice().sort((a, b) => a.creado.localeCompare(b.creado)).forEach(p => {
      let q = p.monto; viejoDe[p.id] = 0; const lim = this.siguiente(p.fecha, c.pago, true);
      const usar = l => l.forEach(x => { const u = redondear(Math.min(q, x.monto)); if (x.viejo) viejoDe[p.id] = redondear(viejoDe[p.id] + u); x.monto = redondear(x.monto - u); q = redondear(q - u); });
      usar(debe.filter(x => x.fecha <= lim)); usar(debe.filter(x => !x.viejo)); usar(debe.filter(x => x.viejo).reverse());
    });
    const quedan = debe.filter(x => x.monto > 0.005), porFecha = [];
    quedan.forEach(x => { let g = porFecha.find(y => y.fecha === x.fecha); if (!g) porFecha.push(g = { fecha: x.fecha, monto: 0, compras: 0, viejo: 0 }); g.monto = redondear(g.monto + x.monto); g[x.viejo ? "viejo" : "compras"] = redondear(g[x.viejo ? "viejo" : "compras"] + x.monto); });
    const h = hoy(), vencido = porFecha.filter(g => g.fecha < h), futuro = porFecha.filter(g => g.fecha >= h);
    const v = vencido.length ? { fecha: vencido[vencido.length - 1].fecha, fechas: vencido.map(g => g.fecha), monto: redondear(vencido.reduce((s, g) => s + g.monto, 0)), compras: redondear(vencido.reduce((s, g) => s + g.compras, 0)), viejo: redondear(vencido.reduce((s, g) => s + g.viejo, 0)) } : null;
    return { deuda: redondear(viejo + suma(compras) - suma(pagos)), compras, pagos, vencido: v, futuro, toca: v || futuro[0] || null, quedan, viejoDe };
  },
  deuda(c) { return Math.max(0, this.estado(c).deuda); },
  debo() { return redondear(this.tarjetas().reduce((s, c) => s + this.deuda(c), 0)); },
  // Lo que queda de lo que ya debías antes de agregar la tarjeta. Las compras nuevas no entran: su pago completo ya está en la cuenta
  viejo(c) { const e = this.estado(c); return redondear(Math.max(0, e.deuda - e.quedan.filter(x => !x.viejo).reduce((s, x) => s + x.monto, 0))); },
  // Las tarjetas como deudas, para "Mi aporte", el día de libertad, la estrategia y el consejero (en Datos.deudas() no están)
  comoDeudas() {
    return this.tarjetas().map((c, i) => { const d = Datos.deudasDeAntes().find(x => x.id === c.deudaId); return { id: c.id, nombre: c.nombre, monto: this.viejo(c), prioridad: d && d.prioridad != null ? d.prioridad : 900 + i, tarjeta: true }; });
  },
  // De un pago a la tarjeta, lo que fue a lo que ya debías. Lo demás paga compras que ya se contaron como gasto
  aViejo(movs) {
    const r = {}; if (!movs.some(m => m.tipo === "pagoTarjeta")) return r;
    Almacen.leerLista("cuentas").filter(c => c.tipo === "credito").forEach(c => Object.assign(r, this.estado(c).viejoDe));
    return Object.fromEntries(movs.filter(m => m.tipo === "pagoTarjeta" && r[m.id] > 0.005).map(m => [m.id, { monto: r[m.id], id: m.tarjeta }]));
  },
  // Cambia cuando cambia algo de tus cuentas (para saber si una cuenta guardada sigue sirviendo)
  firma() { return this.hay() ? [Almacen.leerLista("cuentas"), this.tarjetas().map(c => this.estado(c).quedan.map(x => [x.fecha, x.monto]))] : 0; },
  // Los pagos de tarjeta como cualquier vencimiento: salen en Hoy, Futuro, el calendario y los avisos
  items(desde, hasta) {
    const atras = Vencimientos.desdeVencidos();
    return this.tarjetas().flatMap(c => {
      const e = this.estado(c);
      return [...(e.vencido ? [{ ...e.vencido, fecha: e.vencido.fecha < desde && desde === atras ? desde : e.vencido.fecha }] : []), ...e.futuro].filter(g => g.fecha >= desde && g.fecha <= hasta).map(g => ({
        id: "tarjeta", deudaId: c.id, compras: g.compras, viejo: g.viejo, letra: "", nombre: this.pago(c), orden: 11, fecha: g.fecha, claveMov: `tarjeta-${c.id}@${g.fecha}`,
        partes: [{ nombre: this.pago(c), monto: g.monto, clave: `tarjeta-${c.id}@${g.fecha}`, sinClave: true, pagado: false, accion: { tipo: "pagoTarjeta", tarjeta: c.id } }] }));
    });
  },

  // ---------- La cuenta paso a paso de Tengo ----------
  // Solo lleva lo que mueve Tengo: ni compras con crédito, ni pasar dinero entre cuentas que suman
  pasoAPaso() {
    const l = this.enTengo(), efecto = m => redondear(l.reduce((s, c) => s + (m.creado > c.momento ? this.delta(m, c.id) : 0), 0));
    const movs = Almacen.leerMovimientos().filter(m => !m.incluidoEnCorreccion && Math.abs(efecto(m)) > 0.005).map(m => ["ingreso", "gasto", "pagoDeuda"].includes(m.tipo) && Math.abs(Math.abs(efecto(m)) - m.monto) < 0.005 && (efecto(m) > 0) === (m.tipo === "ingreso") ? m : { ...m, tipo: efecto(m) > 0 ? "ingreso" : "gasto", tipoIngreso: "otro", categoria: "", nota: this.dieron(m) ? `Te dieron en efectivo: ${this.titulo(m)}` : this.titulo(m), monto: Math.abs(efecto(m)) }).sort((a, b) => a.creado.localeCompare(b.creado));
    const u = l.slice().sort((a, b) => b.momento.localeCompare(a.momento))[0], f = u && u.momento ? Resumen.aClave(new Date(u.momento)) : hoy();
    return { inicial: { monto: redondear(l.reduce((s, c) => s + (Number(c.base) || 0), 0)), fecha: f, momento: u ? u.momento : "" }, movs, total: this.total() };
  },

  // La primera vez: lo que ya tenías pasa entero a una cuenta principal, con su misma cifra y sus movimientos
  estrenar(evita) {
    if (this.principal()) return;
    const di = Almacen.leerDineroInicial();
    this.guardar({ id: this.PRINCIPAL, borrado: false, nombre: /^mi dinero$/i.test(evita) ? "Lo demás" : "Mi dinero", tipo: "banco", principal: true, enTengo: true, base: di ? Number(di.monto) || 0 : 0, momento: di ? di.momento : "", desde: hoy() });
  },

  // ---------- De qué cuenta es lo que anotas ----------
  ultima(que, l) { const u = (Almacen.leer("cuentasUltima") || {})[que]; return (l.find(c => c.id === u) || l.find(c => c.principal) || l[0] || {}).id; },
  recordar(que, id) { Almacen.guardar("cuentasUltima", { ...(Almacen.leer("cuentasUltima") || {}), [que]: id }); },
  paraTipo(t) { return t === "gasto" || t === "transporte" ? this.lista() : this.dinero(); },
  PREGUNTA: { gasto: "¿Con qué pagaste?", transporte: "¿Con qué pagaste?", ingreso: "¿A dónde entró?", pagoDeuda: "¿De dónde salió?" },
  // Le pone su cuenta a un movimiento nuevo. Si nadie la eligió, va a la principal: nunca a una tarjeta sin preguntar
  // v156 · ¿Guardar esto dejaría la cuenta en negativo? Pregunta antes. true = se puede guardar.
  async seguro(mov, quita = 0) {
    if (!this.hay() || mov.incluidoEnCorreccion || !["gasto", "pagoDeuda", "pagoTarjeta"].includes(mov.tipo)) return true;
    this.poner(mov);
    const c = this.de(this.cuentaDe(mov)); if (!c || c.tipo === "credito") return true;
    const hay = redondear(this.saldo(c) + quita), sale = -this.delta(mov, c.id), queda = redondear(hay - sale);
    if (!(sale > 0) || queda >= -0.005) return true;
    return preguntar({ titulo: `${c.nombre} quedaría en −${dinero(-queda)}`, filas: [["Hay", hay < 0 ? `−${dinero(-hay)}` : dinero(hay)], ["Vas a anotar", dinero(sale)]], nota: this.dinero().length > 1 ? "Revisa el monto o si pagaste con otra cuenta." : "Revisa el monto o corrige cuánto hay." }, "Guardar así", "Cambiarlo");
  },

  poner(mov, elegida) {
    if (!this.hay() || !this.PREGUNTA[mov.tipo] || mov.cuenta) return mov;
    mov.cuenta = elegida || (this.principal() || {}).id;
    if (elegida) this.recordar(mov.tipo, elegida);
    if (mov.efectivoRecibido > 0) mov.efectivoA = this.efectivo().id;
    return mov;
  }
};
