/* MOTOR DEL ESTRATEGA: solo cuentas, nada de pantalla. Todo sale de Proyeccion (la misma cuenta de la app).
 * decisiones(): qué hacer con el faltante más cercano. estrategias(): en qué orden usar lo que sobra de cada cheque.
 * No supone horas extra ni pagos que no estén en la app; el tren y el taxi no se tocan. Nada se guarda ni se paga desde aquí. */
const Motor = {
  DIAS: 400,
  unicaDesde() { const n = Number(Almacen.leerMapa("estratega").unicaDesde); return n > 0 ? n : 25; }, // se cambia en Tu consejero, Estrategia
  _k: null, _v: {},
  memo(k, f) { const s = JSON.stringify([hoy(), Dinero.actual(), Almacen.leerMovimientos().length, Almacen.leerPlaneados(), Almacen.leerPlanesDeuda(), Almacen.leerMapa("estratega").unicas, Almacen.leerMapa("estratega").unicaDesde, Almacen.leerMetaSync(), Cuentas.firma(), Comisiones.todas()]); if (s !== this._k) { this._k = s; this._v = {}; } return k in this._v ? this._v[k] : (this._v[k] = f()); },
  calcular(mod = {}) { return Proyeccion.calcular({ horizonte: this.DIAS, sinAportes: true, ...mod }); },
  fin(pr, f) { const d = Object.keys(pr.porDia).filter(x => x <= f).sort().pop(); return d ? pr.porDia[d].saldoFin : 0; },
  minimo(pr, a, b) { return Object.keys(pr.porDia).filter(d => d >= a && d <= b).reduce((m, d) => Math.min(m, pr.porDia[d].saldoFin), Infinity); },

  // ---------- El hueco: caminos con su cuenta hecha ----------
  hueco() { return this.memo("hueco", () => { const pr = this.calcular(), f = Proyeccion.faltante(pr); return f ? { pr, f } : null; }); },
  decisiones() {
    return this.memo("dec", () => {
      const h = this.hueco(); if (!h) return [];
      const { pr, f } = h, sig = pr.cheques.find(c => c > f.fecha), r = [], hasta = sig ? Jornadas.sumarDias(sig, 6) : f.fin;
      const prueba = (id, x, mod) => { const q = this.calcular(mod); r.push({ id, ...x, mod, el: redondear(this.fin(q, f.fecha)), sig, luego: sig ? redondear(this.fin(q, sig) - (x.debe || 0)) : null, cierra: this.minimo(q, hoy(), hasta) >= -0.005 }); };
      // Pasar al próximo cheque lo que queda corto y ya está planeado a una deuda
      pr.lineas.filter(l => l.id === "plandeuda" && l.fecha <= f.fecha && f.cortos.some(n => l.nombre.startsWith(n))).slice(0, 1).forEach(l => {
        const m = -l.monto, parte = redondear(m - f.falta), al = (monto, fecha, n) => ({ fecha, monto: -monto, nombre: n });
        const quita = al(-m, l.fecha, "Se mueve");
        if (parte > 20) { const a = Math.floor(parte / 5) * 5; prueba("partir", { titulo: `Paga ${dinero(a)} ahora y ${dinero(redondear(m - a))} con el otro cheque`, que: `Pide por escrito que te acepten ${dinero(a)} el ${Futuro.diaCorto(l.fecha)} y ${dinero(redondear(m - a))} el ${Futuro.diaCorto(sig)}.`, costo: "Necesita que te digan que sí", deudaId: l.deudaId }, { extras: [quita, al(a, l.fecha, "Primera parte"), al(redondear(m - a), sig, "Segunda parte")] }); }
        prueba("mover", { titulo: `Paga los ${dinero(m)} con el otro cheque`, que: `Pide por escrito pasar los ${dinero(m)} de la ${l.nombre.replace(/\s*\(.*/, "").toLowerCase()} al ${Futuro.diaCorto(sig)}.`, costo: "Necesita que te digan que sí", deudaId: l.deudaId }, { extras: [quita, al(m, sig, "Pago movido")] });
      });
      // Lo que ya sugiere "¿Cómo lo cubro?"
      const c = Cubrir.planear();
      if (c.f && (c.elegidas.length || c.prestamo)) {
        const com = c.elegidas.find(o => o.accion === "comida"), n = [...c.elegidas.map(o => o === com ? `súper a ${dineroCorto(Proyeccion.comidaMinima())}` : o.titulo.toLowerCase()), ...(c.prestamo ? [`préstamo de ${dineroCorto(c.prestamo.monto)}`] : [])];
        prueba("cubrir", { titulo: Proyeccion.lista(n).replace(/^./, x => x.toUpperCase()), que: "Pagas todo en su fecha, con lo que sugiere “¿Cómo lo cubro?”.", costo: c.prestamo ? `Te deja debiendo ${dineroCorto(c.prestamo.monto)} más${com ? " y haces un súper más chico" : ""}` : "Aprietas esta semana", debe: c.prestamo ? c.prestamo.monto : 0 }, Cubrir.juntar([...c.elegidas.map(o => o.mod), ...(c.prestamo ? [c.prestamo.mod] : [])]));
      }
      return r.filter(o => o.cierra);
    });
  },

  // ---------- Gastos que la app no espera (una semana normal de las últimas 4 completas) ----------
  // v160: "semana" es la mediana, no el promedio: una sola semana rara lo subía y alejaba todas las fechas.
  // No cuentan: el súper y el transporte (la app ya los aparta), los pagos fijos, lo que compraste de tus planeados y lo que ya pusiste en "Se repiten".
  sinEsperar() {
    return this.memo("fuera", () => {
      const lun = Plan.claveSemana(), d = Jornadas.sumarDias(lun, -28), ya = ["Súper", "Transporte", "Luz", "Internet", "Teléfono", ...(Bote.bebidas() ? Bote.BEBIDAS : [])]; // las bebidas con presupuesto ya están en la cuenta
      const rep = Almacen.leerPlaneados().filter(g => Planeados.seRepite(g)).map(g => ({ palabras: [g.nombre, Vigilante.normal(g.nombre).split(/\s+/).find(p => p.length > 3)].filter(Boolean) }));
      const todos = Almacen.leerMovimientos(), ms = todos.filter(m => m.tipo === "gasto" && !m.bote && !Comisiones.esperada(m, todos) && m.fecha >= d && m.fecha < lun && !ya.includes(m.categoria) && !m.vencimiento && !m.rentaMes && !m.planeadoId && !rep.some(r => Vigilante.entra(r, m)));
      // Compra única: la que marcaste, o una grande (desde unicaDesde) que no se repite en otra semana. Comida a domicilio y bebidas nunca se apartan solas.
      const mias = Almacen.leerMapa("estratega").unicas || {}, desde = this.unicaDesde(), normal = m => Vigilante.normal(m.nota || m.categoria).trim(), sem = m => Plan.claveSemana(Jornadas.aFecha(m.fecha));
      const unica = m => m.id in mias ? mias[m.id] : m.monto >= desde && !["Comida a domicilio", "Bebidas", "Snacks y bebidas"].includes(m.categoria) && !ms.some(o => normal(o) === normal(m) && sem(o) !== sem(m));
      ms.sort((a, b) => b.monto - a.monto);
      const unicas = ms.filter(unica), movs = ms.filter(m => !unicas.includes(m)), suma = l => redondear(l.reduce((s, m) => s + m.monto, 0));
      const semanas = [0, 7, 14, 21].map(n => suma(movs.filter(m => sem(m) === Jornadas.sumarDias(d, n)))), o = [...semanas].sort((a, b) => a - b);
      return { semana: redondear((o[1] + o[2]) / 2), semanas, menor: o[0], mayor: o[3], movs, unicas, totalUnicas: suma(unicas) };
    });
  },

  // ---------- Reparte lo que sobra de cada cheque, en orden, sin dejar ningún día en negativo ----------
  repartir(pr, items, gastoSemana = 0) {
    const dias = Object.keys(pr.porDia).sort(), fin = dias[dias.length - 1], min = {}; let m = Infinity;
    const gasto = f => gastoSemana * Math.max(0, Jornadas.diasEntre(hoy(), f)) / 7;
    dias.slice().reverse().forEach(d => { m = Math.min(m, pr.porDia[d].saldoFin - gasto(d)); min[d] = m; });
    const cola = items.map(i => ({ ...i, queda: i.monto, pagos: [], listo: i.monto <= 0.005 ? "ya" : null })); let usado = 0;
    pr.cheques.filter(c => min[c] !== undefined && c < fin).forEach(c => {
      let libre = redondear(min[c] - usado);
      for (const i of cola) {
        if (i.queda <= 0.005) continue;
        const pago = Math.min(i.queda, libre); if (pago < Math.min(20, i.queda) || pago <= 0.005) break;
        const v = redondear(pago < i.queda ? Math.floor(pago) : pago);
        i.queda = redondear(i.queda - v); i.pagos.push({ fecha: c, monto: v }); usado += v; libre = redondear(libre - v);
        if (i.queda <= 0.005) i.listo = c; else break;
      }
    });
    return cola;
  }
};
