/*
 * GASTOS PLANEADOS (Bloque 15)
 * Lista, formulario y pantalla "¿Cuándo lo compro?".
 * Cada día se evalúa con la misma cuenta de proyeccion.js: el gasto planeado se resta ese día
 * y se mira si algún día queda bajo cero y si se corren las fechas de las deudas.
 * Elegir una fecha guarda el plan; el gasto entra en proyeccion.js (vía Próximos pagos) desde ese momento.
 * "Ya lo compré" registra un gasto con el formulario de "Gasté" y deja de contarse como planeado.
 */
const Planeados = {
  CATEGORIA_FIESTAS: "Navidad / Fiestas",
  actual: null,   // id del gasto planeado abierto en "¿Cuándo lo compro?"
  dia: null,      // día tocado
  partes: null,   // partes en edición [{ fecha, monto }]
  editando: null, // id en el formulario

  // ---------- Comprado (sale de los gastos registrados, para no duplicar) ----------
  // Lo comprado de cada gasto planeado, de una sola lectura de los movimientos (se renueva solo si cambian). Antes cada parte volvía a leerlos
  // todos: con un gasto que se repite (100 partes) la cuenta se hacía lenta.
  _movs: { crudo: null, porPlaneado: null },
  compradas(g) {
    let crudo = "";
    try { crudo = localStorage.getItem(Almacen.prefijo + "movimientos") || ""; } catch (e) { /* sin almacenamiento */ }
    if (this._movs.crudo !== crudo || !this._movs.porPlaneado) {
      const m = new Map();
      Almacen.leerMovimientos().forEach(x => {
        if (!x.planeadoId) return;
        let e = m.get(x.planeadoId);
        if (!e) m.set(x.planeadoId, e = { todo: false, partes: new Set() });
        if (x.planeadoParte === "todo") e.todo = true; else e.partes.add(x.planeadoParte);
      });
      this._movs = { crudo, porPlaneado: m };
    }
    return this._movs.porPlaneado.get(g.id) || { todo: false, partes: new Set() };
  },

  parteComprada(g, i) {
    const c = this.compradas(g);
    return c.todo || c.partes.has(i);
  },

  // Una parte cuenta (en la cuenta, en la lista, en "¿cabe?") si no está comprada, ni saltada, ni retirada por un cambio de la repetición
  activa(g, i) {
    const p = g.elegido && g.elegido[i];
    return !!p && !p.saltada && !p.retirada && !this.parteComprada(g, i);
  },

  comprado(g) {
    if (this.repetido(g)) {
      // Un gasto que se repite solo "termina" si tiene fecha final y ya no queda ninguna vez por delante
      return !!g.repite.hasta && !this.proxima(g) && !(g.elegido || []).some((p, i) => this.activa(g, i) && p.fecha >= hoy());
    }
    if (g.elegido && g.elegido.length) return g.elegido.every((_, i) => this.parteComprada(g, i));
    return Almacen.leerMovimientos().some(m => m.planeadoId === g.id);
  },

  pendiente(g) {
    if (this.repetido(g)) { const x = this.proxima(g); return x ? x.monto : 0; } // lo que toca comprar ahora: UNA vez
    if (g.elegido && g.elegido.length) return redondear(g.elegido.reduce((s, p, i) => s + (this.parteComprada(g, i) ? 0 : p.monto), 0));
    return g.monto;
  },

  estado(g) {
    if (this.comprado(g)) return { texto: g.repite ? "Terminó" : "Comprado", clase: "comprado" };
    if (this.esSobre(g)) return { texto: "Lo vas gastando cada semana", clase: "repite" };
    if (this.repetido(g)) return { texto: `Se repite cada ${g.repite.cada}`, clase: "repite" };
    if (g.elegido && g.elegido.length) return { texto: "Con fecha elegida", clase: "elegido" };
    return { texto: "Falta elegir cuándo comprarlo", clase: "sin" };
  },

  // ---------- 2.4 · Gastos que se repiten (cada semana / cada mes) ----------
  // Un gasto que se repite es un gasto planeado normal cuyas "partes" son todas las veces de los próximos 2 años
  // (así la cuenta, el calendario y "¿cabe?" las entienden sin código nuevo). Las partes solo se AGREGAN al final: el número
  // de cada parte es lo que usa un gasto registrado para saber qué vez compró, así que nunca se quitan ni se reordenan.
  //   repite: { cada: "semana" | "mes", desde, hasta | null }     parte: { fecha, monto, saltada?, retirada? }
  // saltada = "Saltar esta vez"; retirada = una vez que ya no va porque cambiaste la repetición. Se renueva solo al abrir la app.
  HORIZONTE_REPITE: 740,

  repetido(g) { return !!(g && g.repite && g.repite.cada); },

  // v136 · "Lo voy gastando" (g.sobre): un gasto semanal que se saca de a poco, como un sobre. Cada parte lleva la fecha del DOMINGO de su semana.
  // Lo que anotas de lunes a domingo con el nombre en la nota baja lo que queda; al terminar la semana lo que sobró se libera y empieza otra.
  esSobre(g) { return this.repetido(g) && !!g.sobre; },
  domingoDe(fecha) { return Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(fecha)), 6); },
  gastadoSobre(g, domingo = this.domingoDe(hoy())) {
    const lunes = Jornadas.sumarDias(domingo, -6), regla = { palabras: [g.nombre] };
    return redondear(Almacen.leerMovimientos().filter(m => m.fecha >= lunes && m.fecha <= domingo && Vigilante.entra(regla, m)).reduce((s, m) => s + m.monto, 0));
  },
  quedaSobre(g, p) { return p.fecha === this.domingoDe(hoy()) ? Math.max(0, redondear(p.monto - this.gastadoSobre(g, p.fecha))) : p.monto; },

  // Fechas de la repetición de hoy en adelante (hasta 740 días o la fecha final). Cada mes: el mismo día; si el mes es más corto, su último día.
  fechasRepite(r) {
    const hoyC = hoy(), fin = Jornadas.sumarDias(hoyC, this.HORIZONTE_REPITE);
    const tope = r.hasta && r.hasta < fin ? r.hasta : fin;
    const sale = [];
    if (r.cada === "semana") {
      for (let d = r.desde, n = 0; d <= tope && n < 500; d = Jornadas.sumarDias(d, 7), n++) if (d >= hoyC) sale.push(d);
    } else {
      const [a, m, dia] = r.desde.split("-").map(Number), dos = n => String(n).padStart(2, "0");
      for (let k = 0; k < 120; k++) {
        const y = a + Math.floor((m - 1 + k) / 12), mm = (m - 1 + k) % 12;
        const f = `${y}-${dos(mm + 1)}-${dos(Math.min(dia, new Date(y, mm + 1, 0).getDate()))}`;
        if (f > tope) break;
        if (f >= hoyC) sale.push(f);
      }
    }
    return sale;
  },

  // Las partes que debe tener el gasto: lo ya comprado, saltado o pasado se queda; lo que ya no corresponde se "retira"; se agrega lo que falta
  materializar(g) {
    const hoyC = hoy();
    const partes = (g.elegido || []).map(p => ({ ...p }));
    const sched = this.fechasRepite(g.repite);
    const vivas = new Set();
    partes.forEach((p, i) => {
      if (p.saltada || p.retirada || this.parteComprada(g, i) || p.fecha < hoyC) return;
      if (sched.includes(p.fecha) && Math.abs(p.monto - g.monto) < 0.005) vivas.add(p.fecha); else p.retirada = true;
    });
    const cubiertas = new Set(partes.filter((p, i) => p.saltada || (!p.retirada && this.parteComprada(g, i))).map(p => p.fecha));
    sched.forEach(d => { if (!vivas.has(d) && !cubiertas.has(d)) partes.push({ fecha: d, monto: g.monto }); });
    return partes;
  },

  // Al abrir la app: agrega las veces nuevas que ya entran en los 2 años. No escribe nada si no hay cambios (ni en "Solo ver").
  refrescar() {
    if (typeof Sync !== "undefined" && Sync.soloVer()) return;
    try {
      Almacen.leerPlaneados().filter(g => this.repetido(g)).forEach(g => {
        const nuevo = this.materializar(g);
        if (JSON.stringify(nuevo) !== JSON.stringify(g.elegido)) Almacen.guardarPlaneado({ id: g.id, elegido: nuevo });
      });
    } catch (e) { /* esto nunca debe romper la app */ }
  },

  // La vez que toca ahora: la primera sin comprar ni saltar desde hace menos de un periodo (así "Ya lo compré" también vale si te pasaste 1 día)
  proxima(g) {
    if (!this.repetido(g) || !g.elegido) return null;
    const desde = this.esSobre(g) ? hoy() : Jornadas.sumarDias(hoy(), -(g.repite.cada === "semana" ? 6 : 27)); // el sobre de la semana pasada ya se cerró
    let mejor = null;
    g.elegido.forEach((p, i) => { if (this.activa(g, i) && p.fecha >= desde && (!mejor || p.fecha < mejor.fecha)) mejor = { i, fecha: p.fecha, monto: p.monto }; });
    return mejor;
  },

  siguientes(g, n) {
    const px = this.proxima(g);
    return (g.elegido || []).filter((p, i) => this.activa(g, i) && px && p.fecha > px.fecha).map(p => p.fecha).sort().slice(0, n);
  },

  // "Saltar esta vez": esa vez no se cuenta y sigue la que viene (se puede deshacer)
  saltar(id) {
    const g = Almacen.leerPlaneados().find(x => x.id === id);
    const px = g && this.proxima(g);
    if (!px) return;
    const partes = g.elegido.map(p => ({ ...p }));
    partes[px.i].saltada = true;
    Almacen.guardarPlaneado({ id, elegido: partes });
    this.alCambiar();
    const sig = this.proxima(Almacen.leerPlaneados().find(x => x.id === id));
    Pantalla.aviso(sig ? `Saltado: vuelve el ${Futuro.diaCorto(sig.fecha)}` : "Saltado", 5000, { texto: "Deshacer", fn: () => {
      const g2 = Almacen.leerPlaneados().find(x => x.id === id);
      if (!g2 || !g2.elegido[px.i]) return;
      const otra = g2.elegido.map(p => ({ ...p }));
      delete otra[px.i].saltada;
      Almacen.guardarPlaneado({ id, elegido: otra });
      this.alCambiar("Listo: vuelve a contarse");
    } });
  },

  // Lo que lee el consejero: la regla y las próximas 8 veces (no las 100 de la cuenta)
  paraConsejero() {
    return Almacen.leerPlaneados().map(g => {
      if (!this.repetido(g)) return g;
      const proximas = (g.elegido || []).filter((p, i) => this.activa(g, i) && p.fecha >= hoy()).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 8);
      return { ...g, ...(this.esSobre(g) ? { gastadoEstaSemana: this.gastadoSobre(g) } : {}), elegido: proximas.map(p => ({ fecha: p.fecha, monto: p.monto })), vecesPorDelante: (g.elegido || []).filter((p, i) => this.activa(g, i) && p.fecha >= hoy()).length };
    });
  },

  sinFecha() {
    return Almacen.leerPlaneados().filter(g => !g.meta && !this.comprado(g) && !(g.elegido && g.elegido.length)).length; // una meta no lleva fecha elegida
  },

  // ---------- El motor: misma cuenta de proyeccion.js ----------
  // extra: { proteger, comidaExtrema, excluir } para medir el efecto de una opción sin aplicarla
  motor(g, extra = {}) {
    const escenario = Futuro.estado().escenario;
    const cheque = Escenarios.config()[escenario];
    // ¿Y si gasto…? (y la vista "¿Se puede comprar?"): mira 3 meses, igual que lo libre del Plan
    // Siempre 3 meses (o hasta la fecha límite y un mes más): antes un gasto con fecha límite se medía solo 30 días
    // y podía salir "No afecta nada" aunque dejara corta la renta del mes siguiente.
    const hastaLimite = g.fechaLimite ? Jornadas.diasEntre(hoy(), g.fechaLimite) + 35 : 0;
    const op = { chequeEscenario: cheque, excluirPlaneado: g.id, horizonte: Math.max(92, hastaLimite), ...extra };
    const pr = Proyeccion.calcular(op);
    const prLargo = Proyeccion.calcular({ ...op, horizonte: 730 });
    return { escenario, op, pr, prLargo, fechas: Object.keys(pr.porDia).sort(), _con: {} };
  },

  // ---------- Efecto del gasto: la cuenta SIN el gasto contra la cuenta CON el gasto ----------
  // Cambios de menos de $1 no cuentan (redondeo).
  TOLERANCIA: 1,
  NIVEL1: ["renta", "prestamo", "comida", "transporte"],

  // La proyección (proyeccion.js) con estos gastos puestos en sus días
  prCon(m, ajustes) {
    if (!ajustes.length) return m.pr;
    const clave = JSON.stringify(ajustes);
    if (!m._con[clave]) m._con[clave] = Proyeccion.calcular({ ...m.op,
      extras: ajustes.map(a => ({ fecha: a.fecha, monto: -a.monto, nombre: "Gasto planeado (prueba)" })) });
    return m._con[clave];
  },

  falta(pr, f) { return Math.max(0, -pr.porDia[f].saldoFin); },

  // Hueco que ya existe SIN el gasto: el día más bajo bajo cero y el pago que no se cubre
  hueco(m) {
    const pr = m.pr;
    let peor = null;
    m.fechas.forEach(f => { if (pr.porDia[f].saldoFin < -0.005 && (!peor || pr.porDia[f].saldoFin < pr.porDia[peor].saldoFin)) peor = f; });
    if (!peor) return null;
    // Lo que de verdad no alcanza ese día (y si la renta sí se cubre)
    const q = Proyeccion.quienFalta(pr, peor);
    const pago = { nombre: Proyeccion.lista(q.cortos) + (q.rentaCubierta ? " (la renta sí se cubre)" : "") };
    return { fecha: peor, falta: redondear(-pr.porDia[peor].saldoFin), pago: pago ? pago.nombre : "tus pagos" };
  },

  // Cuánto cabe ese día: lo más que se puede gastar sin dejar el saldo bajo cero ningún día después
  // (así tampoco queda sin cubrir ningún pago de Nivel 1)
  caben(m, dia, otros = []) {
    return Math.max(0, Math.floor(this.margen(m, dia, otros) * 100) / 100);
  },

  // Saldo más bajo de ese día en adelante: si es negativo, es lo que ya falta (ej.: la renta corta)
  margen(m, dia, otros = []) {
    if (!m.pr.porDia[dia]) return 0;
    let min = Infinity;
    m.fechas.filter(f => f >= dia).forEach(f => { min = Math.min(min, this.saldo(m, f, otros)); });
    return min;
  },

  // Monto que se evalúa en el calendario: una parte si se está comprando en partes
  montoCalendario(g) {
    return this.partes && this.partes.length ? Math.max(...this.partes.map(p => p.monto)) : g.monto;
  },

  saldo(m, f, ajustes) {
    return m.pr.porDia[f].saldoFin - ajustes.reduce((s, a) => s + (a.fecha <= f ? a.monto : 0), 0);
  },

  minimo(pr) {
    let r = null;
    Object.keys(pr.porDia).sort().forEach(f => { const s = pr.porDia[f].saldoFin; if (!r || s < r.saldo) r = { fecha: f, saldo: redondear(s) }; });
    return r;
  },

  diasEntre(a, b) {
    if (a === "ya" && b === "ya") return 0;
    if (!a) return 0;                // ni sin el gasto se alcanza: no cambia
    if (a && !b) return Infinity;    // con el gasto ya no se alcanza en 2 años
    if (a === "ya" || b === "ya") return 0;
    return Jornadas.diasEntre(a, b);
  },

  costo(l) {
    if (l.id === "renta") return Escenarios.costo("renta");
    if (l.id === "prestamo") return "Avisa antes a quien te prestó";
    if (["luz", "telefono", "internet", "deudaInternet"].includes(l.id)) return Escenarios.costo(l.id);
    if (l.inmediato) return Escenarios.costo("deudaInternet");
    return "";
  },

  // Efecto de gastar "monto" el día "dia" (con otras partes ya puestas en "otros").
  // Mide la DIFERENCIA entre la cuenta sin el gasto y con el gasto: el hueco que ya existía no se le culpa.
  evaluar(m, dia, monto, otros = []) {
    if (!m.pr.porDia[dia]) return { color: "gris", fuera: true };
    const con = [...otros, { fecha: dia, monto }];
    const prSin = this.prCon(m, otros), prCon = this.prCon(m, con);
    let agrega = 0, diaAgrega = null, nivel1Nuevo = false;
    const cambian = [];
    m.fechas.forEach(f => {
      const f0 = this.falta(prSin, f), f1 = this.falta(prCon, f);
      const d = redondear(f1 - f0);
      if (d > agrega + 0.005) { agrega = d; diaAgrega = f; }
      prCon.porDia[f].lineas.forEach(l => {
        if (l.monto >= 0 || l.planeado || l.tipo === "simulado") return;
        const l0 = prSin.porDia[f].lineas.find(x => x.id === l.id && x.nombre === l.nombre);
        const antes = l0 ? l0.saldo : 0;
        // Pago que pasa a no cubrirse, o que ya no se cubría y queda más corto
        if (l.saldo < -0.005 && antes - l.saldo >= this.TOLERANCIA) {
          const nivel1 = this.NIVEL1.includes(l.id) || !!l.inmediato;
          const empeora = antes < -0.005;
          if (nivel1 && !empeora) nivel1Nuevo = true;
          if (!cambian.some(c => c.nombre === l.nombre && c.fecha === f))
            cambian.push({ nombre: l.nombre, fecha: f, empeora, costo: this.costo(l), nivel1 });
        }
      });
    });
    if (agrega < this.TOLERANCIA) { agrega = 0; diaAgrega = null; }
    // Cuánto se corren las fechas de las deudas (misma regla del Bloque 11 y del colchón)
    const base = Proyeccion.planDeudas({ pr: m.prLargo, ajustes: otros });
    const despues = Proyeccion.planDeudas({ pr: m.prLargo, ajustes: con });
    const corre = {
      renta: this.diasEntre(base.rentaCero, despues.rentaCero),
      colchon: this.diasEntre(base.colchonLleno, despues.colchonLleno),
      amigo: this.diasEntre(base.amigoCero, despues.amigoCero)
    };
    const efecto = Object.values(corre).reduce((s, d) => s + (d === Infinity ? 10000 : Math.max(0, d)), 0);
    const color = agrega > 0 || nivel1Nuevo ? "rojo" : efecto > 0 ? "amarillo" : "verde";
    return { color, agrega, diaAgrega, nivel1Nuevo, cambian, corre, efecto,
             minSin: this.minimo(prSin), minCon: this.minimo(prCon), base, despues };
  },

  textoAgrega(e) { return `agrega ${dinero(e.agrega || 0)}`; },

  // Mejor fecha: el día con menor "agrega $X" hasta la fecha límite; si hay empate, el más tardío
  sugerencias(m, g) {
    const dias = m.fechas.filter(f => f <= g.fechaLimite);
    const ev = {};
    dias.forEach(f => { ev[f] = this.evaluar(m, f, g.monto); });
    const rango = { verde: 0, amarillo: 1, rojo: 2, gris: 3 };
    const orden = g.temporal
      ? dias.filter(f => f >= g.fecha).sort((a, b) => ev[a].agrega - ev[b].agrega || rango[ev[a].color] - rango[ev[b].color] || a.localeCompare(b))
      : dias.slice().sort((a, b) => ev[a].agrega - ev[b].agrega || b.localeCompare(a));
    const mejor = orden[0] || null, segunda = orden[1] || null;
    let problema = null;
    if (mejor && ev[mejor].color === "rojo" && g.temporal) {
      problema = { titulo: "En los próximos 30 días no te alcanza.",
        texto: `Lo mejor: el ${this.textoDia(mejor)}, y te quedas ${dinero(ev[mejor].agrega)} corto. También puedes hacerlo en partes, gastar menos o esperar más.` };
    } else if (mejor && ev[mejor].color === "rojo") {
      problema = { titulo: `Antes del ${this.textoDia(g.fechaLimite)} no te alcanza.`,
        texto: `Lo mejor: comprarlo el ${this.textoDia(mejor)} y quedarte ${dinero(ev[mejor].agrega)} corto. También puedes comprarlo en partes, comprar menos o mover la fecha.` };
    }
    return { ev, mejor, segunda, problema, hueco: this.hueco(m) };
  },

  // Partes: el monto repartido en los días de cobro con más sobrante (después del Nivel 1 de ese día)
  sugerirPartes(m, g) {
    const k = Math.max(2, Math.min(3, g.partes || 2));
    let dias = m.pr.cheques.filter(c => c <= g.fechaLimite);
    if (!dias.length) dias = [m.fechas[0]];
    const elegidos = [];
    const base = redondear(g.monto / Math.min(k, dias.length));
    for (let j = 0; j < Math.min(k, dias.length); j++) {
      const libres = dias.filter(d => !elegidos.some(e => e.fecha === d)).map(d => {
        let min = Infinity;
        m.fechas.filter(f => f >= d).forEach(f => { min = Math.min(min, this.saldo(m, f, elegidos)); });
        return { d, libre: min };
      }).sort((a, b) => b.libre - a.libre);
      elegidos.push({ fecha: libres[0].d, monto: base });
    }
    const suma = elegidos.reduce((s, p) => s + p.monto, 0);
    elegidos[elegidos.length - 1].monto = redondear(elegidos[elegidos.length - 1].monto + g.monto - suma);
    return elegidos.sort((a, b) => a.fecha.localeCompare(b.fecha));
  },

  // ---------- Textos ----------
  textoDia(f) { return Jornadas.textoDia(f).toLowerCase(); },
  // Igual, pero con el año si no es el actual (una fecha de otro año no debe parecer de este)
  textoDiaAño(f) { return Jornadas.textoDia(f, f.slice(0, 4) !== hoy().slice(0, 4)).toLowerCase(); },
  // Ya pasó la fecha y sigue sin comprarse (un gasto que se repite se renueva solo, no se marca)
  vencido(g) { return !this.repetido(g) && !this.comprado(g) && !!g.fechaLimite && g.fechaLimite < hoy(); },
  plata(n) { return n < 0 ? `−${dinero(-n)}` : dinero(n); },
  textoCorre(d, que) {
    if (d === Infinity) return `${que}: con este gasto ya no se alcanza en 2 años`;
    if (d > 0) return `${que}: ${d} ${d === 1 ? "día" : "días"} después`;
    return `${que}: igual`;
  },

  // ---------- 2.3 · ¿Lo planeado de esta semana cabe? ----------
  // Misma cuenta de proyeccion.js (la de Libre, sin escenario). Se quita de la cuenta lo planeado de esta semana y se van
  // poniendo, en orden de fecha, los gastos que caben ese día (Planeados.caben: sin dejar ningún día bajo cero de ahí en adelante).
  // Lo que no cabe se ofrece mover al próximo cobro (si ahí sí cabe) o elegir otra fecha. Solo lee; mover usa "Elegir fecha".
  // Cuenta lo planeado con fecha elegida entre hoy y el domingo, y lo que no tiene fecha elegida pero la necesita antes del domingo.
  cabeEstaSemana() {
    const hoyC = hoy(), domingo = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(hoyC)), 6);
    const items = [], ids = [], fuera = [];
    Almacen.leerPlaneados().forEach(g => {
      if (this.comprado(g) || g.meta || this.esSobre(g)) return; // un sobre ya está apartado en la cuenta; las metas se juntan con aportes (metas.js), no son un gasto de esta semana
      if (g.elegido && g.elegido.length) {
        let esta = false;
        g.elegido.forEach((p, i) => {
          if (!this.activa(g, i)) return;
          if (p.fecha >= hoyC && p.fecha <= domingo) { items.push({ g, i, fecha: p.fecha, monto: p.monto, sinFecha: false }); esta = true; }
          else if (p.fecha > domingo) fuera.push({ fecha: p.fecha, monto: -p.monto, nombre: g.nombre });
        });
        if (esta) ids.push(g.id);
      } else if (g.fechaLimite && g.fechaLimite <= domingo) {
        items.push({ g, i: null, fecha: g.fechaLimite < hoyC ? hoyC : g.fechaLimite, monto: g.monto, sinFecha: true });
      }
    });
    if (!items.length) return null;
    items.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.g.nombre.localeCompare(b.g.nombre));
    const pr = Proyeccion.calcular({ horizonte: Plan.DIAS_ADELANTE, excluirPlaneado: ids, extras: fuera });
    const m = { pr, fechas: Object.keys(pr.porDia).sort() };
    const puestos = [];
    items.forEach(it => {
      it.cabe = it.monto <= this.caben(m, it.fecha, puestos) + 0.005;
      if (it.cabe) puestos.push({ fecha: it.fecha, monto: it.monto });
    });
    items.filter(it => !it.cabe && !it.sinFecha).forEach(it => {
      const sig = pr.cheques.filter(c => c > it.fecha)[0] || null;
      if (!sig) return;
      if (it.monto <= this.caben(m, sig, puestos) + 0.005) { it.mover = sig; puestos.push({ fecha: sig, monto: it.monto }); }
      else it.noCabeEn = sig;
    });
    const noCaben = items.filter(it => !it.cabe);
    if (!noCaben.length) return null;
    const suma = a => redondear(a.reduce((x, it) => x + it.monto, 0));
    const h = this.hueco(m);
    return { domingo, items, noCaben, planeado: suma(items), noCabenMonto: suma(noCaben), alcanza: suma(items.filter(it => it.cabe)),
             hueco: h && h.fecha <= domingo ? h : null };
  },

  nombreCorto(n) { return n.length > 40 ? n.slice(0, 39) + "…" : n; },

  mostrarSemana(sem) {
    const caja = $("pl-semana");
    if (!sem) { caja.hidden = true; caja.innerHTML = ""; return; }
    const MAX = 3;
    const botones = sem.noCaben.slice(0, MAX).map((it, k) => {
      const n = escapar(this.nombreCorto(it.g.nombre)), cls = k === 0 ? " lleno" : "";
      if (it.mover) return `<button class="pl-fr-bt${cls}" data-pl-mover="${it.g.id}" data-pl-parte="${it.i}" data-pl-fecha="${it.mover}">Mover «${n}» al ${Futuro.diaCorto(it.mover)}</button>`;
      return (it.noCabeEn ? `<p class="pl-fr-n">El ${Futuro.diaCorto(it.noCabeEn)} tampoco alcanza para «${n}».</p>` : "") +
        `<button class="pl-fr-bt${cls}" data-pl-cuando="${it.g.id}">Elegir fecha · ${n}</button>`;
    }).join("");
    caja.hidden = false;
    caja.innerHTML = `<p class="pl-fr-t">Esta semana no te alcanza para todo lo planeado.</p>
      <p>Planeaste <b>${dineroCorto(sem.planeado)}</b>. Te alcanza para <b>${dineroCorto(sem.alcanza)}</b>; <b>${dineroCorto(sem.noCabenMonto)}</b> no ${sem.noCaben.length === 1 && sem.noCabenMonto === sem.noCaben[0].monto ? "cabe" : "caben"}.</p>
      ${sem.hueco ? `<p class="pl-fr-n">Ojo: aun sin esto, el ${Futuro.diaCorto(sem.hueco.fecha)} ya te faltan ${dineroCorto(sem.hueco.falta)}.</p>` : ""}
      ${botones}
      ${sem.noCaben.length > MAX ? `<p class="pl-fr-n">y ${sem.noCaben.length - MAX} más que no caben</p>` : ""}
      ${sem.hueco ? `<button class="pl-fr-bt" data-pl-cubrir>¿Cómo lo cubro?</button>` : ""}`;
  },

  // Mueve UNA parte de un gasto planeado a otra fecha (con "Deshacer")
  moverParte(id, i, fecha) {
    const g = Almacen.leerPlaneados().find(x => x.id === id);
    if (!g || !g.elegido || !g.elegido[i] || this.parteComprada(g, i)) return;
    const antes = g.elegido.map(p => ({ ...p }));
    Almacen.guardarPlaneado({ id, elegido: antes.map((p, j) => j === i ? { ...p, fecha } : p) });
    window.dispatchEvent(new Event("movimientos-cambiaron"));
    Pantalla.aviso(`Movido al ${Futuro.diaCorto(fecha)}`, 5000, { texto: "Deshacer", fn: () => {
      Almacen.guardarPlaneado({ id, elegido: antes });
      this.alCambiar("Listo: vuelve a su fecha");
    } });
  },

  // ---------- Lista ----------
  abrirLista() {
    document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; });
    $("pantalla-planeados").hidden = false;
    window.scrollTo(0, 0);
    this.refrescar();
    this.mostrarLista();
  },

  // v130: todos los gastos que no se repiten son metas: las de fecha por fecha y las sin fecha al final; los que se repiten, como antes
  mostrarLista() {
    if ($("pantalla-planeados").hidden) return;
    // v131: los que se repiten se ven en Debo → Pagos fijos → Se repiten
    const todos = Almacen.leerPlaneados();
    const lista = todos.filter(g => !this.seRepite(g)).sort((a, b) => (a.fechaLimite || "9999-12-31").localeCompare(b.fechaLimite || "9999-12-31") || (a.creado || "").localeCompare(b.creado || ""));
    // "Esta semana no te alcanza…" solo para lo que sí cuenta como pago: los que se repiten y un gasto de una vez con su fecha (no las metas)
    const sem = todos.some(g => this.repetido(g) || (!Metas.esMeta(g) && g.elegido && g.elegido.length)) ? this.cabeEstaSemana() : null;
    this.mostrarSemana(sem);
    const noCabe = new Set(sem ? sem.noCaben.map(it => it.g.id) : []);
    const sug = lista.some(g => Metas.esMeta(g) && g.fechaLimite && g.fechaLimite >= hoy()) ? Metas.sugeridos().res : {};
    const pr = Proyeccion.calcular({ horizonte: 92 });
    $("pl-lista").innerHTML = lista.length === 0 ? `<p class="vacio">No tienes metas.</p>` : lista.map(g => {
      const e = this.estado(g);
      if (!Metas.esMeta(g) || e.clase === "comprado") {
        // Comprado, o un gasto de una vez con su fecha (la última vez de uno que dejó de repetirse): se ve como antes
        const fechas = g.elegido && g.elegido.length ? g.elegido.map(p => `${dinero(p.monto)} el ${this.textoDia(p.fecha)}`).join(" y ") : "";
        return `
        <li class="pl-item ${e.clase}${noCabe.has(g.id) ? " nocabe" : ""}"><div class="deuda-cabeza"><span class="deuda-nombre">${escapar(g.nombre)}</span><span class="deuda-nombre pl-monto">${dineroCorto(g.monto)}</span></div>
          <p class="pl-estado ${e.clase}">${this.vencido(g) ? `<span class="pl-vencido">Vencido</span> · ` : ""}${e.texto}${fechas && e.clase === "elegido" ? `: ${fechas}` : ""}${noCabe.has(g.id) ? ` · <span class="pl-nocabe">no cabe esta semana</span>` : ""}</p>
          <div class="pl-botones">${e.clase !== "comprado" ? `<button class="boton-chico lleno" data-pl-compre="${g.id}">Ya lo compré</button>
            <button class="boton-chico" data-pl-editar="${g.id}">Editar</button>` : ""}<button class="borrar" data-pl-borrar="${g.id}" aria-label="Borrar">✕</button></div></li>`;
      }
      const ap = Metas.aportado(g), falta = Metas.falta(g), s = sug[g.id], sig = s && s.siguiente;
      const vencida = g.fechaLimite && g.fechaLimite <= hoy() && falta > 0.005;
      const pct = n => Math.min(100, 100 * n / g.monto).toFixed(1);
      const ritmo = Metas.lineaRitmo(g, { falta, ritmo: Metas.ritmo(g, pr) });
      const linea = falta < 0.005 ? `<span class="verde">Ya lo juntaste</span>`
        : vencida ? `<span class="rojo">${g.fechaLimite === hoy() ? "Hoy es el día" : "Llegó la fecha"} y te faltan ${dinero(falta)}</span>`
        : sig ? `Te toca ${dinero(sig.aporte)} ${sig.hoy ? "hoy" : "el " + Futuro.diaCorto(sig.fecha)}` : "";
      return `
        <li class="pl-item meta" tabindex="0" role="button" aria-expanded="false">
          <div class="deuda-cabeza"><span class="deuda-nombre">${escapar(g.nombre)}</span><span class="deuda-nombre pl-monto">${dineroCorto(g.monto)}</span></div>
          <p class="deuda-sub">${g.fechaLimite ? `Para el ${this.textoDiaAño(g.fechaLimite)}` : "Sin fecha"}</p>
          <p class="pl-estado"><span class="marca-meta">meta</span> ${linea}</p>
          <div class="pl-juntar"><div class="ysg-j-barra chica"><div class="ysg-j-ya" style="width:${pct(ap)}%"></div></div>
            <p>Llevas <b>${dinero(ap)}</b> de ${dinero(g.monto)}</p>${ritmo && !vencida && falta > 0.005 ? `<p class="pl-ritmo">${ritmo}</p>` : ""}</div>
          <div class="pl-botones">
            <button class="boton-chico lleno" data-meta-abrir="${g.id}">${vencida ? "Decidir" : falta < 0.005 ? "Ver" : "Aportar"}</button>
            ${ap > 0.005 ? `<button class="boton-chico" data-pl-compre="${g.id}">Ya lo compré</button>` : ""}
            <button class="boton-chico" data-pl-editar="${g.id}">Editar</button>
            <button class="borrar" data-pl-borrar="${g.id}" aria-label="Borrar">✕</button>
          </div>
        </li>`;
    }).join("");
  },

  seRepite(g) { return this.repetido(g) && this.estado(g).clase !== "comprado"; },

  // v131 · Lista de los que se repiten (Pagos fijos la muestra en su pestaña)
  listaRepiten() {
    const lista = Almacen.leerPlaneados().filter(g => this.seRepite(g));
    if (!lista.length) return `<li class="vacio">No tienes gastos que se repiten.</li>`;
    const sem = this.cabeEstaSemana();
    const noCabe = new Set(sem ? sem.noCaben.map(it => it.g.id) : []);
    return lista.map(g => this.filaRepite(g, noCabe.has(g.id))).join("");
  },

  // La fila de un gasto que se repite (2.4)
  filaRepite(g, noCabe) {
    if (this.esSobre(g)) return this.filaSobre(g);
    const px = this.proxima(g), sig = this.siguientes(g, 2);
    const hasta = g.repite.hasta ? ` · hasta el ${Futuro.diaCorto(g.repite.hasta)}` : "";
    return `
            <li class="pl-item repite${noCabe ? " nocabe" : ""}">
              <div class="deuda-cabeza">
                <span class="deuda-nombre">${escapar(g.nombre)}</span>
                <span class="deuda-nombre pl-monto">${dineroCorto(g.monto)}</span>
              </div>
              <span class="pl-rep">↻ Cada ${g.repite.cada}</span>
              <p class="deuda-sub">${px ? `Próxima vez: ${Futuro.diaCorto(px.fecha)}${sig.length ? ` · después: ${Futuro.listaDias(sig)}` : ""}` : "Ya no queda ninguna vez por delante"}${hasta}${noCabe ? ` · <span class="pl-nocabe">no cabe esta semana</span>` : ""}</p>
              <div class="pl-botones">
                ${px ? `<button class="boton-chico lleno" data-pl-compre="${g.id}">Ya lo compré</button>
                  <button class="boton-chico" data-pl-saltar="${g.id}">Saltar esta vez</button>` : ""}
                <button class="boton-chico" data-pl-editar="${g.id}">Editar</button>
                <button class="borrar" data-pl-borrar="${g.id}" aria-label="Borrar">✕</button>
              </div>
            </li>`;
  },

  filaSobre(g) {
    const px = this.proxima(g), esta = px && px.fecha === this.domingoDe(hoy()), va = this.gastadoSobre(g), queda = esta ? this.quedaSobre(g, px) : 0, pasado = esta ? redondear(va - px.monto) : 0;
    const linea = !px ? "Ya no queda ninguna semana por delante" : !esta ? `Empieza el ${Futuro.diaCorto(Jornadas.sumarDias(px.fecha, -6))}`
      : pasado > 0.005 ? `Te pasaste por <b>${dinero(pasado)}</b>: eso sale de lo que puedes gastar` : `Te quedan <b>${dinero(queda)}</b> hasta el domingo`;
    return `
            <li class="pl-item repite">
              <div class="deuda-cabeza"><span class="deuda-nombre">${escapar(g.nombre)}</span><span class="deuda-nombre pl-monto">${dineroCorto(g.monto)}</span></div>
              <span class="pl-rep">Lo voy gastando, cada semana</span>
              <p class="deuda-sub">${linea}</p>
              ${esta ? `<div class="ysg-j-barra chica" role="img" aria-label="Gastaste ${dinero(va)} de ${dinero(px.monto)}"><div class="ysg-j-ya" style="width:${Math.min(100, 100 * va / px.monto).toFixed(1)}%${pasado > 0.005 ? ";background:var(--aviso)" : ""}"></div></div>` : ""}
              <div class="pl-botones">
                ${px ? `<button class="boton-chico lleno" data-pl-anotar="${g.id}">Anotar uno</button>${esta ? `<button class="boton-chico" data-pl-saltar="${g.id}">Saltar esta semana</button>` : ""}` : ""}
                <button class="boton-chico" data-pl-editar="${g.id}">Editar</button>
                <button class="borrar" data-pl-borrar="${g.id}" aria-label="Borrar">✕</button>
              </div>
            </li>`;
  },

  abrirFormulario(g = null) {
    this.editando = g ? g.id : null;
    abrirFormulario("planeado");
    if (g) {
      $("form-titulo").textContent = "Editar gasto planeado";
      $("f-nombre").value = g.nombre;
      $("f-monto").value = g.monto;
      $("f-fecha").value = g.fechaLimite;
      $("f-categoria").value = g.categoria;
      $("f-nota").value = g.nota || "";
      $("f-tipo").value = g.tipo;
      $("f-en-partes").checked = !!g.enPartes;
      $("f-partes").value = String(g.partes || 2);
      $("campo-partes").hidden = !g.enPartes;
      if (this.repetido(g)) { $("f-fecha").value = g.repite.desde; $("f-hasta").value = g.repite.hasta || ""; }
    }
    $("f-sobre").value = g && this.esSobre(g) ? "si" : "no";
    this.elegirRepite(g && this.repetido(g) ? g.repite.cada : "no");

    if (!g || !g.fechaLimite) $("f-fecha").value = ""; // v130: sin fecha (es opcional)
  },

  // Chips "¿Se repite?": No / Cada semana / Cada mes. Si se repite, cambian las preguntas del formulario.
  elegirRepite(v) {
    $("f-repite").value = v;
    document.querySelectorAll("#form-campos [data-repite]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.repite === v)));
    const rep = v !== "no";
    $("lbl-fecha").textContent = rep ? "Primera vez" : "Necesito tenerlo para";
    $("campo-hasta").hidden = !rep;
    $("campo-tipo").hidden = rep;
    $("campo-partes-check").hidden = rep;
    if (rep) $("campo-partes").hidden = true; else $("campo-partes").hidden = !$("f-en-partes").checked;
    // v136: cada semana puede ser "de una vez" o "lo voy gastando" (empieza en la semana en curso: no pide la primera vez)
    const sobre = v === "semana" && $("f-sobre").value === "si";
    $("campo-sobre").hidden = v !== "semana"; $("ayuda-sobre").hidden = !sobre;
    document.querySelectorAll("#form-campos [data-sobre]").forEach(b => b.setAttribute("aria-pressed", String((b.dataset.sobre === "si") === sobre)));
    $("f-fecha").closest(".campo").style.display = sobre ? "none" : "";
    $("ayuda-repite").hidden = !rep || sobre;
    // v130: un gasto de una vez es una meta: la fecha es opcional y ya no se compra "en partes"
    $("lbl-fecha").innerHTML = rep ? "Primera vez" : `¿Para qué fecha? <span class="opcional">(opcional)</span>`;
    $("campo-partes-check").hidden = true; $("campo-partes").hidden = true;
    let a = $("ayuda-sin-fecha");
    if (!a) { a = document.createElement("p"); a.id = "ayuda-sin-fecha"; a.className = "ayuda"; $("f-fecha").closest(".campo").after(a); }
    a.textContent = "Sin fecha, te digo cuándo lo logras según lo que vayas aportando.";
    a.hidden = rep;
  },

  async borrar(id) {
    const g = Almacen.leerPlaneados().find(x => x.id === id);
    if (!g || !(await preguntar(`¿Borrar "${g.nombre}"?\nSi ya registraste la compra, ese gasto se queda.`, "Sí, borrar"))) return;
    Almacen.borrarPlaneado(id);
    this.alCambiar("Borrado");
  },

  // "Ya lo compré": el formulario de "Gasté" con el monto que falta (se puede cambiar al real)
  comprar(id) {
    const g = Almacen.leerPlaneados().find(x => x.id === id);
    if (!g) return;
    // v130 · Una meta: el gasto con su precio; lo apartado se usa y lo que falte sale de Libre
    if (Metas.esMeta(g)) {
      abrirFormulario("gasto", { categoria: g.categoria, monto: g.monto, nota: g.nombre, extra: { planeadoId: g.id, planeadoParte: "todo" } });
      const ap = Metas.aportado(g), falta = redondear(g.monto - ap);
      const p = document.createElement("p"); p.className = "ayuda fuera-del-form mt-compra";
      p.textContent = falta > 0.005 ? `Usas los ${dinero(ap)} que juntaste; los otros ${dinero(falta)} salen de lo que puedes gastar. Si costó otra cantidad, cámbiala.` : `Usas los ${dinero(ap)} que juntaste. Si costó otra cantidad, cámbiala.`;
      $("form-campos").prepend(p);
      return;
    }
    const px = this.proxima(g);
    if (this.repetido(g)) { // una sola vez: la vez que toca (planeadoParte = su número)
      if (!px) return;
      return abrirFormulario("gasto", { categoria: g.categoria, monto: px.monto, nota: g.nombre, extra: { planeadoId: g.id, planeadoParte: px.i } });
    }
    abrirFormulario("gasto", { categoria: g.categoria, monto: this.pendiente(g), nota: g.nombre,
                               extra: { planeadoId: g.id, planeadoParte: "todo" } });
  },

  alCambiar(aviso) {
    if (aviso) Pantalla.aviso(aviso);
    window.dispatchEvent(new Event("movimientos-cambiaron"));
  },

  // Cuánto le agrega un gasto a lo que falta (los próximos 3 meses)
  efectoRapido(monto, fecha) {
    const g = { id: "temporal", monto, fechaLimite: fecha };
    const escenario = Futuro.estado().escenario;
    const op = { chequeEscenario: Escenarios.config()[escenario], horizonte: 92 }; // 3 meses, igual que "¿Y si gasto…?"
    const m = { op, pr: Proyeccion.calcular(op), _con: {} };
    m.fechas = Object.keys(m.pr.porDia).sort();
    const dia = fecha < hoy() ? hoy() : fecha;
    const prCon = this.prCon(m, [{ fecha: dia, monto }]);
    let agrega = 0, diaAgrega = null;
    m.fechas.forEach(f => { const d = redondear(this.falta(prCon, f) - this.falta(m.pr, f)); if (d > agrega + 0.005) { agrega = d; diaAgrega = f; } });
    return { agrega: agrega >= this.TOLERANCIA ? agrega : 0, diaAgrega: agrega >= this.TOLERANCIA ? diaAgrega : null, dia };
  },

  // ---------- ¿Y si gasto…? (un gasto de prueba: no se guarda nada) ----------
  // v127: abre la pantalla simple de ysigasto.js (respuesta con barra + días en rojo o verde). Su "Más opciones" abre la completa
  // de abajo (abrirCompleto), que usa la misma pantalla de "¿Cuándo lo compro?". Lo de "un poco más adelante" busca hasta 30 días.
  temporal: null,

  abrirTemporal(monto = null, fecha = hoy(), origen = "pantalla-futuro") {
    if (typeof YSG !== "undefined" && $("pantalla-ysg")) return YSG.abrir(monto, fecha, origen);
    return this.abrirCompleto(monto, fecha, origen);
  },

  abrirCompleto(monto = null, fecha = hoy(), origen = "pantalla-futuro") {
    this.temporal = { id: "temporal", temporal: true, nombre: "¿Y si gasto…?", monto: monto > 0 ? redondear(monto) : 0,
                      fecha, fechaLimite: Jornadas.sumarDias(fecha, 30), categoria: "Otros", tipo: "espera" };
    this.origenTemporal = origen;
    this.abrirCuando("temporal");
    this.dia = fecha;
    this.mostrarCuando();
  },

  gastoActual() {
    return this.actual === "temporal" ? this.temporal : Almacen.leerPlaneados().find(x => x.id === this.actual);
  },

  // v131 · Con el gasto de prueba: se guarda como meta para ese día (la última fecha, si eran varias partes)
  guardarTemporal(partes) {
    const t = this.temporal, fecha = partes.map(p => p.fecha).sort().pop();
    const id = Metas.crear({ nombre: ($("pc-t-nombre") && $("pc-t-nombre").value || "").trim() || "Gasto", monto: t.monto,
      fecha: fecha > hoy() ? fecha : null, tipo: "espera" });
    this.temporal = null; this.actual = null; this.partes = null;
    $("pantalla-cuando").hidden = true;
    this.alCambiar("Guardado como meta");
    Metas.abrir(id, "pantalla-planeados");
  },

  cabezaTemporal(g, m = null) {
    return `
      <p class="estado">Solo para ver: no se guarda ni se registra nada.</p>
      <div class="ps-dos">
        <div class="campo"><label for="pc-t-monto">¿Cuánto?</label>
          <input id="pc-t-monto" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0.00" value="${g.monto > 0 ? g.monto : ""}"></div>
        <div class="campo"><label for="pc-t-fecha">¿Qué día?</label>
          <input id="pc-t-fecha" type="date" min="${hoy()}" value="${g.fecha}"></div>
      </div>
      ${g.monto > 0 ? `
        <div class="campo"><label for="pc-t-nombre">Nombre <span class="opcional">(si lo guardas como gasto planeado)</span></label>
          <input id="pc-t-nombre" type="text" maxlength="60" placeholder="Ej.: zapatos"></div>
        <div class="pl-botones">
          <button id="pc-t-gaste" class="boton-chico lleno">Lo gasté</button>
          <button id="pc-t-guardar" class="boton-chico">Guardarlo como gasto planeado</button>
        </div>
        ${m ? `<details class="pc-cuenta"><summary>Ver la cuenta</summary><p class="estado esc-cuenta">${escapar(Proyeccion.textoCuenta(m.pr))}</p></details>` : ""}` : `<p class="vacio">Escribe cuánto quieres gastar.</p>`}`;
  },

  // ---------- ¿Cuándo lo compro? ----------
  abrirCuando(id) {
    const rep = id !== "temporal" && Almacen.leerPlaneados().find(x => x.id === id);
    if (rep && this.repetido(rep)) return this.abrirFormulario(rep); // la fecha la manda la repetición
    if (id !== "temporal") this.temporal = null;
    $("pc-h1").textContent = id === "temporal" ? "¿Y si gasto…?" : "¿Cuándo lo compro?";
    this.actual = id;
    this.dia = null;
    this.partes = null;
    document.querySelectorAll("main.contenedor").forEach(x => { x.hidden = true; });
    $("pantalla-cuando").hidden = false;
    window.scrollTo(0, 0);
    this.mostrarCuando();
  },

  cerrarCuando() {
    $("pantalla-cuando").hidden = true;
    if (this.actual === "temporal") {
      this.temporal = null;
      $(this.origenTemporal || "pantalla-futuro").hidden = false;
      window.dispatchEvent(new Event("movimientos-cambiaron"));
      return;
    }
    this.abrirLista();
  },

  mostrarCuando() {
    if ($("pantalla-cuando").hidden) return;
    const g = this.gastoActual();
    if (!g) return this.cerrarCuando();
    // Gasto de prueba: arriba se escribe el monto y la fecha; sin monto no hay nada que calcular
    const temporal = !!g.temporal;
    [...$("pantalla-cuando").children].forEach(el => {
      if (!["volver-cuando", "pc-h1", "pc-cabeza"].includes(el.id)) el.hidden = temporal && !(g.monto > 0) ? true : el.dataset.pcOculto === "1";
    });
    if (temporal && !(g.monto > 0)) { $("pc-cabeza").innerHTML = this.cabezaTemporal(g); return; }
    const m = this.motor(g);
    const s = this.sugerencias(m, g);
    this._m = m; this._s = s; this._g = g;
    const est = Futuro.estado();

    $("pc-cabeza").innerHTML = temporal ? this.cabezaTemporal(g, m) : `
      <h2 class="mv-nombre">${escapar(g.nombre)}</h2>
      <ul class="resumen">
        <li><span>Monto</span><span>${dinero(g.monto)}</span></li>
        <li><span>Necesito tenerlo para</span><span>${Jornadas.textoDia(g.fechaLimite)}</span></li>
      </ul>
      ${g.elegido && g.elegido.length ? `<div class="mv-guardado"><strong>Fecha elegida:</strong>
          ${g.elegido.map(p => `${dinero(p.monto)} el ${this.textoDia(p.fecha)}`).join(" y ")}
          <button id="pc-deshacer" class="boton-chico">Deshacer la fecha elegida</button>
          <button id="pc-compre" class="boton-chico lleno">Ya lo compré</button></div>` : ""}
      <details class="pc-cuenta"><summary>Ver la cuenta</summary><p class="estado esc-cuenta">${escapar(Proyeccion.textoCuenta(m.pr))}</p></details>`;

    const textoOp = e => e.color === "verde" ? "no afecta nada"
      : e.color === "amarillo" ? "no agrega a lo que falta, pero corre otras fechas" : `${this.textoAgrega(e)} a lo que falta`;
    $("pc-sugerencias").innerHTML =
      (s.hueco ? `<p class="pc-hueco">Aunque no lo compres, el ${this.textoDia(s.hueco.fecha)} te faltan ${dinero(s.hueco.falta)} para ${escapar(s.hueco.pago)}.</p>` : "") +
      (s.problema ? `<div class="pc-problema"><p class="pc-problema-titulo">${escapar(s.problema.titulo)}</p><p>${escapar(s.problema.texto)}</p></div>` : "") +
      (g.temporal
        ? [[s.mejor === g.fecha ? "Ese día está bien" : "Mejor un poco más adelante", s.mejor, "mejor"]]
        : [["Mejor fecha", s.mejor, "mejor"], ["Segunda opción", s.segunda, "segunda"]]).filter(([, f]) => f).map(([t, f, id]) => `
          <div class="mv-opcion">
            <span class="mv-etiqueta ${id}">${t}</span>
            <p>${Jornadas.textoDia(f)}: ${textoOp(s.ev[f])}</p>
            <button class="boton-chico lleno" data-pc-elegir="${f}">Elegir</button>
            <button class="boton-chico" data-pc-dia="${f}">Ver impacto</button>
          </div>`).join("");

    // Vista de mes / semana
    document.querySelectorAll("[data-pc-vista]").forEach(b => b.classList.toggle("activo", b.dataset.pcVista === est.vista));
    $("pc-mes").hidden = est.vista !== "mes";
    $("pc-semana").hidden = est.vista !== "semana";
    const etiqueta = f => f === s.mejor ? "Mejor" : f === s.segunda ? "2ª" : "";
    const montoCal = this.montoCalendario(g);
    const evCal = {};
    const evDia = f => evCal[f] || (evCal[f] = montoCal === g.monto && s.ev[f] ? s.ev[f] : this.evaluar(m, f, montoCal));
    const color = f => evDia(f).color;
    if (est.vista === "mes") {
      const inicio = Plan.claveSemana(Jornadas.aFecha(m.fechas[0]));
      const fin = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(m.fechas[Math.min(m.fechas.length, 30) - 1])), 6);
      const celdas = [];
      for (let f = inicio; f <= fin; f = Jornadas.sumarDias(f, 1)) celdas.push(f);
      $("pc-calendario").innerHTML = celdas.map(f => {
        const num = Jornadas.aFecha(f).getDate();
        if (!m.pr.porDia[f]) return `<span class="dia mv-fuera" aria-hidden="true"><span class="dia-num">${num}</span></span>`;
        const c = color(f);
        return `<button class="dia mv-${c}${f === this.dia ? " mv-elegido" : ""}${Proyeccion.esLibre(f) ? " libre-borde" : ""}" data-pc-dia="${f}"
            aria-label="${Jornadas.textoDia(f)}: ${c}">
          <span class="dia-num">${num}</span>
          ${f === g.fechaLimite ? `<span class="mv-vence">límite</span>` : ""}
          ${etiqueta(f) ? `<span class="mv-sugerida">${etiqueta(f)}</span>` : ""}
          <span class="pc-cabe ${evDia(f).agrega > 0 ? "falta" : ""}">agrega<br>$${Math.round(evDia(f).agrega)}</span>
        </button>`;
      }).join("");
    } else {
      const lunes = Jornadas.sumarDias(Plan.claveSemana(Jornadas.aFecha(m.fechas[0])), (this.semana || 0) * 7);
      $("pc-sem-titulo").textContent = `${Futuro.diaCorto(lunes)} – ${Futuro.diaCorto(Jornadas.sumarDias(lunes, 6))}`;
      const dias = [];
      for (let i = 0; i < 7; i++) dias.push(Jornadas.sumarDias(lunes, i));
      $("pc-sem-lista").innerHTML = dias.map(f => {
        if (!m.pr.porDia[f]) return `<li class="fu-sem-dia fuera"><div class="fu-sem-fecha">${Jornadas.textoDia(f)}</div><div class="vacio">Fuera de los próximos 30 días</div></li>`;
        const e = evDia(f);
        const texto = { verde: "No afecta nada", amarillo: "Corre otras fechas", rojo: "Agrega a lo que falta" }[e.color];
        return `<li class="fu-sem-dia"><button class="fu-sem-boton" data-pc-dia="${f}">
            <div class="fu-sem-fecha">${Jornadas.textoDia(f)} ${f === g.fechaLimite ? '<span class="mv-vence">límite</span>' : ""}</div>
            <div><span class="pc-chip mv-${e.color}">${texto}</span>${etiqueta(f) ? ` <span class="mv-sugerida">${etiqueta(f)}</span>` : ""}</div>
            <div class="fu-sem-saldo">Este gasto ${this.textoAgrega(e)} a lo que falta${e.diaAgrega ? ` (el ${this.textoDia(e.diaAgrega)})` : ""}</div>
          </button></li>`;
      }).join("");
    }

    $("pc-colchon").innerHTML = ColchonUI.html();
    $("pc-arrastre").innerHTML = ArrastreUI.html(m.pr);
    $("pc-monto-cal").textContent = this.partes && this.partes.length
      ? `El calendario evalúa una parte de ${dinero(montoCal)}.` : "";
    this.mostrarImpacto();
    this.mostrarPartes();
  },

  mostrarImpacto() {
    const caja = $("pc-impacto");
    const g = this._g, m = this._m;
    if (!this.dia || !m.pr.porDia[this.dia]) { caja.hidden = true; return; }
    const e = this.evaluar(m, this.dia, g.monto);
    caja.hidden = false;
    if (e.color === "gris") {
      caja.innerHTML = `<h2>${Jornadas.textoDia(this.dia)}</h2><p class="vacio">Ese día todavía no tienes dinero para gastar.</p>
        <button id="pc-elegir-dia" class="boton-grande deuda">Elegir esta fecha de todos modos</button>`;
      this.mostrarOpciones(e);
      return;
    }
    const cambian = e.cambian.length
      ? `<ul class="pc-cambian">${e.cambian.map(c => `<li>${escapar(c.nombre)} (${this.textoDia(c.fecha)}) ${c.empeora ? "ya no alcanzaba y queda más corto" : "pasa a no alcanzar"}${c.costo ? ` · ${escapar(c.costo)}` : ""}</li>`).join("")}</ul>`
      : "<p>Ningún pago cambia.</p>";
    caja.innerHTML = `
      <h2>Si lo compras el ${this.textoDia(this.dia)}</h2>
      <p class="pc-semaforo"><span class="pc-chip mv-${e.color}">${{ verde: "No afecta nada", amarillo: "Corre otras fechas", rojo: "Agrega a lo que falta" }[e.color]}</span></p>
      <p class="pc-caben">Este gasto <strong>${this.textoAgrega(e)}</strong> a lo que falta${e.diaAgrega ? ` (el ${this.textoDia(e.diaAgrega)})` : ""}.
        ${e.nivel1Nuevo ? " Deja sin cubrir un pago de Nivel 1 que antes sí se cubría." : ""}</p>
      <ul class="resumen">
        <li><span>Saldo más bajo del mes, sin el gasto</span><span>${this.plata(e.minSin.saldo)} · ${this.textoDia(e.minSin.fecha)}</span></li>
        <li><span>Con el gasto</span><span class="${e.minCon.saldo < 0 ? "error" : ""}">${this.plata(e.minCon.saldo)} · ${this.textoDia(e.minCon.fecha)}</span></li>
      </ul>
      <h3 class="pc-sub">Pagos que cambian</h3>${cambian}
      <h3 class="pc-sub">Fechas que se corren</h3>
      <ul class="pc-cambian">
        <li>${this.textoCorre(e.corre.renta, "Renta atrasada en cero")}</li>
        <li>${this.textoCorre(e.corre.colchon, `Colchón en ${dinero(Plan.metaColchon())}`)}</li>
        <li>${this.textoCorre(e.corre.amigo, "Préstamo del amigo en cero")}</li>
      </ul>
      <p class="ayuda">Es una estimación, no una orden.</p>
      ${this.dia > g.fechaLimite ? `<p class="aviso-movido">Este día es después de la fecha límite.</p>` : ""}
      <button id="pc-elegir-dia" class="boton-grande deuda">Elegir esta fecha</button>`;
    this.mostrarOpciones(e);
  },

  // ---------- Bloque 16: opciones para que sí se pueda ----------
  // Para un día rojo o amarillo. Cada opción muestra su efecto en ese día y se puede aplicar.
  mostrarOpciones(e) {
    const caja = $("pc-opciones");
    const g = this._g, m = this._m, dia = this.dia;
    if (!dia || !e || e.color === "verde") { caja.hidden = true; caja.innerHTML = ""; return; }
    const monto = this.montoCalendario(g);
    const chip = c => `<span class="pc-chip mv-${c}">${{ verde: "No afecta nada", amarillo: "Corre otras fechas", rojo: "Deja algo sin cubrir", gris: "Sin dinero todavía" }[c]}</span>`;
    const ops = [];

    // a) Dividir o mover los pagos que se pueden mover (permite_mover: true, ej.: teléfono)
    // Sirve si el pago vence antes de que pase el problema: se paga una parte en su fecha y el resto
    // pasa al primer cheque después del día más apretado (o del día elegido).
    this._movimientos = {};
    const masBajo = m.fechas.filter(f => f >= dia).reduce((a, f) => this.saldo(m, f, []) < this.saldo(m, a, []) ? f : a, dia);
    const destino = m.pr.cheques.find(c => c > masBajo && c > dia) || null;
    ArrastreUI.movibles(m.pr, m.fechas[m.fechas.length - 1]).forEach(l => {
      if (!Vencimientos.MOVIBLES.includes(l.id) || !destino || l.fecha >= destino) return;
      const total = -l.monto;
      // Lo que falta para que quepa el gasto, contando lo que ya faltaba (ej.: la renta corta)
      let minDesde = Infinity;
      m.fechas.filter(f => f >= dia).forEach(f => { minDesde = Math.min(minDesde, this.saldo(m, f, [])); });
      const necesita = redondear(monto - minDesde);
      const pasar = redondear(Math.min(total, Math.max(0, necesita)));
      if (pasar <= 0) return;
      const partes = total - pasar > 0.005
        ? [{ fecha: l.fecha, monto: redondear(total - pasar) }, { fecha: destino, monto: pasar }]
        : [{ fecha: destino, monto: total }];
      const m2 = this.motor(g, { excluir: l.claveMov });
      const efecto = this.evaluar(m2, dia, monto, partes);
      this._movimientos[l.claveMov] = partes;
      ops.push({ titulo: `Dividir o mover ${l.nombre}`,
                 detalle: `Sugerido: ${partes.map(p => `${dinero(p.monto)} el ${this.textoDia(p.fecha)}`).join(" y ")}. Se abre "Mover este pago" con esta sugerencia. ${Escenarios.costo(l.id)}.`,
                 color: efecto.color, cabe: this.caben(m2, dia, partes), boton: `data-op-mover="${escapar(l.claveMov)}"` });
    });

    // b) Comprar en partes
    const sugeridas = this.sugerirPartes(m, { ...g, partes: g.partes && g.partes > 1 ? g.partes : 2 });
    if (sugeridas.length > 1) {
      const peor = sugeridas.map((p, i) => this.evaluar(m, p.fecha, p.monto, sugeridas.filter((_, j) => j !== i)).color)
        .sort((a, b) => ["verde", "amarillo", "gris", "rojo"].indexOf(b) - ["verde", "amarillo", "gris", "rojo"].indexOf(a))[0];
      ops.push({ titulo: "Comprar en partes", detalle: sugeridas.map(p => `${dinero(p.monto)} el ${this.textoDia(p.fecha)}`).join(" y "),
                 color: peor, boton: `data-op-partes` });
    }

    // c) Comprar menos
    const cabe = this.caben(m, dia);
    ops.push({ titulo: "Comprar menos", detalle: `Ese día caben hasta ${dinero(cabe)}.`,
               color: cabe > 0 ? this.evaluar(m, dia, cabe).color : "rojo",
               extra: `<label class="pc-menos">Monto <input id="pc-menos-monto" type="number" inputmode="decimal" step="0.01" min="0.01" value="${cabe > 0 ? cabe.toFixed(2) : ""}"></label>`,
               boton: `data-op-menos` });

    // d) Usar el colchón (solo si tiene saldo)
    const c = Proyeccion.colchon();
    if (c > 0) {
      if (m.pr.protegido) {
        const m2 = this.motor(g, { proteger: false });
        ops.push({ titulo: "Usar el colchón", detalle: `Tienes ${dinero(c)} en el colchón.`, color: this.evaluar(m2, dia, monto).color,
                   cabe: this.caben(m2, dia), boton: `data-usar-colchon` });
      } else {
        ops.push({ titulo: "Usar el colchón", detalle: `Tu colchón de ${dinero(c)} ya está contado en tu dinero (puedes usarlo).`, color: e.color });
      }
    }

    // e) Comida en modo extremo
    const min = Proyeccion.comidaMinima();
    const comida = Vencimientos.gasto("comida");
    if (min != null && comida) {
      if (!m.pr.comidaExtrema) {
        const m2 = this.motor(g, { comidaExtrema: true });
        ops.push({ titulo: "Súper en modo extremo", detalle: `${dinero(min)} en vez de ${dinero(comida.monto)}: libera ${dinero(comida.monto - min)} por semana. Solo en caso extremo.`,
                   color: this.evaluar(m2, dia, monto).color, cabe: this.caben(m2, dia), boton: `data-comida-extrema="1"` });
      } else {
        ops.push({ titulo: "Súper en modo extremo (aplicada)", detalle: "Solo en caso extremo.", color: e.color, boton: `data-comida-extrema="0"`, textoBoton: "Quitar" });
      }
    }

    // f) Otra fecha: la menos mala
    const s = this._s;
    const otra = [s.mejor, s.segunda].find(f => f && f !== dia) ||
      m.fechas.filter(f => f !== dia).map(f => ({ f, e: this.evaluar(m, f, monto) })).filter(x => x.e.color !== "gris")
        .sort((a, b) => (b.e.minCon ? b.e.minCon.saldo : -1e9) - (a.e.minCon ? a.e.minCon.saldo : -1e9))[0]?.f;
    if (otra) ops.push({ titulo: "Otra fecha", detalle: `${Jornadas.textoDia(otra)}.`, color: this.evaluar(m, otra, monto).color, boton: `data-pc-dia="${otra}"`, textoBoton: "Ver ese día" });

    caja.hidden = false;
    caja.innerHTML = `
      <h2>Opciones para que sí se pueda</h2>
      <p class="estado">Con lo aplicado ahora, el ${this.textoDia(dia)}: ${chip(e.color)} · caben hasta ${dinero(cabe)}.</p>
      <ol class="pc-opciones">${ops.map(o => `
        <li>
          <div class="pc-op-cabeza"><strong>${escapar(o.titulo)}</strong>${chip(o.color)}</div>
          <p>${escapar(o.detalle)}${o.cabe != null ? ` Con esto caben hasta ${dinero(o.cabe)} ese día.` : ""}</p>
          ${o.extra || ""}
          ${o.boton ? `<button class="boton-chico lleno" ${o.boton}>${o.textoBoton || "Aplicar"}</button>` : ""}
        </li>`).join("")}</ol>
      <p class="ayuda">Se pueden combinar. Es una estimación, no una orden.</p>`;
  },

  // ---------- Comprar en partes ----------
  mostrarPartes() {
    const g = this._g, m = this._m;
    const caja = $("pc-partes");
    caja.hidden = !g.enPartes;
    if (!g.enPartes) return;
    if (!this.partes) {
      caja.innerHTML = `<h2>Comprar en partes</h2>
        <p class="estado">Hasta ${g.partes || 2} partes, en los días de cobro con más sobrante.</p>
        <button id="pc-dividir" class="boton-mediano">Dividir en partes</button>`;
      return;
    }
    const filas = this.partes.map((p, i) => {
      const otros = this.partes.filter((_, j) => j !== i);
      const e = this.evaluar(m, p.fecha, p.monto, otros);
      const texto = { verde: "No afecta nada", amarillo: "Corre otras fechas", rojo: "Deja algo sin cubrir", gris: e.fuera ? "Fuera de 30 días" : "Todavía no hay dinero" }[e.color];
      return `<li class="pc-parte">
          <div class="pc-parte-cabeza"><strong>Parte ${i + 1}</strong><span class="pc-chip mv-${e.color}">${texto}</span></div>
          <div class="pc-parte-campos">
            <label>Fecha<input type="date" data-pc-parte-fecha="${i}" value="${p.fecha}"></label>
            <label>Monto<input type="number" inputmode="decimal" step="0.01" min="0.01" data-pc-parte-monto="${i}" value="${p.monto.toFixed(2)}"></label>
          </div>
        </li>`;
    }).join("");
    const todas = this.partes;
    const suma = redondear(todas.reduce((s, p) => s + p.monto, 0));
    const base = Proyeccion.planDeudas({ pr: m.prLargo });
    const con = Proyeccion.planDeudas({ pr: m.prLargo, ajustes: todas });
    const minCon = this.minimo(this.prCon(m, todas.filter(p => m.pr.porDia[p.fecha] || p.fecha < m.fechas[0])));
    const corre = { renta: this.diasEntre(base.rentaCero, con.rentaCero), colchon: this.diasEntre(base.colchonLleno, con.colchonLleno), amigo: this.diasEntre(base.amigoCero, con.amigoCero) };
    const despuesLimite = todas.some(p => p.fecha > g.fechaLimite);
    caja.innerHTML = `<h2>Comprar en partes</h2>
      <ul class="pc-partes">${filas}</ul>
      <p class="pc-suma ${Math.abs(suma - g.monto) > 0.005 ? "error" : ""}">Suma de las partes: <strong>${dinero(suma)}</strong> de ${dinero(g.monto)}</p>
      <h3 class="pc-sub">Efecto total</h3>
      <ul class="pc-cambian">
        <li>Saldo más bajo del mes: ${this.plata(minCon.saldo)} · ${this.textoDia(minCon.fecha)}</li>
        <li>${this.textoCorre(corre.renta, "Renta atrasada en cero")}</li>
        <li>${this.textoCorre(corre.colchon, `Colchón en ${dinero(Plan.metaColchon())}`)}</li>
        <li>${this.textoCorre(corre.amigo, "Préstamo del amigo en cero")}</li>
      </ul>
      ${despuesLimite ? `<p class="aviso-movido">Una parte queda después de la fecha límite.</p>` : ""}
      <p class="ayuda">Es una estimación, no una orden.</p>
      <button id="pc-elegir-partes" class="boton-grande deuda">Elegir estas fechas y montos</button>
      <button id="pc-sugerir" class="boton-chico">Volver a la sugerencia</button>`;
  },

  // Cambiar el monto de una parte: la última (o la anterior, si se cambia la última) se ajusta para que la suma siga igual
  cambiarMontoParte(i, valor) {
    const g = this._g;
    const v = redondear(Number(valor));
    if (!(v > 0) || v >= g.monto) { this.mostrarPartes(); return; }
    this.partes[i].monto = v;
    const j = i === this.partes.length - 1 ? i - 1 : this.partes.length - 1;
    const resto = redondear(g.monto - this.partes.reduce((s, p, k) => s + (k === j ? 0 : p.monto), 0));
    if (resto <= 0) { Pantalla.aviso("Ese monto no deja nada para la otra parte"); this.partes[i].monto = redondear(this.partes[i].monto - (0.01 - resto)); }
    this.partes[j].monto = Math.max(0.01, redondear(g.monto - this.partes.reduce((s, p, k) => s + (k === j ? 0 : p.monto), 0)));
    this.mostrarPartes();
  },

  elegir(partes) {
    if (this.actual === "temporal") return this.guardarTemporal(partes);
    const g = this._g;
    Almacen.guardarPlaneado({ id: g.id, elegido: partes.map(p => ({ fecha: p.fecha, monto: redondear(p.monto) })) });
    this.partes = null;
    this.alCambiar(partes.length > 1 ? "Guardado: comprar en partes" : `Guardado: ${this.textoDia(partes[0].fecha)}`);
    this.mostrarCuando();
  },

  async deshacer() {
    if (!(await preguntar("¿Quitar la fecha elegida?\nEl gasto vuelve a quedar sin fecha.", "Sí, quitar"))) return;
    Almacen.guardarPlaneado({ id: this.actual, elegido: null });
    this.alCambiar("Fecha quitada");
    this.mostrarCuando();
  },

  iniciar() {
    $("volver-planeados").addEventListener("click", () => {
      $("pantalla-planeados").hidden = true;
      $("pantalla-inicio").hidden = false;
      window.scrollTo(0, 0);
    });
    $("pl-agregar").addEventListener("click", () => this.abrirFormulario());
    $("pl-semana").addEventListener("click", e => {
      const c = e.target.closest("[data-pl-cuando]"); if (c) return this.abrirCuando(c.dataset.plCuando);
      const mv = e.target.closest("[data-pl-mover]"); if (mv) return this.moverParte(mv.dataset.plMover, Number(mv.dataset.plParte), mv.dataset.plFecha);
      if (e.target.closest("[data-pl-cubrir]")) Cubrir.abrir();
    });
    // Los mismos botones sirven en Metas y en Pagos fijos → Se repiten
    const tocar = e => {
      const c = e.target.closest("[data-pl-cuando]"); if (c) this.abrirCuando(c.dataset.plCuando);
      const k = e.target.closest("[data-pl-compre]"); if (k) this.comprar(k.dataset.plCompre);
      const an = e.target.closest("[data-pl-anotar]"); if (an) { const g = Almacen.leerPlaneados().find(x => x.id === an.dataset.plAnotar); if (g) abrirFormulario("gasto", { categoria: g.categoria, nota: g.nombre }); }
      const sk = e.target.closest("[data-pl-saltar]"); if (sk) this.saltar(sk.dataset.plSaltar);
      const ed = e.target.closest("[data-pl-editar]"); if (ed) this.abrirFormulario(Almacen.leerPlaneados().find(x => x.id === ed.dataset.plEditar));
      const b = e.target.closest("[data-pl-borrar]"); if (b) this.borrar(b.dataset.plBorrar);
    };
    $("pl-lista").addEventListener("click", tocar);
    $("pf-repiten").addEventListener("click", tocar);
    $("volver-cuando").addEventListener("click", () => this.cerrarCuando());
    $("pantalla-cuando").addEventListener("click", e => {
      const vis = e.target.closest("[data-pc-vista]");
      if (vis) { Almacen.guardarFuturo({ vista: vis.dataset.pcVista }); this.mostrarCuando(); }
      const d = e.target.closest("[data-pc-dia]");
      if (d) { this.dia = d.dataset.pcDia; this.mostrarCuando(); $("pc-impacto").scrollIntoView({ block: "nearest" }); }
      const el = e.target.closest("[data-pc-elegir]"); if (el) this.elegir([{ fecha: el.dataset.pcElegir, monto: this._g.monto }]);
      if (e.target.closest("#pc-elegir-dia")) this.elegir([{ fecha: this.dia, monto: this._g.monto }]);
      if (e.target.closest("#pc-dividir") || e.target.closest("#pc-sugerir")) { this.partes = this.sugerirPartes(this._m, this._g); this.mostrarPartes(); }
      if (e.target.closest("#pc-elegir-partes")) this.elegir(this.partes);
      if (e.target.closest("#pc-deshacer")) this.deshacer();
      const opMover = e.target.closest("[data-op-mover]");
      if (opMover) Mover.abrir(opMover.dataset.opMover, "pantalla-cuando", ArrastreUI.escenario(),
        { partes: (this._movimientos || {})[opMover.dataset.opMover], motivo: `Para "${this._g.nombre}"` });
      if (e.target.closest("[data-op-partes]")) {
        const g = this._g;
        if (g.temporal) Object.assign(this.temporal, { enPartes: true, partes: 2 });
        else if (!g.enPartes) Almacen.guardarPlaneado({ id: g.id, enPartes: true, partes: g.partes && g.partes > 1 ? g.partes : 2 });
        this._g = this.gastoActual();
        this.partes = this.sugerirPartes(this._m, this._g);
        Pantalla.aviso("Aplicado: comprar en partes");
        this.mostrarCuando();
      }
      if (e.target.closest("[data-op-menos]")) {
        const v = redondear(Number($("pc-menos-monto").value));
        if (v > 0) {
          if (this.actual === "temporal") this.temporal.monto = v;
          else Almacen.guardarPlaneado({ id: this.actual, monto: v, elegido: null });
          this.partes = null; Pantalla.aviso(`Aplicado: ${dinero(v)}`); this.mostrarCuando();
        }
      }
      if (e.target.closest("#pc-compre")) this.comprar(this.actual);
      // ¿Y si gasto…?
      if (e.target.closest("#pc-t-gaste")) {
        const t = this.temporal;
        this.cerrarCuando();
        abrirFormulario("gasto", { monto: t.monto, fecha: t.fecha });
      }
      if (e.target.closest("#pc-t-guardar")) {
        const t = this.temporal, nombre = ($("pc-t-nombre").value || "").trim();
        this.cerrarCuando();
        abrirFormulario("planeado");
        $("f-monto").value = t.monto.toFixed(2);
        $("f-fecha").value = t.fecha;
        if (nombre) $("f-nombre").value = nombre;
      }
    });
    $("pantalla-cuando").addEventListener("change", e => {
      if (this.actual !== "temporal") return;
      if (e.target.id === "pc-t-monto") { this.temporal.monto = Math.max(0, redondear(Number(e.target.value) || 0)); this.partes = null; this.mostrarCuando(); }
      if (e.target.id === "pc-t-fecha" && e.target.value) {
        this.temporal.fecha = e.target.value < hoy() ? hoy() : e.target.value;
        this.temporal.fechaLimite = Jornadas.sumarDias(this.temporal.fecha, 30);
        this.dia = this.temporal.fecha; this.mostrarCuando();
      }
    });
    $("pc-partes").addEventListener("change", e => {
      const f = e.target.closest("[data-pc-parte-fecha]");
      if (f && f.value) { this.partes[Number(f.dataset.pcParteFecha)].fecha = f.value; this.mostrarPartes(); }
      const mo = e.target.closest("[data-pc-parte-monto]");
      if (mo) this.cambiarMontoParte(Number(mo.dataset.pcParteMonto), mo.value);
    });
    $("pc-sem-anterior").addEventListener("click", () => { this.semana = Math.max(0, (this.semana || 0) - 1); this.mostrarCuando(); });
    $("pc-sem-siguiente").addEventListener("click", () => { this.semana = Math.min(4, (this.semana || 0) + 1); this.mostrarCuando(); });
    $("form-campos").addEventListener("change", e => {
      if (e.target.id === "f-en-partes") $("campo-partes").hidden = !e.target.checked;
    });
    $("form-campos").addEventListener("click", e => {
      const r = e.target.closest("[data-repite]");
      if (r && formularioAbierto === "planeado") this.elegirRepite(r.dataset.repite);
      const s = e.target.closest("[data-sobre]");
      if (s && formularioAbierto === "planeado") { $("f-sobre").value = s.dataset.sobre; this.elegirRepite("semana"); }
    });
    // Al abrir la app: las veces nuevas de lo que se repite. Después de cargar TODO (sincronizar.js se carga más tarde: así sabe si es "Solo ver", que no escribe)
    window.addEventListener("load", () => this.refrescar());
    window.addEventListener("movimientos-cambiaron", () => { this.mostrarLista(); this.mostrarCuando(); });
    window.addEventListener("jornadas-cambiaron", () => this.mostrarCuando());
  }
};

// Formulario "Agregar gasto planeado"
Formularios.planeado = {
  titulo: "Agregar gasto planeado",
  campos: () => `
    <div class="campo">
      <label for="f-nombre">Nombre</label>
      <input id="f-nombre" type="text" maxlength="80" placeholder="Ej.: Arbolito de Navidad y decoraciones">
    </div>` + campoMonto() + `
    <div class="campo">
      <label id="lbl-repite">¿Se repite?</label>
      <input id="f-repite" type="hidden" value="no">
      <div class="chips" role="group" aria-labelledby="lbl-repite">
        <button type="button" class="chip" data-repite="no" aria-pressed="true">No</button>
        <button type="button" class="chip" data-repite="semana" aria-pressed="false">Cada semana</button>
        <button type="button" class="chip" data-repite="mes" aria-pressed="false">Cada mes</button>
      </div>
    </div>
    <div class="campo" id="campo-sobre" hidden>
      <label id="lbl-sobre">¿Cómo lo pagas?</label>
      <input id="f-sobre" type="hidden" value="no">
      <div class="chips" role="group" aria-labelledby="lbl-sobre">
        <button type="button" class="chip" data-sobre="no" aria-pressed="true">De una vez</button>
        <button type="button" class="chip" data-sobre="si" aria-pressed="false">Lo voy gastando</button>
      </div>
      <p id="ayuda-sobre" class="ayuda" hidden>El monto es para toda la semana, de lunes a domingo. Ponle el nombre que escribes en la nota al anotarlo: cada gasto con esa palabra baja el sobre. Lo que sobre se libera el lunes.</p>
    </div>
    <div class="campo">
      <label id="lbl-fecha" for="f-fecha">Necesito tenerlo para</label>
      <input id="f-fecha" type="date" value="${hoy()}">
    </div>
    <div class="campo" id="campo-hasta" hidden>
      <label for="f-hasta">Hasta <span class="opcional">(opcional)</span></label>
      <input id="f-hasta" type="date">
    </div>
    <p id="ayuda-repite" class="ayuda" hidden>Se cuenta en tus cuentas de los próximos 2 años, como cualquier gasto planeado. Si es algo fijo que se paga el mismo día (luz, teléfono, Netflix), va mejor en Pagos fijos. Para dejar de repetirlo: Editar → No (queda solo la próxima vez).</p>
    <div class="campo">
      <label for="f-categoria">Categoría</label>
      <select id="f-categoria">${[...CATEGORIAS, Planeados.CATEGORIA_FIESTAS].map(c => `<option>${c}</option>`).join("")}</select>
    </div>
    <div class="campo" id="campo-tipo">
      <label for="f-tipo">Tipo</label>
      <select id="f-tipo"><option value="necesito">Lo necesito</option><option value="espera">Puede esperar</option></select>
    </div>
    <label class="mv-check" id="campo-partes-check"><input id="f-en-partes" type="checkbox"> Se puede comprar en partes</label>
    <div class="campo" id="campo-partes" hidden>
      <label for="f-partes">Cantidad de partes</label>
      <select id="f-partes"><option value="2">2</option><option value="3">3</option></select>
    </div>
    <div class="campo">
      <label for="f-nota">Nota <span class="opcional">(opcional)</span></label>
      <input id="f-nota" type="text" maxlength="120">
    </div>`,
  guardar(mostrarError) {
    // v130 · Un gasto de una vez es una meta (fecha opcional); también el que viene de "¿Y si gasto…?"
    const plan = Metas.pendiente; Metas.pendiente = null;
    const rep = $("f-repite").value;
    const anterior = Planeados.editando ? Almacen.leerPlaneados().find(x => x.id === Planeados.editando) : null;
    if (rep === "no" && !(anterior && Planeados.repetido(anterior))) {
      const nombre = $("f-nombre").value.trim(), montoTxt = $("f-monto").value.trim(), monto = redondear(Number(montoTxt));
      const fecha = $("f-fecha").value || null;
      if (!nombre) { Metas.pendiente = plan; return mostrarError("Escribe el nombre."); }
      if (montoTxt === "" || !(monto > 0)) { Metas.pendiente = plan; return mostrarError("El monto debe ser mayor que 0."); }
      if (fecha && fecha < hoy() && !(anterior && anterior.fechaLimite === fecha)) { Metas.pendiente = plan; return mostrarError("Esa fecha ya pasó. Elige hoy, un día que viene, o déjalo sin fecha."); }
      const comunes = { nombre, monto, fechaLimite: fecha, categoria: $("f-categoria").value, nota: $("f-nota").value.trim(), tipo: $("f-tipo").value, enPartes: false, partes: 1 };
      let id;
      if (anterior) { Almacen.guardarPlaneado({ id: anterior.id, ...comunes, meta: anterior.meta || { hechos: {} }, elegido: null }); id = anterior.id; }
      else id = Almacen.guardarPlaneado({ ...comunes, meta: { hechos: {} } }).id;
      Planeados.editando = null; Metas._largo = null;
      cerrarFormulario();
      if (anterior) return Planeados.alCambiar("Guardado");
      Metas.abrir(id, "pantalla-planeados");
      return Planeados.alCambiar("Meta creada");
    }
    const nombre = $("f-nombre").value.trim();
    const montoTxt = $("f-monto").value.trim();
    const monto = redondear(Number(montoTxt));
    const sobre = rep === "semana" && $("f-sobre").value === "si";
    const fechaLimite = sobre ? (anterior && Planeados.esSobre(anterior) ? anterior.repite.desde : Planeados.domingoDe(hoy())) : $("f-fecha").value;
    if (!nombre) return mostrarError("Escribe el nombre.");
    if (montoTxt === "" || !(monto > 0)) return mostrarError("El monto debe ser mayor que 0.");
    if (!fechaLimite) return mostrarError(rep === "no" ? "Elige para qué fecha lo necesitas." : "Elige la primera vez.");
    // Una fecha que ya pasó no sirve para planear (salvo que sea la que ya tenía al editar otra cosa)
    if (rep === "no" && fechaLimite < hoy() && !(anterior && anterior.fechaLimite === fechaLimite)) return mostrarError("Esa fecha ya pasó. Elige hoy o un día que viene.");
    const comunes = { nombre, monto, categoria: $("f-categoria").value, nota: $("f-nota").value.trim() };

    // 2.4 · Se repite: las partes son todas las veces de los próximos 2 años
    if (rep !== "no") {
      const hasta = $("f-hasta").value || null;
      if (hasta && hasta < fechaLimite) return mostrarError("La fecha final tiene que ser después de la primera vez.");
      const datos = { id: anterior ? anterior.id : undefined, ...comunes, fechaLimite, tipo: "espera", enPartes: false, partes: 1, repite: { cada: rep, desde: fechaLimite, hasta }, sobre };
      datos.elegido = Planeados.materializar({ ...(anterior || {}), ...datos, elegido: anterior && Planeados.repetido(anterior) ? anterior.elegido : null });
      if (!datos.elegido.some((p, i) => !p.saltada && !p.retirada && p.fecha >= hoy())) return mostrarError("Con esas fechas no queda ninguna vez por delante.");
      if (!Almacen.guardarPlaneado(datos)) return mostrarError("No se pudo guardar en este dispositivo.");
      Planeados.editando = null;
      cerrarFormulario();
      return Planeados.alCambiar("Guardado");
    }

    // Dejó de repetirse: queda UNA sola vez (la próxima) como gasto de una vez. Es un gasto nuevo: así lo ya comprado de antes no se confunde con él.
    if (anterior && Planeados.repetido(anterior)) {
      const px = Planeados.proxima(anterior);
      const nuevo = Almacen.guardarPlaneado({ ...comunes, fechaLimite: px ? px.fecha : fechaLimite, tipo: $("f-tipo").value, enPartes: false, partes: 1,
        elegido: px ? [{ fecha: px.fecha, monto }] : null });
      if (!nuevo) return mostrarError("No se pudo guardar en este dispositivo.");
      Almacen.borrarPlaneado(anterior.id);
      Planeados.editando = null;
      cerrarFormulario();
      return Planeados.alCambiar(px ? `Ya no se repite: queda el ${Futuro.diaCorto(px.fecha)}` : "Ya no se repite");
    }

    const enPartes = $("f-en-partes").checked;
    const datos = { id: Planeados.editando || undefined, ...comunes, fechaLimite, tipo: $("f-tipo").value, enPartes, partes: enPartes ? Number($("f-partes").value) : 1 };
    // Si cambió el monto, la fecha elegida ya no corresponde
    if (anterior && anterior.elegido && Math.abs(anterior.monto - monto) > 0.005) datos.elegido = null;
    if (!Almacen.guardarPlaneado(datos)) return mostrarError("No se pudo guardar en este dispositivo.");
    Planeados.editando = null;
    cerrarFormulario();
    Planeados.alCambiar("Guardado");
  }
};

if (Datos.actual) Planeados.iniciar();
