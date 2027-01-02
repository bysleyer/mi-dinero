/*
 * EL BOTE (v161): lo que sobra del transporte, del súper y de las bebidas se guarda solo. Aquí solo la cuenta; se ve en bote-pantalla.js.
 *   Transporte: cada día de trabajo, al terminar el día. Súper: al terminar el día después del cobro (sábado). Bebidas: un presupuesto por semana, al terminar el domingo.
 *   Si te pasas, se resta (se puede apagar) y nunca baja de $0: lo que no alcance sale de Puedes gastar.
 * No se guarda el saldo: sale de tus movimientos, así que anotar tarde o borrar algo lo corrige solo.
 * Lo del bote no es dinero disponible: proyeccion.js lo resta desde hoy. Lo que ya pasaste a una cuenta de ahorro no está en Tengo y no se resta otra vez.
 * plan.bote: { desde, meta, sube, cuenta, reglas: [{ desde, tr, su, bebida, resta, ext }], rotos: [{ id, fecha, monto, motivo, sube, momento }] }
 *   Cada regla vale desde su día: cambiar una no toca los días que ya cerraron.
 * En los movimientos, "bote" es cuánto de ese movimiento es del bote: un gasto (salió del bote), o un traspaso a tu ahorro o de vuelta. "paseo": un viaje que no fue para el trabajo.
 */
const Bote = {
  ESTRENO: "2027-01-04", BEBIDAS: ["Bebidas", "Snacks y bebidas"], NORMAL: { tr: true, su: true, bebida: null, resta: true, ext: false },
  _k: null, _e: null,

  datos() { const b = Almacen.leerPlan().bote, o = b && typeof b === "object" ? b : {}; return { desde: this.ESTRENO, meta: 100, sube: 20, cuenta: null, ...o, reglas: Array.isArray(o.reglas) ? o.reglas : [], rotos: Array.isArray(o.rotos) ? o.rotos : [] }; },
  poner(x) { const p = Almacen.leerPlan(); p.bote = { ...(p.bote || {}), ...x }; return Almacen.guardarPlan(p); },
  regla(f = hoy(), b = this.datos()) { const r = b.reglas.filter(x => x.desde <= f).pop(); return { ...this.NORMAL, ...(r || {}) }; },
  cambia(x) { const b = this.datos(), h = hoy(); return this.poner({ reglas: [...b.reglas.filter(r => r.desde < h), { ...this.regla(h, b), ...x, desde: h }] }); },

  // ---------- Presupuestos ----------
  cobro() { return Math.max(0, Jornadas.DIAS.indexOf(Mover.config().chequeDia)); },
  super(f, ext) { return Datos.conFecha(f, () => { const g = Vencimientos.gasto("comida"), m = Proyeccion.comidaMinima(); return g ? (ext && m != null ? m : g.monto) : 0; }); },
  suma(l) { return redondear(l.reduce((s, m) => s + m.monto, 0)); },
  // Lo gastado de unas categorías entre dos días. Lo que salió del bote y los paseos no cuentan
  gastado(cats, a, b = a) { return this.suma(Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && m.fecha >= a && m.fecha <= b && cats.includes(m.categoria) && !m.bote && !m.paseo)); },
  // Bebidas que faltan por gastar esta semana y las de una semana completa (proyeccion.js las aparta como el transporte)
  bebidas() { const b = this.datos(), v = this.regla(hoy(), b).bebida, l = Plan.claveSemana(), d = Jornadas.sumarDias(l, 6); return v > 0 ? { monto: v, falta: d < b.desde ? 0 : redondear(Math.max(0, v - this.gastado(this.BEBIDAS, l, d))) } : null; },
  // Una semana normal de bebidas (las últimas 8 completas), para proponer el presupuesto
  sugerida() {
    const l = Plan.claveSemana(), s = []; for (let i = 8; i > 0; i--) { const a = Jornadas.sumarDias(l, -7 * i), v = this.gastado(this.BEBIDAS, a, Jornadas.sumarDias(a, 6)); if (v > 0) s.push(v); }
    if (!s.length) return null; s.sort((a, b) => a - b); const n = s.length; return redondear((s[(n - 1) >> 1] + s[n >> 1]) / 2);
  },
  // El súper de la semana de ese cobro: ¿ya pasó al bote lo que sobró?
  cerroSuper(cobro) { const c = Jornadas.sumarDias(cobro, 1), b = this.datos(); return c >= b.desde && c < hoy() && this.regla(c, b).su; },
  // Ya pasó el fin de semana y la compra no está anotada (o es menos de la mitad): ese dinero sigue haciendo falta hasta el próximo cobro
  superSinComprar(ext) {
    const h = hoy(), c = Jornadas.sumarDias(h, -((Jornadas.aFecha(h).getDay() - this.cobro() + 7) % 7)); if (Jornadas.diasEntre(c, h) < 3 || this.cerroSuper(c)) return 0;
    const t = this.super(c, ext), g = this.gastado(CATEGORIAS_COMIDA, c, h); return g < t / 2 - 0.005 ? redondear(t - g) : 0;
  },

  // ---------- La cuenta, día por día ----------
  // Devuelve { L: lo que entró y salió, espera: súper que entró sin haber comprado (no abre el bote ni se saca), n }
  entradas(hasta = hoy()) {
    const b = this.datos(), L = [], cat = CATEGORIAS_COMIDA, dia = {}, jor = {}; let n = 0, espera = 0, debe = 0, sobro = 0, suG = 0, suT = 0;
    Almacen.leerMovimientos().forEach(m => { if (m.tipo === "gasto") (dia[m.fecha] = dia[m.fecha] || []).push(m); }); Almacen.leerJornadas().forEach(j => { jor[j.fecha] = j; });
    const del = (f, cs) => this.suma((dia[f] || []).filter(m => cs.includes(m.categoria) && !m.bote && !m.paseo)), mas = (f, i) => Jornadas.sumarDias(f, i), C = this.cobro();
    // Pone o quita. Al quitar, nunca más de lo que hay ni del súper sin comprar; devuelve lo que no alcanzó
    const pon = (f, k, nombre, d, v, x = {}) => { const q = v < 0 ? -Math.min(-v, Math.max(0, redondear(n - espera))) : v, corto = redondear(q - v); n = redondear(n + q); L.push({ f, k, n: nombre, d, v: q, corto, ...x }); return corto; };
    const usado = (t, g) => `Te tocaban ${dinero(t)} y gastaste ${dinero(g)}`;
    const sale = (a, z) => redondear(this.suma(b.rotos.filter(x => x.fecha >= a && x.fecha <= z)) + Object.keys(dia).filter(f => f >= a && f <= z).reduce((s, f) => s + dia[f].reduce((t, m) => t + (m.bote > 0 ? m.monto : 0), 0), 0));
    for (let f = b.desde; f < hasta; f = mas(f, 1)) {
      const r = this.regla(f, b), wd = Jornadas.aFecha(f).getDay(), lun = mas(f, -((wd + 6) % 7));
      const t = r.tr && Datos.conFecha(f, () => Vencimientos.gasto("transporte"));
      if (t && t.porDia > 0 && Proyeccion.diaConTransporte(f, (wd + 6) % 7, t.diasPorSemana, jor)) { const g = del(f, ["Transporte"]), v = redondear(t.porDia - g); pon(f, "tr", "Transporte", usado(t.porDia, g), r.resta ? v : Math.max(0, v), { fuera: !r.resta && v < -0.005, poco: g < t.porDia / 2 }); }
      if (r.bebida > 0 && wd === 0) {
        let g = 0; for (let d = lun; d <= f; d = mas(d, 1)) g = redondear(g + del(d, this.BEBIDAS)); const v = redondear(r.bebida - g - debe), antes = debe; debe = 0;
        if (v > 0.005 || (v < -0.005 && r.resta && v < -antes - 0.005)) debe = pon(f, "be", "Bebidas", `${usado(r.bebida, g)}${antes > 0.005 ? `. ${dinero(antes)} eran de la semana en que te pasaste` : ""}`, v, { luego: v < 0 }); else if (v < -0.005) debe = -v;
      }
      if (wd === C) { espera = 0; sobro = 0; suT = 0; }
      const su = del(f, cat);
      if (r.su && wd === (C + 1) % 7) {
        suT = this.super(f, r.ext); suG = redondear(del(mas(f, -1), cat) + su); const v = redondear(suT - suG); sobro = Math.max(0, v);
        if (v > 0.005 || (r.resta && v < -0.005)) pon(f, "su", "Súper", suG > 0 ? usado(suT, suG) : "No anotaste la compra", v); if (suG < suT / 2 - 0.005) espera = sobro;
      } else if (suT > 0 && su > 0) { // después del sábado sale de lo que sobró
        suG = redondear(suG + su); const q = r.resta ? su : Math.min(su, sobro); sobro = Math.max(0, redondear(sobro - su)); espera = suG < suT / 2 - 0.005 ? Math.min(espera, sobro) : 0;
        if (q > 0.005) pon(f, "su", "Súper", "Compraste después de cerrar la semana: sale de aquí", -q);
      }
      n = redondear(Math.max(0, n - sale(f, f)));
    }
    if (Jornadas.aFecha(hasta).getDay() === C) espera = 0; // llegó el otro cobro: esa compra ya no se hizo
    n = redondear(Math.max(0, n - sale(hasta > b.desde ? hasta : b.desde, "9999")));
    return { L, espera: Math.min(espera, n), n };
  },

  // Cuánto del bote está en tus cuentas de ahorro (las que no suman en Tengo). Nunca más de lo que hay en ellas
  enAhorro() {
    const por = {}; Almacen.leerMovimientos().forEach(m => { if (m.tipo !== "traspaso" || !(m.bote > 0)) return; [[m.a, 1], [m.cuenta, -1]].forEach(([id, s]) => { por[id] = redondear((por[id] || 0) + s * m.bote); }); });
    return redondear(Cuentas.dinero().filter(c => !c.enTengo && por[c.id] > 0).reduce((s, c) => s + Math.max(0, Math.min(por[c.id], Cuentas.saldo(c))), 0));
  },

  // Todo junto. "aparte": lo que sigue en Tengo y no puedes gastar. "sacable": sin el súper que no has comprado. Se recuerda hasta que cambie algo
  estado() {
    const k = [hoy(), ...["movimientos", "plan", "jornadas", "diasLibres", "cambiosDatos", "datos", "cuentas"].map(x => localStorage.getItem(Almacen.prefijo + x))], v = this._k;
    if (v && k.every((x, i) => x === v[i])) return this._e;
    const b = this.datos(), e = this.entradas(), movs = Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && m.bote > 0);
    const abrio = movs.reduce((u, m) => m.creado > u ? m.creado : u, ""), rotos = b.rotos.filter(x => x.momento > abrio); // al gastarlo abierto, la meta vuelve a la de siempre
    const meta = redondear(b.meta + this.suma(rotos.map(x => ({ monto: Number(x.sube) || 0 })))), sacable = redondear(Math.max(0, e.n - e.espera)), ahorro = this.enAhorro();
    this._k = k; return (this._e = { ...e, b, meta, rotos: rotos.length, sacable, ahorro, abierto: sacable > 0.005 && sacable >= meta - 0.005, empezo: hoy() >= b.desde, aparte: redondear(Math.max(0, e.n - ahorro)), sobra: redondear(Math.max(0, ahorro - e.n)) });
  },
  // Lo que puedes pasar ya a tu ahorro
  porPasar(s = this.estado()) { return redondear(Math.max(0, s.sacable - s.ahorro)); },
  // Si sacas "m": primero lo que sigue en Tengo; lo demás hay que traerlo del ahorro
  delAhorro(m, s = this.estado()) { return redondear(Math.max(0, Math.min(s.ahorro, m - this.porPasar(s)))); }
};
