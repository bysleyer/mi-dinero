/*
 * PAGOS PROGRAMADOS (Bloque 9)
 * Calcula los vencimientos (renta, día 15, luz, internet, teléfono, préstamo semanal y los pagos fijos que agregué)
 * a partir de mis datos, y muestra la tarjeta "Próximos pagos".
 * "Ya lo pagué" usa el mismo formulario del Bloque 2; el movimiento guarda
 * qué vencimiento pagó (campo "vencimiento"), así la app sabe que ya está pagado.
 */
/*
 * RECIBOS de los pagos que varían cada mes (la luz, y los pagos fijos marcados "Varía cada mes").
 * Si ya llegó el recibo de ese mes, se usa lo que dice. Si no, un ESTIMADO: el promedio de los
 * últimos 3 recibos (o, si todavía no hay, el monto de tus datos). El estimado se marca como tal.
 */
const Recibos = {
  delMes(pagoId, mes) {
    return Almacen.leerRecibos().find(r => r.pagoId === pagoId && r.mes === mes) || null;
  },

  // { monto, estimado, recibo } para un pago en un mes; base = el monto de tus datos
  monto(pagoId, base, mes) {
    const r = this.delMes(pagoId, mes);
    if (r) return { monto: r.monto, estimado: false, recibo: r };
    const antes = Almacen.leerRecibos().filter(x => x.pagoId === pagoId && x.mes < mes).sort((a, b) => b.mes.localeCompare(a.mes)).slice(0, 3);
    if (!antes.length) return { monto: base, estimado: true, recibo: null };
    return { monto: redondear(antes.reduce((s, x) => s + x.monto, 0) / antes.length), estimado: true, recibo: null, promedio: antes.length };
  },

  // ¿Este pago varía cada mes? (la luz sí, salvo que se diga lo contrario)
  varia(g) { return !!g && (g.id === "luz" ? g.variable !== false : !!g.variable); },

  // Toda factura mensual de tus datos (renta, luz, internet, teléfono) admite "Llegó la factura" con el monto y la fecha exactos
  admite(g) { return !!g && g.frecuencia === "mensual" && !g.propio && !!g.venceDia; },

  // Día del mes en que la empresa genera la factura (si tus datos no lo dicen: internet 7, teléfono 26, luz 30)
  DIA_FACTURA: { renta: 23, internet: 7, telefono: 26, luz: 30 },
  diaFactura(g) { return g.facturaDia || this.DIA_FACTURA[g.id] || null; },

  // Mes (AAAA-MM) al que pertenece la factura que se genera en la fecha dada: el de su vencimiento
  // (la de Verizon sale el 26 y vence el 18 del mes siguiente; la de Optimum sale el 7 y vence el 22 del mismo mes)
  mesDeFactura(g, fecha) {
    const [a, m] = fecha.slice(0, 7).split("-").map(Number);
    return g.venceDia >= this.diaFactura(g) ? fecha.slice(0, 7) : Resumen.aClave(new Date(a, m, 1)).slice(0, 7);
  },

  // Facturas que ya se generaron (hasta hace 35 días, como lo vencido sin pagar) y que todavía no anotaste ni pagaste: de ahí salen los avisos
  pendientes(f = hoy()) {
    const lista = [];
    const pagados = [...Vencimientos.pagados()];
    const [a, m] = f.slice(0, 7).split("-").map(Number);
    const renta = Vencimientos.gasto("renta");
    [...(renta ? [renta] : []), ...Vencimientos.facturasDeDatos()].forEach(g => {
      const dia = this.diaFactura(g);
      if (!dia || !this.admite(g)) return;
      for (const mm of [m - 1, m - 2]) { // este mes y el pasado (por si todavía no la anotas)
        const gen = Vencimientos.fechaDelMes(a, mm, dia);
        if (gen > f || Jornadas.diasEntre(gen, f) > Vencimientos.DIAS_ATRAS) continue;
        const mes = this.mesDeFactura(g, gen);
        if (this.delMes(g.id, mes)) break;
        if (pagados.some(k => k.startsWith(`${g.id}-`) && (k.split("@")[1] || "").slice(0, 7) === mes)) break;
        lista.push({ id: g.id, nombre: g.nombre, mes, generada: gen, dia });
        break;
      }
    });
    return lista;
  },

  // La fecha de vencimiento que dice el recibo de ese mes, si la anotaste (si no, la de tus datos)
  venceDe(pagoId, mes, estandar) {
    const r = this.delMes(pagoId, mes);
    return r && /^\d{4}-\d{2}-\d{2}$/.test(r.vence || "") ? r.vence : estandar;
  }
};

const Vencimientos = {
  DIAS_ADELANTE: 14, // tarjeta: lo que vence en los siguientes 14 días
  DIAS_ATRAS: 35,    // lo vencido sin pagar sigue contando hasta que lo pagues (hasta 35 días: después ya llegó la factura siguiente)

  // Desde qué fecha se busca lo vencido sin pagar: 35 días atrás, pero no mucho antes de que empezaras a usar la app. Antes eran 5 días y luego la factura desaparecía
  // de la cuenta aunque no estuviera pagada.
  desdeVencidos(hoyClave = hoy()) {
    const atras = Jornadas.sumarDias(hoyClave, -this.DIAS_ATRAS);
    const di = Almacen.leerDineroInicial();
    const fechas = Almacen.leerTodosLosMovimientos().map(m => m.fecha).filter(Boolean);
    if (di && di.fecha) fechas.push(di.fecha);
    // 5 días antes de tu primer registro (o de hoy, si recién empiezas): lo de antes ya no se sabe si se pagó
    const inicio = Jornadas.sumarDias(fechas.sort()[0] || hoyClave, -5);
    return inicio > atras ? inicio : atras;
  },

  gasto(id) {
    return Datos.actual.gastosFijos.find(g => g.id === id);
  },

  // Monto mensual vigente en una fecha (internet cambia desde cierta fecha;
  // teléfono tiene un monto distinto el mes indicado en "mesDelMonto")
  montoEn(g, fecha) {
    if (g.cambio && fecha >= g.cambio.desde) return g.cambio.monto;
    if (g.mesDelMonto) return fecha.slice(0, 7) <= g.mesDelMonto ? g.monto : (g.montoDespues ?? g.monto);
    return g.monto;
  },

  fechaDelMes(año, mes, dia) {
    const ultimo = new Date(año, mes + 1, 0).getDate();
    const f = new Date(año, mes, Math.min(dia, ultimo));
    return Resumen.aClave(f);
  },

  // Movimientos que ya pagaron cada vencimiento
  pagados() {
    const set = new Set();
    Almacen.leerMovimientos().forEach(m => { if (m.vencimiento && !m.parcial) set.add(m.vencimiento); });
    return set;
  },

  // v156 · Lo pagado de una factura cuando dijiste que falta el resto (parcial): { clave: suma }
  abonos() {
    const s = {};
    Almacen.leerMovimientos().forEach(m => { if (m.vencimiento && m.parcial) s[m.vencimiento] = redondear((s[m.vencimiento] || 0) + m.monto); });
    return s;
  },
  // Aplica lo abonado a una parte: queda por pagar solo lo que falta
  conAbono(p, ab) {
    if (!(ab > 0) || p.pagado) return p;
    const falta = redondear(p.monto - ab);
    return falta > 0.005 ? { ...p, monto: falta, abonado: ab } : { ...p, pagado: true };
  },

  // Facturas mensuales de mis datos (fuera de la renta): su letra en el calendario y la categoría con que se registran.
  // Las que no estén aquí también funcionan (sin letra, categoría "Otros").
  DE_DATOS: { luz: { letra: "L", categoria: "Luz" }, internet: { letra: "I", categoria: "Internet" }, telefono: { letra: "T", categoria: "Teléfono" } },

  // Las facturas mensuales de mis datos con día de vencimiento (luz, internet, teléfono...), en el orden de DE_DATOS
  facturasDeDatos(datos = Datos.actual) {
    const conocidas = Object.keys(this.DE_DATOS);
    return datos.gastosFijos.filter(g => g.frecuencia === "mensual" && !g.propio && g.id !== "renta" && g.venceDia)
      .sort((a, b) => (conocidas.indexOf(a.id) + 1 || 99) - (conocidas.indexOf(b.id) + 1 || 99));
  },

  // ¿Es una factura mensual (de mis datos o de Pagos fijos)? Va en el sobre de servicios
  esFactura(item) {
    return !!item.propio || this.facturasDeDatos().some(g => g.id === item.id);
  },

  // Las partes de una factura en una fecha: el monto que vale ese día (o el recibo si varía) y, si hay plan de pagos, su cuota aparte
  partesFactura(g, def, fecha) {
    const accion = { tipo: "gasto", categoria: def.categoria };
    const varia = Recibos.varia(g);
    const base = this.montoEn(g, fecha);
    const rec = fecha && Recibos.admite(g) ? Recibos.delMes(g.id, fecha.slice(0, 7)) : null;
    const r = rec ? { monto: rec.monto, estimado: false, recibo: rec }
      : varia && fecha ? Recibos.monto(g.id, base, fecha.slice(0, 7)) : { monto: base, estimado: false };
    const marca = varia || rec ? { estimado: r.estimado, variable: true, pagoId: g.id, conRecibo: !!rec }
      : Recibos.admite(g) ? { pagoId: g.id, admite: true } : {};
    if (!g.partes) return [{ nombre: g.nombre, monto: r.monto, ...marca, accion }];
    // Con plan de pagos (la luz): el consumo (sin recibos, el de tus datos; con recibos, el recibo menos la cuota) y la cuota del plan
    const saldoPlan = g.deudaPlan ? Datos.saldoDeuda(g.deudaPlan) : 0;
    const consumo = r.recibo || r.promedio ? Math.max(0, redondear(r.monto - (g.partes.cuotaPlan || 0))) : g.partes.consumo;
    const p = [{ nombre: `${g.nombre} – consumo`, monto: consumo, ...marca, accion }];
    const cuota = Math.min(g.partes.cuotaPlan, Math.max(0, saldoPlan));
    if (cuota > 0) p.push({ nombre: `${g.nombre} – cuota del plan`, monto: cuota, accion: { tipo: "pagoDeuda", deudaId: g.deudaPlan } });
    return p;
  },

  // Definiciones mensuales: qué vence, qué día y cómo se registra el pago
  mensuales() {
    const lista = [];
    const renta = this.gasto("renta");
    if (renta) lista.push({
      id: "renta", letra: "R", nombre: "Renta", dia: renta.venceDia || 1, orden: 1,
      partes: fecha => {
        const rec = fecha ? Recibos.delMes("renta", fecha.slice(0, 7)) : null;
        return [{ nombre: "Renta", monto: rec ? rec.monto : renta.monto, pagoId: "renta", admite: true, conRecibo: !!rec,
                  accion: { tipo: "pagoDeuda", deudaId: Plan.ID_DEUDA_RENTA } }];
      }
    });
    // Paso 5: las facturas de mis datos (luz, internet, teléfono y cualquier otro pago mensual) salen de una
    // sola lista y se calculan igual: el monto vigente ese día, el recibo si varía, y la cuota del plan si hay.
    this.facturasDeDatos().forEach(g => {
      const def = this.DE_DATOS[g.id] || { letra: "", categoria: "Otros" };
      lista.push({ id: g.id, letra: def.letra, nombre: g.nombre, dia: g.venceDia, orden: 10, partes: fecha => this.partesFactura(g, def, fecha) });
    });
    return lista;
  },

  // Lo que se puede mover (la renta del mes, en la cuenta) y los pagos fijos que agregué yo
  MOVIBLES_BASE: ["prestamo", "renta", "deudaInternet"],
  get MOVIBLES() { return [...this.facturasDeDatos().map(g => g.id), ...this.MOVIBLES_BASE, ...Almacen.leerPagosPropios().map(p => p.id)]; },

  // Pagos movidos guardados (+ uno que "Mover este pago" solo está probando, sin guardarlo)
  _simular: null,
  movidos() {
    return { ...Almacen.leerPagosMovidos(), ...(this._simular || {}) };
  },

  // Préstamo: si al moverlo elegiste que los pagos que siguen se corran, esas semanas quedan sin pago
  saltosPrestamo() {
    return Object.entries(this.movidos()).filter(([k, v]) => k.startsWith("prestamo@") && v.correr && v.partes && v.partes.length)
      .map(([k, v]) => {
        const F = k.split("@")[1];
        const ultima = v.partes.map(p => p.fecha).sort().slice(-1)[0];
        const semanas = Math.max(0, Math.ceil(Jornadas.diasEntre(F, ultima) / 7));
        return { desde: F, hasta: Jornadas.sumarDias(F, 7 * semanas) };
      });
  },

  // Clave con la que "Mover este pago" conoce este pago (la renta: por el día 1 en que vence)
  claveMover(item) {
    return item.id === "renta" ? `renta@${item.fecha}` : item.claveMov;
  },

  // Todos los vencimientos entre dos fechas, con los pagos movidos (Bloque 12) ya en su fecha nueva.
  // Cada uno trae "claveMov" (id@fecha original) y, si se movió, "movido".
  // v131 · Guardado en su misma fecha (sin dividir ni recargo): cuenta igual, pero no se dice "movido" ni que falta acordarlo.
  // El registro se respeta: en la renta hace que la cuenta la ponga el día 1 y no el viernes anterior.
  mismaFecha(m) {
    return !!m && (m.partes || []).length === 1 && m.partes[0].fecha === m.fechaOriginal && !(m.recargo > 0);
  },

  entre(desde, hasta) {
    const movidos = this.movidos();
    const originales = Object.values(movidos).map(m => m.fechaOriginal);
    const desdeAmplio = [desde, ...originales].sort()[0];
    const hastaAmplio = [hasta, ...originales].sort().slice(-1)[0];
    const pagados = this.pagados(), abonos = this.abonos();
    const items = [];
    this.entreBase(desdeAmplio, hastaAmplio).forEach(item => {
      // Las deudas de pago inmediato (internet atrasado) salen "hoy" cada día: su clave no lleva fecha
      item.claveMov = item.inmediato ? `${item.id}@inmediato` : `${item.id}@${item.fecha}`;
      let m = this.MOVIBLES.includes(item.id) && movidos[item.claveMov];
      if (!m) { items.push(item); return; }
      if (item.inmediato) m = this.repartirInmediato(item, m);
      const info = { fechaOriginal: m.fechaOriginal, acordado: !!m.acordado, nota: m.nota || "", dividido: m.partes.length > 1, igual: this.mismaFecha(m) };
      if (m.partes.length === 1) {
        items.push({ ...item, fecha: m.partes[0].fecha, movido: info });
      } else {
        const accion = item.partes[0].accion;
        let pago = item.partes[0].abonado || 0; // la renta: lo ya pagado baja primero las primeras partes
        m.partes.forEach((pt, i) => {
          const clave = `${item.claveMov}#${i + 1}`, usa = redondear(Math.min(pago, pt.monto)), renta = item.partes[0].saldada !== undefined;
          pago = redondear(pago - usa);
          const lista = renta ? item.partes[0].saldada || pt.monto - usa < 0.005 : !item.inmediato && pagados.has(clave);
          items.push({ ...item, fecha: pt.fecha, movido: { ...info, parte: i + 1 },
            partes: [this.conAbono({ nombre: `${item.nombre} (parte ${i + 1} de ${m.partes.length})`, monto: renta && !lista ? redondear(pt.monto - usa) : pt.monto, accion, clave,
                       sinClave: !!item.inmediato, pagado: lista, ...(renta && !lista && usa > 0.005 ? { abonado: usa } : {}) }, renta ? 0 : abonos[clave])] });
        });
      }
      // Recargo acordado al mover un pago (ej.: préstamo de una persona): línea aparte en la última fecha.
      // "Ya lo pagué" lo registra como gasto, no como pago de la deuda.
      if (m.recargo > 0) {
        const fecha = m.partes.map(p => p.fecha).sort().slice(-1)[0];
        const clave = `recargo-${item.claveMov}`;
        items.push({ id: "recargo", letra: "", nombre: `Recargo de ${item.nombre} (acordado)`, orden: 21, fecha, claveMov: clave,
          partes: [{ nombre: `Recargo de ${item.nombre} (acordado)`, monto: m.recargo, clave, pagado: pagados.has(clave),
                     accion: { tipo: "gasto", categoria: "Otros" } }] });
      }
    });
    // Bloque 15: gastos planeados con fecha elegida (cada parte en su fecha), menos lo ya comprado
    Almacen.leerPlaneados().filter(g => g.elegido && g.elegido.length).forEach(g => {
      g.elegido.forEach((pt, i) => {
        if (!Planeados.activa(g, i)) return; // comprada, saltada o retirada
        const varias = g.elegido.length > 1 && !Planeados.repetido(g);
        const nombre = `${g.nombre}${varias ? ` (parte ${i + 1} de ${g.elegido.length})` : ""}`;
        items.push({ id: "planeado", pasado: pt.fecha < hoy() && Planeados.sinHacer(g) !== i, planeadoId: g.id, parte: i, planeado: true, letra: "P", orden: 15, fecha: pt.fecha, nombre,
          claveMov: `planeado-${g.id}#${i}@${pt.fecha}`,
          partes: [{ nombre: `${nombre} (planeado)`, monto: pt.monto, clave: `planeado-${g.id}#${i}`, sinClave: true,
                     accion: { tipo: "gasto", categoria: g.categoria, planeadoId: g.id, parte: i } }] });
      });
    });
    return [...items.filter(i => i.fecha >= desde && i.fecha <= hasta), ...Cuentas.items(desde, hasta)]
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);
  },

  // Fechas y montos de los pagos planeados a deudas. Lo ya pagado (con "Ya lo pagué") se ve como pagado;
  // lo demás se limita a lo que se debe (en la renta: lo atrasado).
  // v155 · El que no se pagó en su día NO desaparece: sigue pendiente (vencido) hasta que se pague, se quite en Debo o se planee otro.
  // De uno que se repite solo queda la última vez, para que no se junten varias de golpe.
  pagosPlaneadosDeuda(desde, hasta, pagados = this.pagados()) {
    const hoyClave = hoy();
    const fechas = [];
    Almacen.leerPlanesDeuda().forEach(pl => {
      if (pl.frecuencia === "una") { fechas.push({ pl, fecha: pl.desde }); return; }
      for (let f = pl.desde; f <= (pl.hasta || pl.desde); f = Jornadas.sumarDias(f, 7)) fechas.push({ pl, fecha: f });
    });
    const resta = {};
    const salida = [];
    const atras = this.desdeVencidos(hoyClave), pagosDe = {}, planes = Almacen.leerPlanesDeuda();
    // Lo que le pagaste a esa deuda sin tocar "Ya lo pagué", desde 6 días antes de la fecha y después de planearlo
    const abonado = (pl, fecha) => (pagosDe[pl.deudaId] = pagosDe[pl.deudaId] || Almacen.leerMovimientos().filter(m => m.tipo === "pagoDeuda" && m.deudaId === pl.deudaId && !m.vencimiento && (!m.rentaMes || m.rentaMes === "atrasada")))
      .filter(m => m.fecha >= Jornadas.sumarDias(fecha, -6) && m.fecha <= hoyClave && (m.creado || "") > (pl.creado || "")).reduce((s, m) => s + m.monto, 0);
    const ultima = {};
    fechas.forEach(({ pl, fecha }) => { if (fecha < hoyClave && fecha > (ultima[pl.id] || "")) ultima[pl.id] = fecha; });
    fechas.sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach(({ pl, fecha }) => {
      const d = Datos.deudas().find(x => x.id === pl.deudaId);
      if (!d) return;
      const clave = `plandeuda-${pl.id}@${fecha}`;
      const item = monto => ({ id: "plandeuda", deudaId: d.id, letra: "", nombre: `${d.nombre} (pago planeado)`, orden: 12,
        partes: [{ nombre: `${d.nombre} (pago planeado)`, monto, clave, exacto: true, accion: { tipo: "pagoDeuda", deudaId: d.id } }] });
      if (pagados.has(clave)) { if (fecha >= desde && fecha <= hasta) salida.push({ item: item(pl.monto), fecha }); return; }
      if (fecha < hoyClave && (fecha !== ultima[pl.id] || planes.some(x => x.deudaId === pl.deudaId && x.id !== pl.id && Datos.claveDe(new Date(x.creado || 0)) > fecha))) return;
      if (resta[d.id] == null) resta[d.id] = Math.max(0, Datos.saldoReparto(d.id));
      const monto = redondear(Math.min(pl.monto - (fecha <= hoyClave ? abonado(pl, fecha) : 0), resta[d.id]));
      if (monto <= 0.005) return;
      resta[d.id] = redondear(resta[d.id] - monto);
      const ve = fecha < atras ? atras : fecha; // uno muy viejo también se ve: va al primer día que se mira
      if (ve >= desde && ve <= hasta) salida.push({ item: { ...item(monto), vencio: fecha }, fecha: ve });
    });
    return salida;
  },

  // Deuda inmediata movida: las partes se ajustan a lo que se debe HOY (lo pagado baja primero las
  // primeras partes) y una parte cuya fecha ya pasó sin pagarse vuelve a hoy
  repartirInmediato(item, m) {
    const hoyClave = hoy();
    let queda = item.partes[0].monto;
    const partes = m.partes.map(pt => ({ ...pt })).reverse().map(pt => {
      const monto = redondear(Math.min(pt.monto, queda));
      queda = redondear(queda - monto);
      return { fecha: pt.fecha < hoyClave ? hoyClave : pt.fecha, monto };
    }).reverse();
    if (queda > 0.005) partes[0].monto = redondear(partes[0].monto + queda);
    return { ...m, partes: partes.filter(pt => pt.monto > 0.005) };
  },

  // Un pago ya vencido que se registró como gasto normal (sin tocar "Ya lo pagué") cuenta como pagado si hay un gasto de
  // la MISMA categoría (o un pago a la misma deuda) en los 7 días antes del vencimiento o después, de monto parecido (50 %–150 %).
  // La categoría "Otros" no se empareja (daría falsos positivos). Contarlo de más es el error seguro.
  // v156 · En una factura solo se da por pagada sola si el monto es el mismo; si solo se parece, se pregunta (posible).
  pagadoSinClave(p, fecha, total) { return !!this.parecido(p, fecha, true, null, total); },
  posible(p, fecha, clave) { const m = p.accion && p.accion.tipo === "gasto" && this.parecido(p, fecha, false, clave); return m ? m.id : null; },
  // total: la factura entera (la luz: consumo + cuota del plan), por si se anotó todo junto
  parecido(p, fecha, seguro, clave, total = p.monto) {
    const a = p.accion || {};
    if (a.tipo === "gasto" && (!a.categoria || a.categoria === "Otros")) return null;
    if (a.tipo !== "gasto" && a.tipo !== "pagoDeuda") return null;
    const igual = seguro && a.tipo === "gasto", cerca = Jornadas.sumarDias(fecha, 20); // uno de mucho después puede ser el del mes que sigue
    const desde = Jornadas.sumarDias(fecha, -7), hasta = igual && cerca < hoy() ? cerca : hoy();
    return Almacen.leerMovimientos().filter(m => !m.vencimiento && !m.planeadoId && m.fecha >= desde && m.fecha <= hasta &&
      (a.tipo === "gasto" ? m.tipo === "gasto" && m.categoria === a.categoria : m.tipo === "pagoDeuda" && m.deudaId === a.deudaId) &&
      (igual ? Math.abs(m.monto - p.monto) < 0.01 || Math.abs(m.monto - total) < 0.01 : m.monto >= p.monto * 0.5 && m.monto <= p.monto * 1.5) && !(clave && (m.noEs || []).includes(clave)))
      .sort((x, y) => Math.abs(x.monto - p.monto) - Math.abs(y.monto - p.monto))[0] || null;
  },

  // Vencimientos según las fechas normales (sin mover)
  entreBase(desde, hasta) {
    const hoyClave = hoy();
    const pagados = this.pagados(), abonos = this.abonos();
    const items = [];
    let meses = null; // los meses de renta, una sola vez
    const agregar = (item, fecha) => {
      item.fecha = fecha;
      const total = redondear(item.partes.reduce((s, p) => s + p.monto, 0));
      item.partes = item.partes.map((p, i) => {
        const clave = p.clave || `${item.id}-${i}@${fecha}`;
        if (p.saldada !== undefined) return { ...p, clave, pagado: p.saldada }; // la renta: según lo que falta, no si hay un pago
        if (p.exacto) return { ...p, clave, pagado: pagados.has(clave) };
        if (p.sinClave) return { ...p, clave, pagado: false };
        if (abonos[clave] && !pagados.has(clave)) return this.conAbono({ ...p, clave, pagado: false }, abonos[clave]);
        const pagado = pagados.has(clave) || (fecha < hoyClave && this.pagadoSinClave(p, fecha, total));
        return { ...p, clave, pagado, posible: !pagado && fecha < hoyClave ? this.posible(p, fecha, clave) : null };
      });
      items.push(item);
    };

    // Mensuales (renta, luz, internet, teléfono)
    const inicio = Jornadas.aFecha(desde);
    for (let a = inicio.getFullYear(), m = inicio.getMonth(); ; m++) {
      const primero = new Date(a, m, 1);
      const clavePrimero = Resumen.aClave(primero);
      if (clavePrimero > hasta) break;
      // Bloque 17: el día y el monto salen de las cifras que valen ese mes / ese día
      Datos.conFecha(clavePrimero, () => this.mensuales()).forEach(def => {
        const fecha = this.fechaDelMes(primero.getFullYear(), primero.getMonth(), def.dia);
        if (fecha >= desde && fecha <= hasta) {
          const delDia = Datos.conFecha(fecha, () => {
            const d2 = this.mensuales().find(x => x.id === def.id) || def;
            return { nombre: d2.nombre, partes: d2.partes(fecha) };
          });
          if (def.id === "renta") { // v155 · pagada solo si no falta nada; si pagaste una parte, queda lo que falta
            meses = meses || Proyeccion.rentaMeses(hoyClave, hasta > hoyClave ? hasta : hoyClave, true);
            const c = meses.find(x => x.fecha.slice(0, 7) === fecha.slice(0, 7));
            if (c) delDia.partes = delDia.partes.map(p => { const ya = c.pendiente <= 0.005; return { ...p, saldada: ya, monto: ya ? c.monto : c.pendiente, abonado: c.pagado }; });
          }
          // Si anotaste la factura con su fecha de vencimiento, esa fecha manda sobre el día de tus datos
          agregar({ id: def.id, letra: def.letra, nombre: delDia.nombre, orden: def.orden, partes: delDia.partes }, Recibos.venceDe(def.id, fecha.slice(0, 7), fecha));
        }
      });

      // Pagos fijos que agregué yo (Más → Pagos fijos): esenciales primero, suscripciones después
      Almacen.leerPagosPropios().forEach(p => {
        const v = ReglasPago.vencimientoEnMes(p, primero.getFullYear(), primero.getMonth());
        if (!v || v.fecha < desde || v.fecha > hasta) return;
        agregar({ id: p.id, letra: p.grupo === "suscripcion" ? "S" : "E", nombre: p.nombre, orden: p.grupo === "suscripcion" ? 11 : 10,
          propio: true, grupo: p.grupo, variable: !!p.variable,
          partes: [(() => {
            const r = p.variable ? Recibos.monto(p.id, v.monto, v.fecha.slice(0, 7)) : { monto: v.monto, estimado: false };
            return { nombre: p.nombre, monto: r.monto, estimado: !!p.variable && r.estimado, variable: !!p.variable, pagoId: p.id,
                     accion: { tipo: "gasto", categoria: p.categoria || "Otros" } };
          })()] }, v.fecha);
      });

      // Día 15: alerta (solo si queda saldo de renta)
      const diaLegal = Calendario.diaDelMes("accionLegal", 15);
      const fecha15 = this.fechaDelMes(primero.getFullYear(), primero.getMonth(), diaLegal);
      const saldoRenta = Datos.saldoDeudaVista(Plan.ID_DEUDA_RENTA);
      if (fecha15 >= desde && fecha15 <= hasta && fecha15 >= hoyClave && saldoRenta > 0) {
        agregar({
          id: "accionLegal", letra: "", nombre: `Día ${diaLegal}: acción legal si queda saldo de renta`, orden: 0, alerta: true,
          partes: [{ nombre: `Día ${diaLegal}: acción legal si queda saldo de renta (saldo ${dinero(saldoRenta)})`,
                     monto: saldoRenta, alerta: true, sinClave: true,
                     accion: { tipo: "pagoDeuda", deudaId: Plan.ID_DEUDA_RENTA } }]
        }, fecha15);
      }
    }

    // Deudas de pago inmediato (ej.: internet atrasado): vencen hoy mientras tengan saldo
    if (hoyClave >= desde && hoyClave <= hasta) {
      Datos.deudas().filter(d => d.venceInmediato).forEach(d => {
        const saldo = Datos.saldoDeuda(d.id);
        if (saldo > 0) agregar({
          id: d.id, letra: d.id === "deudaInternet" ? "I" : "", nombre: d.nombre, orden: d.prioridad || 5, inmediato: true,
          partes: [{ nombre: d.nombre, monto: saldo, sinClave: true, accion: { tipo: "pagoDeuda", deudaId: d.id } }]
        }, hoyClave);
      });
    }

    // Pagos planeados a deudas ("Planear pagos"): en sus fechas, hasta lo que se deba
    this.pagosPlaneadosDeuda(desde, hasta, pagados).forEach(x => agregar(x.item, x.fecha));

    // Préstamo semanal: cada día de cobro, desde hoy, mientras tenga saldo
    const gp = this.gasto(Plan.ID_GASTO_PRESTAMO);
    if (gp) {
      let resta = Math.max(0, Datos.saldoDeuda(Plan.ID_DEUDA_PRESTAMO));
      const saltos = this.saltosPrestamo();
      const diaCobro = Calendario.diaDeCobro();
      // Desde el día de cobro de hace poco (DIAS_ATRAS): un pago del viernes que no hiciste sigue pendiente (vencido)
      // en vez de desaparecer el sábado. El total de pagos no cambia: se calcula con el saldo de la deuda.
      // Solo el viernes de hace poco (5 días): el saldo de la deuda ya dice cuántos pagos faltan, y un pago de antes de
      // registrarlo con "Ya lo pagué" no se puede saber si se hizo (se pondría de más). Lo que no pagues pasa al final.
      const atras = [Jornadas.sumarDias(hoyClave, -5), this.desdeVencidos(hoyClave)].sort()[1];
      let f = Jornadas.sumarDias(atras, (diaCobro - Jornadas.aFecha(atras).getDay() + 7) % 7);
      for (; f <= hasta; f = Jornadas.sumarDias(f, 7)) {
        const clave = `prestamo-0@${f}`;
        if (pagados.has(clave)) {
          if (f >= desde) agregar({ id: "prestamo", letra: "", nombre: gp.nombre, orden: 20,
            partes: [{ nombre: gp.nombre, monto: gp.monto, clave, accion: { tipo: "pagoDeuda", deudaId: Plan.ID_DEUDA_PRESTAMO } }] }, f);
          continue;
        }
        if (saltos.some(x => f > x.desde && f <= x.hasta)) continue; // semana corrida: sin pago
        if (f < hoyClave && this.pagadoSinClave({ monto: gp.monto, accion: { tipo: "pagoDeuda", deudaId: Plan.ID_DEUDA_PRESTAMO } }, f)) {
          if (f >= desde) agregar({ id: "prestamo", letra: "", nombre: gp.nombre, orden: 20,
            partes: [{ nombre: gp.nombre, monto: gp.monto, clave, accion: { tipo: "pagoDeuda", deudaId: Plan.ID_DEUDA_PRESTAMO } }] }, f);
          continue; // ya se pagó sin "Ya lo pagué": no vuelve a restar del saldo
        }
        if (resta <= 0.005) break;
        const monto = Math.min(gp.monto, resta);
        resta = redondear(resta - monto);
        if (f >= desde) agregar({ id: "prestamo", letra: "", nombre: gp.nombre, orden: 20,
          partes: [{ nombre: gp.nombre, monto, clave, accion: { tipo: "pagoDeuda", deudaId: Plan.ID_DEUDA_PRESTAMO } }] }, f);
      }
    }

    return items.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.orden - b.orden);
  },

  delDia(fecha) {
    return this.entre(fecha, fecha);
  },

  diasHasta(fecha) {
    return Jornadas.diasEntre(hoy(), fecha);
  },

  textoCuando(dias) {
    if (dias === 0) return "vence hoy";
    if (dias === 1) return "vence mañana";
    if (dias > 1) return `en ${dias} días`;
    return dias === -1 ? "venció ayer" : `venció hace ${-dias} días`;
  },

  // Fecha corta para la fila: "Venció hace 2 días", "Vence mañana" o "Vie 13 nov"
  cuandoCorto(fecha, dias) {
    if (dias <= 1) { const t = this.textoCuando(dias); return t.charAt(0).toUpperCase() + t.slice(1); }
    // Formato propio (pagos.js carga antes que futuro.js): "Vie 13 nov"
    const c = Jornadas.aFecha(fecha).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").replace(",", "");
    return c.charAt(0).toUpperCase() + c.slice(1);
  },

  // ---------- Tarjeta "Próximos pagos" ----------
  mostrar() {
    const hoyClave = hoy();
    const desde = this.desdeVencidos(hoyClave);
    const hasta = Jornadas.sumarDias(hoyClave, this.DIAS_ADELANTE);
    const filas = [];
    // La renta que se debe se ve hasta que se pague, aunque tenga más de un mes
    const vieja = Proyeccion.rentaMeses().find(c => c.vencida && c.fecha < desde);
    const viejas = vieja ? this.entre(vieja.fecha, Jornadas.sumarDias(desde, -1)).filter(i => i.id === "renta") : [];
    [...viejas, ...this.entre(desde, hasta)].forEach(item => item.partes.forEach(p => {
      const dias = this.diasHasta(item.vencio || item.fecha);
      if (dias < 0 && (p.pagado || item.pasado)) return; // lo pagado que ya pasó no hace falta verlo
      filas.push({ item, p, dias });
    }));
    // v156 · Lo que espera una respuesta va primero: en Hoy solo se ven las primeras filas
    const pregunta = f => f.p.posible || (f.item.planeado && f.dias < 0) ? 0 : 1;
    filas.sort((x, y) => pregunta(x) - pregunta(y));

    $("proximos-pagos").innerHTML = filas.length === 0
      ? `<p class="vacio">No hay pagos en los próximos ${this.DIAS_ADELANTE} días.</p>`
      : filas.map(({ item, p, dias }) => {
          const sinAcuerdo = item.movido && !item.movido.igual && !item.movido.acordado && !p.pagado;
          // Deuda atrasada sin fecha (internet atrasado): se ve, pero no se exige hoy
          const sinFecha = item.inmediato && !item.movido;
          const color = p.pagado ? "pagado" : sinFecha ? "" : dias <= 3 ? "rojo" : dias <= 7 || sinAcuerdo ? "amarillo" : "";
          const simbolo = p.pagado ? "✓" : sinFecha ? "" : dias <= 3 ? "⚠" : dias <= 7 ? "!" : "";
          // Bloque 12: "Mover" en luz, teléfono e internet que no alcanzan (o ya movidos)
          const puedeMover = !p.pagado && this.MOVIBLES.includes(item.id) && typeof Mover !== "undefined"
            && !!Mover.pagoOriginal(this.claveMover(item));
          if (item.planeado) {
            return `
            <li class="pago-fila ${dias <= 3 ? "amarillo" : ""}">
              <div class="mov-info">
                <div class="mov-tipo">${escapar(item.nombre)} <span class="marca-planeado">planeado</span></div>
                <div class="mov-detalle">${this.cuandoCorto(item.fecha, dias).replace("Vence", "Toca").replace("Venció", "Tocaba")}${dias < 0 ? ". ¿Lo hiciste?" : ""}</div>
              </div>
              <div class="pago-lado">
                <span class="mov-monto">${dineroCorto(p.monto)}</span>
                <button class="boton-chico lleno" data-pagar-venc="${escapar(p.clave)}">Ya lo compré</button>
              </div>
            </li>`;
          }
          const recibo = (p.variable || p.admite) && !p.pagado
            ? `<button class="boton-chico" data-recibo="${escapar(p.pagoId)}" data-recibo-mes="${item.fecha.slice(0, 7)}">${p.conRecibo || !(p.estimado || p.admite) ? "Cambiar recibo" : "Llegó el recibo"}</button>` : "";
          const boton = p.pagado
            ? `<span class="pago-hecho">✓ Pagado</span>`
            : `<button class="boton-chico lleno" data-pagar-venc="${escapar(p.clave)}">Ya lo pagué</button>` + recibo +
              (puedeMover ? `<button class="boton-chico" data-mover="${escapar(this.claveMover(item))}">Mover</button>` : "") +
              (item.id === "plandeuda" ? `<button class="boton-chico" data-plan-ver="${escapar(item.deudaId)}">Cambiarlo o quitarlo</button>` : "");
          const movido = item.movido && !item.movido.igual
            ? `<div class="mov-detalle"><span class="marca-movido">movido</span> del ${Jornadas.textoDia(item.movido.fechaOriginal).toLowerCase()}</div>` +
              (sinAcuerdo ? `<div class="aviso-movido">⚠ Falta acordarlo con la empresa</div>` : "")
            : "";
          return `
            <li class="pago-fila ${color}">
              <div class="mov-info">
                <div class="mov-tipo">${simbolo ? `<span aria-hidden="true">${simbolo}</span> ` : ""}${escapar(p.nombre)}</div>
                <div class="mov-detalle">${sinFecha ? "Sin fecha · págalo cuando puedas" : this.cuandoCorto(item.fecha, dias)}${p.estimado && !p.pagado ? ' · <span class="marca-estimado">estimado</span>' : ""}${p.abonado > 0.005 && !p.pagado ? `. Pagaste ${dinero(p.abonado)}` : ""}${!p.pagado && Comisiones.de(Comisiones.deItem(item, p)) > 0 ? `. Más ${dinero(Comisiones.de(Comisiones.deItem(item, p)))} de comisión` : ""}${p.posible ? ". ¿Ya lo pagaste?" : ""}</div>
                ${movido}
              </div>
              <div class="pago-lado">
                <span class="mov-monto">${dineroCorto(p.monto)}</span>
                <svg class="pago-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                ${boton}
              </div>
            </li>`;
        }).join("");
    this._filas = filas;
    if (typeof Metas !== "undefined") Metas.enLoQueViene(this); // v128: el aporte que toca y lo juntado de las metas
  },

  // v156 · Pagaste menos de lo que dice la factura: ¿falta el resto o llegó por menos? Devuelve true si falta.
  // No se pregunta si el monto de la app es solo un estimado, ni en deudas (lo que no pagas sigue en su saldo).
  async faltaResto(clave, monto) {
    const f = (this._filas || []).find(x => x.p.clave === clave), p = f && f.p;
    if (!p || p.pagado || p.estimado || p.accion.tipo !== "gasto" || p.accion.planeadoId || f.item.id === "recargo" || p.monto - monto < 1) return false;
    const resto = redondear(p.monto - monto);
    return preguntar({ titulo: "¿Falta pagar el resto?", filas: [[p.nombre.replace(/\s*\(.*\)$/, ""), dinero(p.monto)], ["Pagaste", dinero(monto)], ["Diferencia", dinero(resto)]] }, `Sí, me faltan ${dinero(resto)}`, "No, llegó por menos");
  },

  // "Ya lo pagué": abre el formulario del Bloque 2 con el monto (editable)
  pagar(clave) {
    const fila = (this._filas || []).find(f => f.p.clave === clave);
    if (!fila) return;
    const { accion, monto, sinClave } = fila.p;
    const extra = accion.planeadoId ? { planeadoId: accion.planeadoId, planeadoParte: accion.parte }
      : sinClave ? null : { vencimiento: clave };
    if (accion.tipo === "gasto") {
      abrirFormulario("gasto", { categoria: accion.categoria, monto, extra });
    } else {
      const saldo = accion.deudaId === Plan.ID_DEUDA_RENTA ? Proyeccion.topeRenta((/@(\d{4}-\d{2})/.exec(/^renta/.test(clave) ? clave : "") || [])[1]) : Datos.saldoDeuda(accion.deudaId);
      abrirFormulario("pagoDeuda", { deudaId: accion.deudaId, monto: Math.min(monto, saldo), extra });
    }
  },

  iniciar() {
    $("proximos-pagos").addEventListener("click", e => {
      const b = e.target.closest("[data-pagar-venc]");
      if (b) this.pagar(b.dataset.pagarVenc);
      const m = e.target.closest("[data-mover]");
      if (m) Mover.abrir(m.dataset.mover, "pantalla-inicio");
      const pv = e.target.closest("[data-plan-ver]"); // un pago planeado a una deuda se cambia o se quita en Debo
      if (pv) { if (typeof Debo !== "undefined") Debo.abiertas.add(pv.dataset.planVer); Nav.ir("deudas"); const d = $("dx-" + pv.dataset.planVer); if (d) d.scrollIntoView({ block: "center" }); }
      const rc = e.target.closest("[data-recibo]");
      if (rc) PagosFijos.abrirRecibo(rc.dataset.recibo, rc.dataset.reciboMes);
    });
    window.addEventListener("movimientos-cambiaron", () => this.mostrar());
    this.mostrar();
  }
};

if (Datos.actual) Vencimientos.iniciar();
