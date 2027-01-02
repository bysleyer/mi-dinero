/*
 * ¿Y SI GASTO…? (v127)
 * Un gasto de prueba: no se guarda nada. Arriba, la respuesta en una frase con una barra (lo que cabe ese día contra lo que
 * quieres gastar); abajo, los días que importan (hoy, los cobros y el primero en que no afecta) en rojo o verde. Tocar un día lo elige.
 * No tiene cuentas propias: usa las de planeados.js (motor, evaluar, caben, sugerencias, prCon), así los números son los de siempre.
 * "Más opciones" abre la pantalla completa de antes (¿Cuándo lo compro? en modo prueba: en partes, mover un pago, comida extrema…).
 * Salió de la maqueta propuestas/ysigasto (opción D: B y C juntas) del repositorio privado; el HTML y los estilos son los mismos.
 * v128 (maquetas 2 y 3): "Después del …" (las 4 semanas siguientes, con y sin el gasto), "Si lo planeas como meta" (metas.js),
 * el día elegido también en la lista, y "Planearlo para el …" crea una meta con aportes en cada cobro.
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
    // v130: la cuenta guardada también cambia con los gastos planeados y con el día
    const clave = `${this.monto}|${this.dia}|${hoy()}|${localStorage.getItem(Almacen.prefijo + "movimientos")}|${localStorage.getItem(Almacen.prefijo + "planeados")}`;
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
    if (c.m.pr.porDia[this.dia]) set.add(this.dia); // el día elegido también sale en la lista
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
  // Centavos: si el gasto deja corto un pago aunque sea por $0.01 (o agranda lo que ya faltaba), sale en rojo con la cifra exacta
  veredicto(c, f = this.dia) {
    const v = this.veredictoBase(c, f);
    if (v.color === "rojo" || !v.e) return v;
    const pc = f === this.dia ? c.prCon : Planeados.prCon(c.m, [{ fecha: f, monto: this.monto }]);
    let mas = 0, dia = null;
    c.m.fechas.filter(x => x >= f).forEach(x => {
      const d = redondear(Math.max(0, -pc.porDia[x].saldoFin) - Math.max(0, -c.m.pr.porDia[x].saldoFin));
      if (d > mas + 0.0001) { mas = d; dia = x; }
    });
    if (mas < 0.005) return v;
    const yaFaltaba = c.m.pr.porDia[dia].saldoFin < -0.005;
    return { color: "rojo", e: { ...v.e, agrega: mas, diaAgrega: dia },
             titulo: `Te quedarías corto ${dinero(mas)}${yaFaltaba ? " más" : ""}`,
             sub: `El ${Jornadas.textoDia(dia).toLowerCase()} quedarías en ${Futuro.plata(pc.porDia[dia].saldoFin).replace("−$", "−\u2060$")}.` };
  },

  // El veredicto de siempre (planeados.js), antes de mirar los centavos
  veredictoBase(c, f = this.dia) {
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
          // (\u2060: que "−$72.45" no se parta en dos renglones)
          return para ? `${cuando}${para}.` : e.diaAgrega && pc.porDia[e.diaAgrega] ? `${cuando} quedarías en ${Futuro.plata(pc.porDia[e.diaAgrega].saldoFin).replace("−$", "−\u2060$")}.` : `${cuando}.`;
        })() };
    }
    if (e.color === "amarillo") {
      const que = e.corre.renta > 0 ? ["la renta atrasada", e.corre.renta] : e.corre.colchon > 0 ? ["tu meta de emergencias", e.corre.colchon] : ["el préstamo del amigo", e.corre.amigo];
      const dias = que[1] === Infinity ? "mucho" : `${que[1]} ${que[1] === 1 ? "día" : "días"}`;
      return { color: "amarillo", e, titulo: "Te alcanza", sub: `Pero ${que[0]} se termina de pagar ${dias} después.` };
    }
    const b0 = f === this.dia && c.bajo ? c.bajo : e.minCon;
    const b = { ...b0, saldo: b0.saldo < 0 && b0.saldo > -Planeados.TOLERANCIA ? 0 : b0.saldo }; // menos de $1 la app lo cuenta como redondeo
    return { color: "verde", e, titulo: "Te alcanza", sub: `Después de gastarlo, lo más bajo que quedarías es ${Futuro.plata(b.saldo).replace("−$", "−\u2060$")}, el ${this.dc(b.fecha)}.` };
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
        <input id="ysg-monto" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="0" value="${this.monto > 0 ? this.monto.toFixed(2) : ""}" aria-label="¿Cuánto quieres gastar?">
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
    const caja = $("pantalla-ysg"), campo = $("ysg-monto");
    const cuerpo = this.monto > 0 ? this.cuerpo(this.calcular()) : `<p class="ysg-vacio">Escribe cuánto quieres gastar y te digo cómo te afecta.</p>`;
    // Mientras escribes solo cambia la respuesta: si se volviera a dibujar el campo, el teclado se cerraría
    if (campo && campo === document.activeElement) $("ysg-respuesta").innerHTML = cuerpo;
    else caja.innerHTML = this.cabeza() + `<div id="ysg-respuesta">${cuerpo}</div>`;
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
      </section>` + this.tarjetaDespues(c) + this.tarjetaMeta(c) + this.listaFechas(c) + this.acciones(this.dia);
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

  // ---------- Cuánto se junta para un gasto en cada cobro (lo más que se puede: todo lo libre) ----------
  // pr: la cuenta SIN el gasto. Hoy cuenta lo libre de hoy; cada cobro antes del día suma lo libre que trae.
  // Libre en una fecha = lo más bajo de ahí en adelante, menos lo que ya se juntó (igual que el reparto de deudas de proyeccion.js).
  juntar(pr, fecha, monto) {
    const fechas = Object.keys(pr.porDia).sort();
    const min = {};
    let m = Infinity;
    for (let i = fechas.length - 1; i >= 0; i--) { m = Math.min(m, pr.porDia[fechas[i]].saldoFin); min[fechas[i]] = m; }
    const hoyC = hoy();
    const puntos = [hoyC, ...pr.cheques.filter(c => c > hoyC && c <= fecha)].filter(f => min[f] !== undefined);
    let llevas = 0;
    const pasos = puntos.map(f => {
      const libre = Math.max(0, redondear(min[f] - llevas));
      const suma = redondear(Math.min(monto - llevas, libre));
      llevas = redondear(llevas + suma);
      return { fecha: f, suma, llevas, cobro: f !== hoyC };
    });
    return { pasos, hoy: pasos.length ? pasos[0].llevas : 0, total: llevas, falta: redondear(Math.max(0, monto - llevas)), monto, fecha };
  },

  // Semanas después del día del gasto: lo más bajo de cada semana, con y sin el gasto
  semanasDespues(c, dia) {
    const { m, prCon } = c;
    const fechas = m.fechas.filter(f => f >= dia && prCon.porDia[f]);
    const sem = [];
    for (let i = 0; i < 4; i++) {
      const ini = Jornadas.sumarDias(dia, i * 7), fin = Jornadas.sumarDias(ini, 6);
      const del = fechas.filter(f => f >= ini && f <= fin);
      if (!del.length) break;
      let con = null, sin = null;
      del.forEach(f => {
        const vc = prCon.porDia[f].saldoFin, vs = m.pr.porDia[f].saldoFin;
        if (!con || vc < con.saldo) con = { fecha: f, saldo: redondear(vc) };
        if (!sin || vs < sin.saldo) sin = { fecha: f, saldo: redondear(vs) };
      });
      sem.push({ ini, fin: del[del.length - 1], con, sin });
    }
    return sem;
  },

  tarjetaDespues(c) {
    const sem = this.semanasDespues(c, this.dia);
    if (!sem.length) return "";
    const filas = sem.map((s, i) => {
      const rojo = s.con.saldo < -0.005;
      const titulo = i === 0 ? (this.dia === hoy() ? "Esta semana" : `Semana del ${this.dc(s.ini)}`) : `Semana del ${this.dc(s.ini)}`;
      return `<li class="ysg-sem ${rojo ? "rojo" : "verde"}">
          <span class="ysg-sem-nombre">${titulo}</span>
          <span class="ysg-sem-num ${rojo ? "rojo" : ""}">${Futuro.plata(s.con.saldo)}</span>
          <span class="ysg-sem-sin">sin el gasto: ${Futuro.plata(s.sin.saldo)}</span>
        </li>`;
    }).join("");
    // Qué semanas quedan cortas (puede ser la del gasto o una que viene, como la de la renta)
    const rojas = sem.filter(s => s.con.saldo < -0.005);
    const nombres = rojas.map(s => `la del ${this.dc(s.ini)}`);
    const nota = !rojas.length ? "" : rojas.length === sem.length ? "En estas 4 semanas te faltaría dinero."
      : rojas.length === 1 ? `Solo te faltaría dinero la semana del ${this.dc(rojas[0].ini)}.`
      : `Te faltaría dinero en ${rojas.length} semanas: ${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}.`;
    return `<section class="tarjeta ysg-despues">
        <h2>Después del ${this.dc(this.dia)}</h2>
        <p class="ysg-sub">Lo más bajo que te quedaría cada semana</p>
        <ul class="ysg-sems">${filas}</ul>
        ${nota ? `<p class="ysg-nota">${nota}</p>` : ""}
      </section>`;
  },

  // Si lo planeas como meta: lo que te tocaría por cobro, junto con tus otras metas (no cuenta el mismo dinero dos veces)
  tarjetaMeta(c) {
    const hoyC = hoy();
    if (!c.m.pr.cheques.some(x => x > hoyC && x <= this.dia)) return "";
    const r = Metas.sugeridos({ id: "ysg", monto: this.monto, fecha: this.dia }).res.ysg;
    const con = r.pasos.filter(x => x.aporte > 0.005);
    const tipico = con.length ? Math.max(...con.map(x => x.aporte)) : 0;
    const otras = Metas.vivas().filter(g => g.fechaLimite && g.fechaLimite >= hoyC).length;
    return `<section class="tarjeta ysg-juntar">
        <h2>Si lo planeas como meta</h2>
        <p class="ysg-j-hoy">Te tocarían hasta <b>${dineroCorto(tipico)}</b> por cobro, en ${con.length} ${con.length === 1 ? "aporte" : "aportes"}.</p>
        <p class="ysg-nota">Lo que puedes gastar solo baja con lo que tú aportes.${otras ? ` Ya cuenta lo que te toca para tus otras metas.` : ""}</p>
        <p class="ysg-j-pie">${r.falta > 0.005 ? `<span class="rojo">Para el ${this.dc(this.dia)} te faltarían ${dinero(r.falta)}.</span>${r.logra ? ` Lo completarías el ${this.dc(r.logra)}.` : ""}` : `Lo juntas completo el ${this.dc(r.logra)}.`}</p>
      </section>`;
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
        if (typeof Metas !== "undefined") Metas.pendiente = { fecha: f, monto: m }; // al guardar, se crea una meta con aportes
        Planeados.abrirFormulario(); $("f-monto").value = m.toFixed(2); $("f-fecha").value = f === hoy() ? "" : f; return; // desde hoy: sin fecha (la elige si quiere)
      }
      if (e.target.closest("[data-ysg-mas]")) { $("pantalla-ysg").hidden = true; Planeados.abrirCompleto(this.monto, this.dia, this.origen); }
    });
    // La respuesta sale sola al dejar de escribir, sin cerrar el teclado
    main.addEventListener("input", e => {
      if (e.target.id !== "ysg-monto") return;
      clearTimeout(this._espera); const campo = e.target;
      this._espera = setTimeout(() => { if (campo !== $("ysg-monto")) return; this.monto = Math.max(0, redondear(Number(campo.value) || 0)); this.mostrar(); }, 400);
    });
    main.addEventListener("change", e => {
      if (e.target.id === "ysg-monto") { clearTimeout(this._espera); this.monto = Math.max(0, redondear(Number(e.target.value) || 0)); this.mostrar(); }
      if (e.target.id === "ysg-fecha" && e.target.value) { this.dia = e.target.value < hoy() ? hoy() : e.target.value; this.mostrar(); }
    });
    main.addEventListener("keydown", e => { if (e.target.id === "ysg-monto" && e.key === "Enter") e.target.blur(); });
    window.addEventListener("movimientos-cambiaron", () => { this._cache = null; this.mostrar(); });
  }
};
if (Datos.actual) YSG.iniciar();
