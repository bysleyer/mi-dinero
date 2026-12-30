/*
 * APORTES: guardar algo cada cierto tiempo (en cada cobro, cada semana, cada 2 semanas, cada mes o cuando quieras).
 * La app no mueve dinero del banco: cuando toca, sale en "Lo que viene" y pregunta. No se guarda nada hasta que dices que sí.
 * En Futuro y en Puedes gastar se resta desde que lo programas (proyecta), si cabe y si no lo apagaste (fuera).
 *   a Emergencias → sube lo que llevas ahí        a una meta → es un aporte de esa meta
 *   a una cuenta de ahorros → es pasar dinero de una cuenta a otra
 * Nació en Rinde (tu-dinero): si cambias uno, revisa el otro.
 * Se guardan en plan.aportes: { id, monto, destino: { tipo: "colchon" | "meta" | "cuenta", id }, cada, desde, momento, pausa, fuera,
 *   hechos: [{ toca, fecha, monto, de? } | { toca, salto: true }] }. Se sincronizan y van en el respaldo con el plan.
 * También pinta "Pagos y emergencias": Para después, Proteger y la lista de aportes.
 */
const Aportes = {
  CADA: { cobro: "Cada vez que cobro", semana: "Cada semana", dos: "Cada 2 semanas", mes: "Cada mes", libre: "Cuando yo quiera" },
  // Lo mismo, dicho por la app
  DICE: { cobro: "cada vez que cobras", semana: "cada semana", dos: "cada 2 semanas", mes: "cada mes", libre: "cuando quieras" },
  RITMO(a) { return this.DICE[a.cada].replace(/^./, x => x.toUpperCase()); },
  IC: '<path d="M12 4v10M8 10.500l4 4 4-4"/><path d="M4.500 15v2.500a2.500 2.500 0 0 0 2.500 2.500h10a2.500 2.500 0 0 0 2.500-2.500V15"/>',
  lista() { const l = this._prueba || Almacen.leerPlan().aportes; return Array.isArray(l) ? l : []; },
  leer(id) { return this.lista().find(a => a.id === id); },
  poner(a) { const p = Almacen.leerPlan(), l = this.lista(), i = l.findIndex(x => x.id === a.id); i < 0 ? l.push(a) : (l[i] = { ...l[i], ...a }); p.aportes = l; return Almacen.guardarPlan(p); },
  quitar(id) { const p = Almacen.leerPlan(); p.aportes = this.lista().filter(a => a.id !== id); return Almacen.guardarPlan(p); },

  // ---------- A dónde va ----------
  destinos() {
    return [{ tipo: "colchon", id: "", nombre: "Emergencias" },
      ...Metas.vivas().filter(g => Metas.falta(g) > 0.005).map(g => ({ tipo: "meta", id: g.id, nombre: g.nombre })),
      ...Cuentas.dinero().filter(c => c.tipo === "ahorro").map(c => ({ tipo: "cuenta", id: c.id, nombre: c.nombre }))];
  },
  destino(a) { return this.destinos().find(d => d.tipo === a.destino.tipo && d.id === (a.destino.id || "")); },
  sirve(a) { return !a.pausa && !!this.destino(a); },
  paraMeta(id) { return this.lista().some(a => a.destino.tipo === "meta" && a.destino.id === id && a.cada !== "libre" && this.sirve(a)); },
  ico(d) { return d && d.tipo === "cuenta" ? Cuentas.ico(null, "ahorro") : `<span class="px-ico i-otro">${Piel.ic(d && d.tipo === "colchon" ? MasPiel.ESCUDO : this.IC)}</span>`; },
  // Lo que propone: su monto, o lo que le falta a la meta si es menos
  monto(a) { return a.destino.tipo === "meta" ? Math.min(a.monto, Metas.falta(Metas.leer(a.destino.id))) : a.monto; },

  // ---------- Cuándo toca ----------
  fechas(a) { // { ultima, sigue }: la última que ya llegó y la próxima. En "cada cobro" cuenta el cobro que anotas, no el que se espera
    const h = hoy();
    if (a.cada === "libre") return {};
    if (a.cada === "cobro") {
      const c = Almacen.leerMovimientos().filter(m => esCheque(m) && m.creado > a.momento && m.fecha >= a.desde && m.fecha <= h).map(m => m.fecha).sort();
      const ya = new Set(c); return { ultima: c.pop(), sigue: Proyeccion.calcular({ horizonte: 45, sinAportes: true }).cheques.find(f => f >= h && !ya.has(f)) };
    }
    if (a.desde > h) return { sigue: a.desde };
    if (a.cada === "mes") { const dia = Number(a.desde.slice(8)); let u = a.desde, s; while ((s = Cuentas.siguiente(u, dia, false)) <= h) u = s; return { ultima: u, sigue: s }; }
    const n = a.cada === "dos" ? 14 : 7, u = Jornadas.sumarDias(a.desde, Math.floor(Jornadas.diasEntre(a.desde, h) / n) * n); return { ultima: u, sigue: Jornadas.sumarDias(u, n) };
  },
  toca(a) { const u = this.sirve(a) && this.fechas(a).ultima; return u && !(a.hechos || []).some(x => x.toca && x.toca >= u) ? u : null; },
  cuando(a) {
    if (a.pausa) return "En pausa"; if (!this.destino(a)) return a.destino.tipo === "meta" ? "Esa meta ya se completó" : "Esa cuenta ya no está";
    const t = this.toca(a); if (t) return `Tocaba ${Cuentas.fecha(t)}`.replace("Tocaba hoy", "Toca hoy");
    const s = this.fechas(a).sigue; if (s && this.noCabe(a, s)) return `No te cabe ${Cuentas.fecha(s)}`; return s ? `${this.RITMO(a)}. Sigue ${Cuentas.fecha(s)}` : this.RITMO(a);
  },

  // ---------- En Futuro y en Puedes gastar ----------
  DIAS: 92, _memo: {}, _v: "",
  hay() { return this.lista().some(a => this.cuenta(a)); },
  cuenta(a) { return !a.fuera && a.cada !== "libre" && this.sirve(a); },
  // De dónde saldría: la cuenta principal (al guardarlo se puede cambiar)
  origen(d) { const l = Cuentas.dinero().filter(c => c.id !== d.id); return (l.find(c => c.principal) || l[0] || {}).id; },
  resta(d, proteger) { return d.tipo === "colchon" ? proteger : d.tipo === "meta" || (!!this.origen(d) && this.baja(d, this.origen(d))); },
  dias(a, hasta, cobros) { // las fechas en que toca, de hoy a "hasta"
    const h = hoy(), r = this._sin !== a.id && this.toca(a) ? [h] : [];
    if (a.cada === "cobro") return [...r, ...cobros.filter(c => c >= h && c <= hasta)];
    const dia = Number(a.desde.slice(8));
    for (let f = this.fechas(a).sigue; f && f <= hasta; f = a.cada === "mes" ? Cuentas.siguiente(f, dia, false) : Jornadas.sumarDias(f, a.cada === "dos" ? 14 : 7)) r.push(f);
    return r;
  },
  // Cuáles caben: en orden de fecha, uno cabe si en los 3 meses que siguen a ese día ningún día queda bajo cero.
  // Se decide con la cuenta base (sin "¿Y si…?"), para que probar un gasto no quite un aporte a escondidas.
  proyecta(o, horizonte) {
    const H = Math.max(this.DIAS, horizonte), v = [Almacen.version, hoy(), Dinero.actual(), this._sin || "", this._prueba ? JSON.stringify(this._prueba) : ""].join("|"), k = JSON.stringify([H, o]);
    if (v !== this._v) { this._v = v; this._memo = {}; } if (this._memo[k]) return this._memo[k];
    const pr = Proyeccion.calcular({ ...o, horizonte: H + this.DIAS, sinAportes: true }), dias = Object.keys(pr.porDia).sort(), saldo = dias.map(f => pr.porDia[f].saldoFin), fin = Jornadas.sumarDias(hoy(), H - 1);
    const l = this.lista().filter(a => this.cuenta(a)).flatMap(a => { const d = this.destino(a); return this.resta(d, o.proteger) ? this.dias(a, fin, pr.cheques).map(fecha => ({ id: a.id, fecha, tipoDestino: d.tipo, destino: d.id, nombre: `Aporte a ${d.nombre}`, monto: a.monto })) : []; }).sort((x, y) => x.fecha.localeCompare(y.fecha));
    const falta = {}, van = [], no = []; let usado = 0;
    l.forEach(x => {
      if (x.tipoDestino === "meta") { const q = falta[x.destino] ?? Metas.falta(Metas.leer(x.destino)); x.monto = redondear(Math.min(x.monto, q)); if (x.monto < 0.005) return; falta[x.destino] = q; }
      const i = dias.indexOf(x.fecha), libre = redondear(Math.min(...saldo.slice(i, i + this.DIAS)) - usado);
      if (libre < x.monto - 0.005) return no.push(x);
      van.push(x); usado = redondear(usado + x.monto); if (x.tipoDestino === "meta") falta[x.destino] = redondear(falta[x.destino] - x.monto);
    });
    return (this._memo[k] = { van, no });
  },
  noCabe(a, f) { return this.cuenta(a) && this.proyecta({ proteger: Proyeccion.protegerColchon() }, this.DIAS).no.some(x => x.id === a.id && x.fecha === f); },
  // La cuenta como si este aporte ya no tocara hoy (para no restarlo dos veces mientras lo guardas)
  sinEste(id, fn) { this._sin = id; try { return fn(); } finally { this._sin = null; } },
  // La cuenta como quedaría con esta lista de aportes, sin guardarla
  conLista(l, fn) { this._prueba = l; try { return fn(); } finally { this._prueba = null; } },

  // ---------- Qué cambia si lo guardas ----------
  // Baja lo que puedes gastar: una meta siempre; Emergencias, si está protegida; una cuenta, si no suma en Tengo
  baja(d, de) { return d.tipo === "meta" || (d.tipo === "colchon" ? Proyeccion.protegerColchon() : !!Cuentas.de(de).enTengo && !Cuentas.de(d.id).enTengo); },
  prueba(m) { const v = Dinero.actual; Dinero.actual = function () { return redondear(v.call(Dinero) - m); }; try { return Plan.semanaReal(); } finally { Dinero.actual = v; } },
  efecto(d, m, de, id) {
    const x = Plan.semanaReal().libre, x0 = this.sinEste(id, () => Plan.semanaReal().libre); // x0: sin contar este
    if (!this.baja(d, de)) return [d.tipo === "colchon" ? `Puedes gastar no cambia porque <b>Proteger</b> está apagado.` : `Puedes gastar sigue en ${dinero(x)}.`];
    if (!(m > 0)) return ["Escribe cuánto y te digo cómo queda lo que puedes gastar."];
    const y = this.sinEste(id, () => this.prueba(m).libre);
    return m > x0 + 0.005 ? [`Hoy puedes gastar ${dinero(x0)}. Parte de esos ${dinero(m)} ya va para tus pagos.`, true] : [`Puedes gastar ${Math.abs(x - y) < 0.005 ? `sigue en ${dinero(x)}${x0 > x + 0.005 ? ": ya lo estaba contando" : ""}` : `${y < x ? "baja" : "sube"} de ${dinero(x)} a <b>${dinero(y)}</b>`}.`];
  },

  async guardarlo(id, m, de) {
    const a = this.leer(id), d = this.destino(a), C = Cuentas, r = { toca: this.toca(a), fecha: hoy(), monto: m }; let volver;
    if (d.tipo === "meta") {
      const g = Metas.leer(d.id), falta = Metas.falta(g); if (m > falta + 0.005) return C.error(`A ${g.nombre} solo le faltan ${dinero(falta)}.`, "cu-monto");
      if (!(await this.sinEste(id, () => Metas.puedeSacar(m, "¿Lo anoto igual?", "Sí, anotarlo")))) return;
      const antes = JSON.parse(JSON.stringify(g.meta || { hechos: {} })), hechos = { ...antes.hechos }; hechos[hoy()] = redondear((Number(hechos[hoy()]) || 0) + m);
      if (!Almacen.guardarPlaneado({ id: d.id, meta: { ...antes, hechos } })) return C.error("No se pudo guardar en este aparato."); Metas._largo = null;
      volver = () => { Almacen.guardarPlaneado({ id: d.id, meta: antes }); Metas._largo = null; };
    } else if (d.tipo === "colchon") {
      const p = Almacen.leerPlan(), fuera = redondear(Dinero.actual() - p.sobres.colchon); if (m > fuera + 0.005) return C.error(`Fuera de Emergencias solo tienes ${dinero(Math.max(0, fuera))}.`, "cu-monto");
      if (Proyeccion.protegerColchon() && !(await this.sinEste(id, () => Metas.puedeSacar(m, "¿Lo anoto igual?", "Sí, anotarlo")))) return;
      p.sobres.colchon = redondear(p.sobres.colchon + m); if (!Almacen.guardarPlan(p)) return C.error("No se pudo guardar en este aparato.");
      volver = () => { const q = Almacen.leerPlan(); q.sobres.colchon = redondear(Math.max(0, q.sobres.colchon - m)); Almacen.guardarPlan(q); };
    } else {
      const c = C.de(de); if (m > C.saldo(c) + 0.005) return C.error(`En ${c.nombre} solo hay ${dinero(C.saldo(c))}.`, "cu-monto");
      if (this.baja(d, de) && !(await this.sinEste(id, () => Metas.puedeSacar(m, "¿Lo anoto igual?", "Sí, anotarlo")))) return;
      const mov = Almacen.agregarMovimiento({ tipo: "traspaso", monto: m, fecha: hoy(), cuenta: de, a: d.id, nota: `De ${c.nombre} a ${d.nombre}` }); if (!mov) return C.error("No se pudo guardar en este aparato.");
      volver = () => Almacen.borrarMovimiento(mov.id);
    }
    const antes = a.hechos || []; this.poner({ id, hechos: [...antes, r] });
    this.cierra(`Guardaste ${dinero(m)} para ${d.nombre}. Puedes gastar ${dinero(Plan.semanaReal().libre)}`, () => { volver(); if (this.leer(id)) this.poner({ id, hechos: antes }); });
  },
  // Igual que Cuentas.listo(): primero se cierra la ventana, luego se actualiza y al final sale el aviso
  cierra(texto, deshacer) {
    const f = document.activeElement; if (f && f.matches("#hoja input")) f.blur(); Cuentas.pila = []; Nav.cerrarHoja(); Cuentas.cambio(); this.pinta();
    Pantalla.aviso(texto, deshacer ? 6000 : 4000, deshacer ? { texto: "Deshacer", fn: () => { deshacer(); Cuentas.cambio(); this.pinta(); } } : null);
  },

  // ---------- Pantalla "Pagos y emergencias" ----------
  armar() {
    const m = $("mx-apartar"), so = m.parentElement;
    m.innerHTML = '<button type="button" class="em-despues" data-em-despues></button>';
    $("p-sobres").insertAdjacentHTML("beforebegin", '<h3 class="cu-h">Lo que llevas para cada pago</h3><p class="cu-nota em-nota">Es una marca tuya: no mueve dinero ni cambia lo que puedes gastar.</p>');
    so.append($("apartar-texto"), $("apartar"));
    $("p-barra-texto").insertAdjacentHTML("afterend", `<div class="cu"><button type="button" class="cu-inter" role="switch" id="em-proteger" data-em-proteger><span><b>Proteger</b><small></small></span><i></i></button>
      <button type="button" class="boton-grande guardar" data-em-poner>Poner dinero</button></div>`);
    $("mx-colchon").closest("section").insertAdjacentHTML("afterend", '<section class="tarjeta" data-sec="colchon" id="ap-sec"><h2>Tus aportes</h2><div class="cu" id="ap-lista"></div></section>');
  },
  pinta() {
    if ($("pantalla-plan").hidden) return;
    const sem = Plan.semanaReal(), n = [...new Set(sem.cobertura.map(x => x.nombre.replace(/\s*\(.*\)\s*$/, "").trim()))], h = sem.hueco;
    const por = h ? `Aun guardando todo, el ${Futuro.dia(h.fecha)} te faltan ${dinero(h.falta)} para ${escapar(h.pago)}.`
      : sem.guardar > 0.005 ? `No lo gastes: tus próximos cobros no alcanzan solos para ${escapar(Proyeccion.lista(n.slice(0, 3)))}${n.length > 3 ? " y más" : ""}.` : "Hoy no hace falta separar nada: tus próximos cobros cubren tus pagos.";
    document.querySelector(".em-despues").innerHTML = `<span class="dx-k">Para después</span><span class="dx-cifra${sem.guardar > 0.005 ? "" : " bien"}">${dinero(sem.guardar)}</span><span class="em-por">${por}</span><span class="em-ver">Ver de dónde sale</span>`;
    const pr = Proyeccion.protegerColchon(), b = $("em-proteger"); b.setAttribute("aria-checked", pr); b.querySelector("small").textContent = pr ? "No cuenta en lo que puedes gastar" : "Ahora cuenta en lo que puedes gastar";
    const l = this.lista(), largo = x => x.length > 7; // un monto largo va debajo del nombre, para no aplastarlo
    $("ap-lista").innerHTML = `${l.length ? `<div class="hoja-lista mx-lista cu-lista">${l.map(a => { const d = this.destino(a), t = this.toca(a), n = dinero(a.monto); return `<button type="button" data-ap="${escapar(a.id)}">${this.ico(d || a.destino)}<span class="mx-txt"><b>${escapar(d ? d.nombre : a.nombre || "Aporte")}</b>${largo(n) ? `<i>${n}</i>` : ""}<small class="${t ? "em-toca" : ""}">${this.cuando(a)}</small></span>${largo(n) ? "" : `<span class="cu-num">${n}</span>`}</button>`; }).join("")}</div>`
      : '<p class="cu-motivo">Elige cuánto guardar y cada cuándo. Sale en Futuro, y ese día Hoy te pregunta si ya lo guardaste. La app no mueve dinero de tu banco.</p>'}<button type="button" class="cu-sec cu-ancho" data-ap-nuevo>${l.length ? "Agregar otro aporte" : "Programar un aporte"}</button>`;
  },

  // ---------- Lo que viene, en Hoy ----------
  enHoy(venc) {
    const ul = $("proximos-pagos"); if (!ul || typeof Futuro === "undefined") return;
    const hasta = Jornadas.sumarDias(hoy(), venc.DIAS_ADELANTE), nuevas = [];
    this.lista().filter(a => this.sirve(a)).forEach(a => {
      const t = this.toca(a), f = t || this.fechas(a).sigue; if (!f || f > hasta) return; const d = this.destino(a), n = dineroCorto(this.monto(a)), largo = n.length > 7;
      nuevas.push({ f: t ? "" : f, html: `<li class="pago-fila mt-fila ap-fila${t ? " amarillo" : ""} px-ok">${this.ico(d)}<div class="mov-info"><div class="mov-tipo">${t ? `¿Guardaste para ${escapar(d.nombre)}?` : `Guardar para ${escapar(d.nombre)}`}</div>${largo ? `<div class="ap-largo">${n}</div>` : ""}<div class="mov-detalle">${t ? this.cuando(a) : `${venc.cuandoCorto(f, venc.diasHasta(f)).replace("Vence", "Toca")}${a.cada === "cobro" ? " · cuando cobres" : ""}${this.noCabe(a, f) ? " · no te cabe" : ""}`}</div></div>
        <div class="pago-lado"><span class="mov-monto">${largo ? "" : n}</span><svg class="pago-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg><button class="boton-chico lleno" data-ap-si="${escapar(a.id)}">${t ? "Responder" : "Guardar ahora"}</button></div></li>` });
    });
    if (!nuevas.length) return;
    if (ul.querySelector(".vacio")) ul.innerHTML = "";
    const filas = venc._filas || [];
    nuevas.sort((a, b) => a.f.localeCompare(b.f)).forEach(x => {
      const lis = [...ul.children].filter(y => !y.classList.contains("mt-fila")), antes = x.f ? lis.find((y, i) => filas[i] && filas[i].item.fecha > x.f) : [...ul.children].find(y => !y.classList.contains("ap-fila"));
      const t = document.createElement("template"); t.innerHTML = x.html.trim(); antes ? ul.insertBefore(t.content.firstChild, antes) : ul.append(t.content.firstChild);
    });
  },

  // ---------- Lo que dice la ventana mientras escribes ----------
  dice() {
    const v = (Cuentas.pila[Cuentas.pila.length - 1] || [])[0], p = $("cu-dice"), m = Cuentas.num("cu-monto");
    if (v === "aporte") {
      const f = this._f; $("ap-desde").hidden = !["semana", "dos", "mes"].includes(f.cada);
      const x = $("ap-fecha").value; const t = f.cada === "libre" ? "No te pregunta. Lo guardas desde aquí cuando quieras." : f.cada === "cobro" ? "Te pregunta en Hoy cada vez que anotas un cobro." : x ? `Te pregunta en Hoy desde ${x === hoy() ? "hoy" : `el ${Cuentas.dia(x)}`}.` : "Elige qué día empieza."; p.textContent = [t, this.antesDe(f, m, x)].filter(Boolean).join(" ");
    }
    if (v === "guardado") { const [t, ojo] = this.efecto(this.destino(this.leer(this._g.id)), m, this._g.de, this._g.id); p.innerHTML = t; p.classList.toggle("cu-ojo", !!ojo); }
  },

  // Antes de programarlo: cómo queda lo que puedes gastar y si cabe
  antesDe(f, m, x) {
    const d = f.ds[f.d], fija = f.cada !== "cobro", a = f.id && this.leer(f.id); if (f.cada === "libre" || !(m > 0) || !d || (fija && !x) || (a && (a.fuera || a.pausa))) return "";
    if (!this.resta(d, Proyeccion.protegerColchon())) return "No cambia Futuro: ese dinero sigue en lo que tienes.";
    const n = { hechos: [], momento: Almacen.ahora(), ...(a || {}), id: f.id || "prueba", monto: m, destino: { tipo: d.tipo, id: d.id }, cada: f.cada, desde: fija ? x : a && a.cada === "cobro" ? a.desde : hoy() };
    const antes = Plan.semanaReal().libre, [y, no] = this.conLista([...this.lista().filter(z => z.id !== n.id), n], () => { const s = Plan.semanaReal(); return [s.libre, s.pr.noCaben.find(z => z.id === n.id)]; });
    return `Se resta en Futuro. Puedes gastar ${Math.abs(antes - y) < 0.005 ? `sigue en ${dinero(y)}` : `pasa de ${dinero(antes)} a ${dinero(y)}`}.${no ? ` ${Cuentas.fecha(no.fecha).replace(/^./, c => c.toUpperCase())} no te cabe: ese no se resta.` : ""}`;
  },

  VISTAS: {
    aporte(id) { // crear o cambiar
      const A = Aportes, a = id && A.leer(id), ds = A.destinos(), pre = A._pre && ds.find(d => d.tipo === A._pre.tipo && d.id === A._pre.id), d = a ? A.destino(a) : pre || ds[0]; A._pre = null;
      A._f = { id: a ? id : null, d: d ? ds.findIndex(x => x.tipo === d.tipo && x.id === d.id) : -1, cada: a ? a.cada : "cobro", ds };
      const chips = (l, sel, at, id) => `<div class="cu-chips" role="group" aria-labelledby="${id}">${l.map(([k, n]) => `<button type="button" class="chip" ${at}="${k}" aria-pressed="${String(k) === String(sel)}">${escapar(n)}</button>`).join("")}</div>`;
      return [a ? "Cambiar aporte" : "Programar un aporte", `${this.campo("cu-monto", "¿Cuánto cada vez?", a ? a.monto.toFixed(2) : "", { plata: 1 })}
        <h3 class="cu-h" id="ap-h1">¿Para qué?</h3>${chips(ds.map((x, i) => [i, x.nombre]), A._f.d, "data-ap-d", "ap-h1")}${ds.some(x => x.tipo === "cuenta") ? "" : '<p class="cu-nota">Si agregas una cuenta de ahorros, también sale aquí.</p>'}
        <h3 class="cu-h" id="ap-h2">¿Cada cuándo?</h3>${chips(Object.entries(A.CADA), A._f.cada, "data-ap-c", "ap-h2")}
        <label class="en-ca cu-dia" id="ap-desde" for="ap-fecha"><span>¿Desde qué día?</span><span class="en-fecha"><input id="ap-fecha" type="date" required min="${a && a.desde < hoy() ? a.desde : hoy()}" value="${a && a.cada !== "cobro" && a.cada !== "libre" ? a.desde : hoy()}"><i aria-hidden="true">Elige el día</i></span></label>
        <p class="cu-nota" id="cu-dice"></p><p class="error" id="cu-error" role="alert"></p>${this.boton("ap-guardar", a ? "Guardar cambios" : "Programar aporte")}`];
    },
    apver(id) {
      const A = Aportes, a = A.leer(id), d = A.destino(a), l = (a.hechos || []).filter(x => !x.salto).slice(-6).reverse();
      return [d ? d.nombre : a.nombre || "Aporte", `<p class="dx-k">Cada vez</p><p class="dx-cifra">${dinero(a.monto)}</p><p class="cu-motivo">${A.cuando(a)}</p>
        ${d ? this.boton("guardado", A.toca(a) ? "¿Ya lo guardaste?" : "Guardar ahora", "", `data-id="${id}"`) : ""}<div class="cu-dos">${this.boton("aporte", "Cambiar", "cu-sec", `data-id="${id}"`)}${d ? this.boton("ap-pausa", a.pausa ? "Seguir" : "Pausar", "cu-sec", `data-id="${id}"`) : ""}</div>
        ${!d || a.cada === "libre" || a.pausa ? "" : A.resta(d, Proyeccion.protegerColchon()) ? `<button type="button" class="cu-inter" role="switch" aria-checked="${!a.fuera}" data-ap-fuera="${escapar(id)}"><span><b>Contarlo en Futuro</b><small>${a.fuera ? "Solo te lo recuerda" : "Se resta en Futuro y en Puedes gastar"}</small></span><i></i></button>` : '<p class="cu-nota">No cambia Futuro: ese dinero sigue en lo que tienes.</p>'}
        <h3 class="cu-h">Lo que has guardado</h3>${l.length ? `<ul class="resumen ex-lista">${l.map(x => `<li><span>${this.dia(x.fecha)}</span><span>${dinero(x.monto)}</span></li>`).join("")}</ul>` : '<p class="vacio">Cuando guardes algo, sale aquí.</p>'}
        ${this.boton("ap-quitar", "Quitar aporte", "enlace cu-link cu-mal", `data-id="${id}"`)}`];
    },
    guardado(id) { // "¿Ya lo guardaste?"
      const A = Aportes, a = A.leer(id), d = A.destino(a), l = this.dinero().filter(c => c.id !== d.id), t = A.toca(a);
      A._g = { id, de: d.tipo === "cuenta" ? (l.find(c => c.principal) || l[0] || {}).id : null };
      return [t ? "¿Ya lo guardaste?" : "Guardar ahora", `<p class="cu-motivo">Para ${escapar(d.nombre)}. ${d.tipo === "cuenta" ? "Hazlo primero en tu banco y anótalo aquí." : "No mueve dinero de tu banco: solo lo anota."}</p>${this.campo("cu-monto", "¿Cuánto guardaste?", A.monto(a).toFixed(2), { plata: 1 })}
        ${d.tipo === "cuenta" && l.length > 1 ? `<h3 class="cu-h" id="ap-h3">¿De dónde salió?</h3><div class="cu-chips" role="group" aria-labelledby="ap-h3">${this.chips(l, A._g.de, "data-ap-de")}</div>` : ""}
        <p class="cu-nota" id="cu-dice"></p><p class="error" id="cu-error" role="alert"></p>${this.boton("ap-si", "Sí, lo guardé", "", `data-id="${id}"`)}${t ? this.boton("ap-no", "Esta vez no", "cu-sec cu-ancho", `data-id="${id}"`) : ""}`];
    }
  },
  HACER: {
    "ap-guardar"() {
      const A = Aportes, f = A._f, m = this.num("cu-monto"), fija = ["semana", "dos", "mes"].includes(f.cada), x = $("ap-fecha").value, d = f.ds[f.d], a = f.id && A.leer(f.id);
      if (!(m > 0)) return this.error("Escribe cuánto quieres guardar.", "cu-monto"); if (!d) return this.error("Elige para qué es."); if (fija && !x) return this.error("Elige qué día empieza.", "ap-fecha");
      if (fija && x < hoy() && !(a && x === a.desde)) return this.error("Elige hoy o un día que viene.", "ap-fecha");
      const n = { id: f.id || Almacen.nuevoId(), monto: m, destino: { tipo: d.tipo, id: d.id }, nombre: d.nombre, cada: f.cada, desde: fija ? x : hoy() };
      if (a && a.cada === n.cada && !fija) n.desde = a.desde; // el mismo ritmo: sigue contando desde donde iba
      if (!a || a.cada !== n.cada) n.momento = Almacen.ahora(); if (!a) n.hechos = [];
      if (!A.poner(n)) return this.error("No se pudo guardar en este aparato.");
      A.cierra(a ? "Aporte cambiado" : `Listo: ${dinero(m)} para ${d.nombre}, ${A.DICE[f.cada]}`);
    },
    "ap-pausa"(id) { const A = Aportes, a = A.leer(id); A.poner({ id, pausa: !a.pausa }); A.cierra(a.pausa ? "El aporte sigue" : "Aporte en pausa: no te va a preguntar"); },
    "ap-quitar"(id) { const A = Aportes, l = A.lista(); A.quitar(id); A.cierra("Aporte quitado. Lo que ya guardaste sigue ahí", () => { const p = Almacen.leerPlan(); p.aportes = l; Almacen.guardarPlan(p); }); },
    "ap-si"(id) { const m = this.num("cu-monto"); if (!(m > 0)) return this.error("Escribe cuánto guardaste.", "cu-monto"); return Aportes.guardarlo(id, m, Aportes._g.de); },
    "ap-no"(id) { const A = Aportes, a = A.leer(id), antes = a.hechos || []; A.poner({ id, hechos: [...antes, { toca: A.toca(a), salto: true }] }); A.cierra("Está bien. Te pregunto la próxima vez", () => A.poner({ id, hechos: antes })); }
  },

  iniciar() {
    Object.assign(Cuentas.VISTAS, this.VISTAS); Object.assign(Cuentas.HACER, this.HACER);
    this.armar();
    const tras = Cuentas.tras; tras(Cuentas, "alEscribir", () => this.dice()); tras(Plan, "mostrar", () => this.pinta());
    const hoyViene = Metas.enLoQueViene; Metas.enLoQueViene = v => { hoyViene.call(Metas, v); this.enHoy(v); };
    // En una meta y en una cuenta de ahorros: programar el aporte desde ahí
    tras(Metas, "mostrar", () => { const g = !$("pantalla-meta").hidden && Metas.leer(Metas.actual); if (!g || Metas.falta(g) < 0.005) return; const a = this.lista().find(x => x.destino.tipo === "meta" && x.destino.id === g.id), z = $("pantalla-meta").querySelector(".mt-progreso"); if (z) z.insertAdjacentHTML("beforeend", `<button type="button" class="enlace" ${a ? `data-ap="${escapar(a.id)}"` : `data-ap-nuevo="meta" data-id="${escapar(g.id)}"`}>${a ? `Tu aporte: ${dinero(a.monto)}, ${this.DICE[a.cada]}` : "Programar un aporte"}</button>`); });
    const cu = Cuentas.VISTAS.cuenta; Cuentas.VISTAS.cuenta = function (id) { const r = cu.call(this, id); if (this.de(id).tipo === "ahorro") r[1] += `<button type="button" class="cu-sec cu-ancho" data-ap-nuevo="cuenta" data-id="${escapar(id)}">Programar un aporte</button>`; return r; };
    // "Para después": debajo de la cuenta, lo que llevas marcado para la renta y los servicios
    const des = Explica.despues; Explica.despues = function () {
      const r = des.apply(this, arguments), so = Plan.sobresMetas(), l = [["Renta", so.renta], ["Servicios", so.servicios]].filter(x => x[1].meta > 0.005 || x[1].guardado > 0.005);
      if (l.length) r.html += `<h3 class="ex-sub">Lo que llevas marcado</h3><ul class="resumen ex-lista">${l.map(([n, s]) => `<li><span>${n}</span><span>${dinero(s.guardado)} de ${dinero(s.meta)}</span></li>`).join("")}</ul>`;
      if ($("pantalla-plan").hidden) r.html += '<button type="button" class="cu-sec cu-ancho" data-em-ir>Ver Pagos y emergencias</button>';
      return r;
    };
    document.addEventListener("click", e => {
      const b = e.target.closest("button"), d = b && b.dataset; if (!d) return; const marca = (q, v) => document.querySelectorAll(`[${q}]`).forEach(x => x.setAttribute("aria-pressed", x.getAttribute(q) === v));
      if ("emDespues" in d) Explica.abrir("despues");
      else if ("emIr" in d) { Nav.cerrarHoja(); Nav.ir("plan"); }
      else if ("emProteger" in d) { ColchonUI.cambiar(!Proyeccion.protegerColchon()); this.pinta(); }
      else if ("emPoner" in d) Nav.abrirHoja("registrar", "colchon");
      else if ("apNuevo" in d) { this._pre = d.apNuevo ? { tipo: d.apNuevo, id: d.id } : null; $("hoja").hidden || !$("hoja-explica").dataset.cu ? Cuentas.abrir("aporte") : Cuentas.ver("aporte"); }
      else if (d.ap) Cuentas.abrir("apver", d.ap);
      else if (d.apFuera) { const a = this.leer(d.apFuera); this.poner({ id: a.id, fuera: !a.fuera }); Cuentas.cambio(); this.pinta(); b.setAttribute("aria-checked", !!a.fuera); b.querySelector("small").textContent = a.fuera ? "Se resta en Futuro y en Puedes gastar" : "Solo te lo recuerda"; Pantalla.aviso(`Puedes gastar ${dinero(Plan.semanaReal().libre)}`, 3000); }
      else if (d.apSi) Cuentas.abrir("guardado", d.apSi);
      else if (d.apD != null) { this._f.d = Number(d.apD); marca("data-ap-d", d.apD); Cuentas.alEscribir(); }
      else if (d.apC != null) { this._f.cada = d.apC; marca("data-ap-c", d.apC); Cuentas.alEscribir(); }
      else if (d.apDe != null) { this._g.de = d.apDe; marca("data-ap-de", d.apDe); Cuentas.alEscribir(); }
    });
    $("hoja-explica").addEventListener("change", e => { if (e.target.id === "ap-fecha") this.dice(); });
  }
};
if (Datos.actual && !Sync.soloVer()) { try { Aportes.iniciar(); Pantalla.actualizar(); avisarCambioMovimientos(); } catch (e) { console.error(e); } }
