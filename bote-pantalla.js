/*
 * EL BOTE, lo que se ve: la tarjeta de Hoy y sus ventanas (usa las ventanas de cuentas-pantalla.js). La cuenta está en bote.js.
 * Sale de dos formas: gastarlo cuando se abre, o romperlo por una emergencia (la meta sube cada vez, hasta que lo logres).
 * La app no mueve dinero: "Pasar a mi ahorro" se anota después de hacerlo en el banco.
 */
Object.assign(Bote, {
  MOTIVOS: ["Me falta para un pago", "Salud", "Transporte", "Otra"],
  signo(v) { return `<b class="${v > 0.005 ? "mas" : v < -0.005 ? "men" : ""}">${v > 0.005 ? "+" : v < -0.005 ? "−" : ""}${dinero(Math.abs(v))}</b>`; },
  dia(f) { return Futuro.diaCorto(f); },
  corto(f) { return this.dia(f).split(" ").slice(1).join(" "); },
  semanaDe(f) { return Plan.claveSemana(Jornadas.aFecha(f)); },

  // El bote en 3D. Se crea la primera vez que hace falta; null si el aparato no puede: ahí se ve el dibujo de "jarra"
  motor() { if (this._t === undefined) this._t = Bote3D.crear(); return this._t; },
  // Cuánto es cada moneda: la meta son 50. Si la meta subió tanto que no cabrían, valen más
  vale(s) { const v = s.b.meta / 50; return s.meta / v > Bote3D.TOPE ? s.meta / 50 : v; },
  como(s) { return { n: s.n > 0.004 ? Math.max(1, Math.round(s.n / this.vale(s))) : 0, abierto: s.abierto, costura: s.rotos > 0 }; },
  frasco(s) {
    if (!this.motor()) return this.jarra(s); const n = this.como(s).n, v = redondear(this.vale(s)), t = n > 0 && n <= Bote3D.TOPE;
    return `<div class="bo-esc" role="img" aria-label="Bote de vidrio con ${n === 1 ? "una moneda" : `${Math.min(n, Bote3D.TOPE)} monedas`}"></div><p class="bo-pista">Gíralo y agítalo.${t ? ` Cada moneda son ${Number.isInteger(v) ? dineroCorto(v) : dinero(v)}` : ""}</p>`;
  },
  // Pone el bote en la ventana abierta. Si se cerró a media rotura, vuelve entero
  monta() {
    const e = document.querySelector("#hoja-explica .bo-esc"), T = e && this.motor(); if (!T) return; let anima = this._visto;
    if (T.ocupado() && !T.c.isConnected) { T.reinicia(); anima = false; } T.monta(e); T.pon(this.como(this.estado()), anima); this._visto = true;
  },
  // La foto de Hoy. Se guarda en este aparato, fuera de tus datos (no va en copias ni se sincroniza), para no encender el 3D cada vez que se abre la app
  foto(s) {
    const k = JSON.stringify([VERSION_APP, this.como(s), document.documentElement.classList.contains("claro")]); if (this._f && this._f.k === k) return this._f.src;
    try { const g = JSON.parse(localStorage.getItem("midinero-foto-bote")); if (g && g.k === k && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(g.src)) return (this._f = g).src; } catch (e) { /* se hace otra */ }
    if (!this._listo) { setTimeout(() => { this._listo = true; this.pinta(); }, 350); return ""; } // primero que abra la app
    const T = this.motor(); if (!T || T.perdido) return null; this._f = { k, src: T.fotoDe(this.como(s), 252, 288) };
    try { localStorage.setItem("midinero-foto-bote", JSON.stringify(this._f)); } catch (e) { /* sin espacio: se hace al abrir */ } return this._f.src;
  },
  // El dibujo plano. Las líneas de una rotura se quedan hasta que logras la meta
  jarra(s) {
    const p = Math.max(0, Math.min(1, s.n / s.meta)), y = p ? (63 * (1 - p)).toFixed(1) : 72, id = "bo" + Math.random().toString(36).slice(2, 8), F = "M14 12h36v5c6 2 10 6 10 13v36c0 6-4 10-10 10H14C8 76 4 72 4 66V30c0-7 4-11 10-13z";
    return `<svg class="bo-jar" viewBox="0 0 64 80" aria-hidden="true"><defs><clipPath id="${id}"><path d="${F}"/></clipPath></defs><g clip-path="url(#${id})"><rect class="l" x="0" y="15" width="64" height="72" style="transform:translateY(${y}px)"/><ellipse class="o" cx="32" cy="15" rx="32" ry="3.5" style="transform:translateY(${y}px)"/></g><path class="v" d="${F}"/>${s.rotos ? `<path class="c" d="M44 26l-7 9 6 6-8 10M37 35l-6 1"/><g transform="rotate(-24 40 40)"><rect class="p" x="29" y="36" width="22" height="9" rx="4.5"/><path class="pp" d="M38 39v.1M42 39v.1M38 42v.1M42 42v.1"/></g>` : ""}<rect class="t" x="11" y="4" width="42" height="8" rx="3"/></svg>`;
  },
  dice(s) {
    if (!s.empezo) return `Empieza el ${this.dia(s.b.desde).toLowerCase()}`;
    if (s.abierto) return s.espera > 0.005 ? `Abierto. Puedes gastar ${dinero(s.sacable)}; los otros ${dinero(s.espera)} son del súper que no has comprado` : "Se abrió. Ya lo puedes gastar";
    return s.espera > 0.005 && s.n >= s.meta ? `${dinero(s.espera)} son del súper que no has comprado. No lo abren hasta el próximo cobro` : `Cerrado. Le faltan ${dinero(redondear(s.meta - s.sacable))} para abrirse`;
  },
  ayer(s) {
    const a = s.L.filter(x => x.f === Jornadas.sumarDias(hoy(), -1) && Math.abs(x.v) > 0.005);
    return a.length ? `${a.map(x => `${x.v > 0 ? "+" : "−"}${dinero(Math.abs(x.v))} de ${x.n.toLowerCase()}`).join(" y ")} ayer` : "";
  },
  pinta() {
    const b = $("bote"), s = this.estado(), y = this.ayer(s); b.hidden = false; b.classList.toggle("bo-si", s.abierto);
    const f = this.foto(s); b.innerHTML = `${f === null ? this.jarra(s) : f ? `<img class="bo-foto" alt="" src="${f}">` : '<i class="bo-foto"></i>'}<span><em>Tu bote</em><b>${dinero(s.n)}</b><small>${this.dice(s)}${y ? `<i>${y}</i>` : ""}</small></span>`;
  },
  // Vuelve a dibujar la misma vista sin moverla (al tocar un interruptor)
  repite() { const C = Cuentas, p = C.pila[C.pila.length - 1], c = document.querySelector("#hoja .hoja-caja"), y = c.scrollTop; C.ver(p[0], p[1], -1); c.scrollTop = y; },
  interruptor(que, on, t, d) { return `<button type="button" class="cu-inter" role="switch" aria-checked="${on}" data-cu="bo-usa" data-id="${que}"><span><b>${t}</b><small>${d}</small></span><i></i></button>`; },
  enlace(que, t, d, v = "", id = "") { return `<li><button type="button" class="bo-fila" data-cu="${que}" data-id="${escapar(id)}"><span>${t}<small>${d}</small></span>${v}</button></li>`; },
  // Ahorros a donde puede ir: las cuentas que no suman en Tengo
  ahorros() { return Cuentas.dinero().filter(c => !c.enTengo); },

  // La cuenta principal; si no alcanza, la que más tiene
  conSaldo(l, m) { const p = l.find(c => c.principal) || l[0]; return p && (Cuentas.saldo(p) >= m ? p : [...l].sort((a, b) => Cuentas.saldo(b) - Cuentas.saldo(a))[0]).id; },

  VISTAS: {
    bote() {
      const B = Bote, s = B.estado(), b = s.b, r = B.regla(), sem = {}, pasar = B.porPasar(s), lim = Jornadas.sumarDias(Plan.claveSemana(), -7 * 7); s.L.forEach(x => { const l = B.semanaDe(x.f); if (l >= lim) (sem[l] = sem[l] || []).push(x); });
      return ["Tu bote", `<div class="bo"><div class="bo-top ${s.abierto ? "bo-si" : ""}">${B.frasco(s)}<p class="bo-g">${dinero(s.n)}</p><p class="bo-k">${B.dice(s)}</p></div>
        ${s.sacable > 0.005 ? `<div>${s.abierto ? this.boton("bo-gasta", "Gastar del bote") : this.boton("bo-rompe", "Romper por una emergencia", "cu-sec cu-ancho")}</div>` : ""}
        ${s.rotos ? `<p class="bo-ojo">Lo rompiste ${s.rotos === 1 ? "una vez" : `${s.rotos} veces`}. Ahora se abre al llegar a ${dineroCorto(s.meta)}, y vuelve a ${dineroCorto(b.meta)} cuando lo gastes abierto.</p>` : ""}
        ${s.n > 0.005 || s.ahorro > 0.005 ? `<div><h3>Dónde está ese dinero</h3><ul class="resumen ex-lista"><li><span>En tu ahorro</span><span>${dinero(s.ahorro)}</span></li><li><span>En tus cuentas, sin contar para gastar</span><span>${dinero(s.aparte)}</span></li></ul>
          ${s.sobra > 0.005 ? `<p class="bo-ojo">En tu ahorro hay ${dinero(s.sobra)} de más, porque después salió dinero del bote.</p>${this.boton("bo-vuelve", `Ya los regresé`, "cu-sec cu-ancho")}` : pasar > 0.005 ? this.boton("bo-pasa", "Ya lo pasé a mi ahorro", "cu-sec cu-ancho") : ""}</div>` : ""}
        ${Object.keys(sem).length ? `<div><h3>Semana por semana</h3><ul class="bo-l">${Object.keys(sem).sort().reverse().map(l => B.enlace("bo-sem", `${B.corto(l)} al ${B.corto(Jornadas.sumarDias(l, 6))}`, "Toca para verlo día por día", B.signo(redondear(sem[l].reduce((a, x) => a + x.v, 0))), l)).join("")}</ul></div>` : ""}
        <div><h3>Cómo se llena</h3>${B.interruptor("tr", r.tr, "Transporte", "Lo que sobra cada día de trabajo")}${B.interruptor("su", r.su, "Súper", `Lo que sobra al terminar el ${Jornadas.DIAS[(B.cobro() + 1) % 7]}`)}
          <ul class="bo-l">${B.enlace("bo-beb", "Bebidas", r.bebida > 0 ? "Lo que sobra cada domingo" : "Ponle un presupuesto para que cuente", r.bebida > 0 ? `<b>${dineroCorto(r.bebida)} por semana</b>` : "<b>Poner</b>")}</ul>${B.interruptor("resta", r.resta, "Restar cuando me paso", r.resta ? "Sin penitencia. Nunca baja de $0" : "Lo de más sale de Puedes gastar")}</div>
        <div><h3>Reglas</h3><ul class="bo-l">${B.enlace("bo-reglas", `Se abre al llegar a ${dineroCorto(b.meta)}`, `Si lo rompes, la meta sube ${dineroCorto(b.sube)}`, "<b>Cambiar</b>")}</ul></div></div>`];
    },
    "bo-sem"(l) {
      const B = Bote, s = B.estado(), L = s.L.filter(x => B.semanaDe(x.f) === l).reverse(), fin = Jornadas.sumarDias(l, 6), v = redondear(L.reduce((a, x) => a + x.v, 0)), dias = new Set(L.filter(x => x.k === "tr").map(x => x.f));
      const tr = Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && m.categoria === "Transporte" && !m.bote && m.fecha >= l && m.fecha <= fin && (dias.has(m.fecha) || m.fecha === hoy())).sort((a, b) => b.fecha.localeCompare(a.fecha));
      return [`${B.corto(l)} al ${B.corto(fin)}`, `<div class="bo"><div><p class="bo-g ${v < -0.005 ? "mal" : "bien"}">${v < -0.005 ? `Salieron ${dinero(-v)}` : `Entraron ${dinero(v)}`}</p><ul class="bo-l">${L.map(x => `<li><span>${x.n}<small>${B.dia(x.f)}. ${x.d}${x.fuera || (x.corto > 0.005 && !x.luego) ? `. ${x.fuera ? "Lo de más salió" : `${dinero(x.corto)} salieron`} de Puedes gastar` : ""}</small>${x.poco ? '<small class="ojo">¿Falta anotar algo? Si lo anotas, se corrige solo</small>' : ""}</span>${B.signo(x.v)}</li>`).join("")}</ul></div>
        ${tr.length ? `<div><h3>¿Fue para el trabajo?</h3><p class="bo-k">Si un viaje fue un paseo, tócalo: no se resta del bote.</p><ul class="bo-l">${tr.map(m => `<li><span>${dinero(m.monto)}<small>${B.dia(m.fecha)}${m.nota ? ` · ${escapar(m.nota)}` : ""}</small></span><button type="button" class="chip" aria-pressed="${!!m.paseo}" data-cu="bo-paseo" data-id="${escapar(m.id)}">${m.paseo ? "Paseo" : "Trabajo"}</button></li>`).join("")}</ul></div>` : ""}</div>`];
    },
    "bo-beb"() {
      const B = Bote, r = B.regla(), su = r.bebida > 0 ? null : B.sugerida(), g = B.gastado(B.BEBIDAS, Plan.claveSemana(), hoy());
      return ["Presupuesto de bebidas", `${this.campo("cu-monto", "¿Cuánto por semana?", r.bebida > 0 ? r.bebida.toFixed(2) : "", { plata: 1 })}${su ? `<button type="button" class="cu-sec cu-ancho" data-cu-pon="${su}">Usar ${dinero(su)}, lo que gastas normalmente</button>` : ""}
        <p class="cu-nota">Se aparta cada semana, igual que el súper. Un paquete anótalo una sola vez, en Bebidas, el día que lo compras. Las semanas que no compras, todo entra al bote.${r.bebida > 0 ? ` Esta semana llevas ${dinero(g)}.` : ""}</p>
        <p class="error" id="cu-error" role="alert"></p>${this.boton("bo-beb-si", "Guardar")}${r.bebida > 0 ? this.boton("bo-beb-no", "Quitar presupuesto", "enlace cu-link cu-mal") : ""}`];
    },
    "bo-reglas"() {
      const b = Bote.datos();
      return ["Reglas del bote", `${this.campo("bo-meta", "Se abre al llegar a", b.meta.toFixed(2), { plata: 1 })}${this.campo("bo-sube", "Si lo rompes, la meta sube", b.sube.toFixed(2), { plata: 1 })}<p class="error" id="cu-error" role="alert"></p>${this.boton("bo-reglas-si", "Guardar")}`];
    },
    "bo-pasa"() {
      const B = Bote, a = B.ahorros(), l = this.enTengo(), m = B.porPasar(), b = B.datos();
      if (!a.length) return ["Tu cuenta de ahorro", `<p class="cu-motivo">Agrega primero tu cuenta de ahorro. Lo que esté ahí no suma en Tengo ni en lo que puedes gastar.</p>${this.boton("nueva", "Agregar cuenta de ahorro", "", 'data-id="ahorro"')}`];
      B._p = { de: B.conSaldo(l, m), a: (a.find(c => c.id === b.cuenta) || a[0]).id };
      return ["Pasar a mi ahorro", `<p class="cu-motivo">Hazlo primero en tu banco y anótalo aquí.</p>${this.campo("cu-monto", "¿Cuánto pasaste?", m.toFixed(2), { plata: 1 })}
        ${l.length > 1 ? `<h3 class="cu-h" id="bo-h1">Salió de</h3><div class="cu-chips" role="group" aria-labelledby="bo-h1">${this.chips(l, B._p.de, "data-bo-de")}</div>` : ""}${a.length > 1 ? `<h3 class="cu-h" id="bo-h2">Entró a</h3><div class="cu-chips" role="group" aria-labelledby="bo-h2">${this.chips(a, B._p.a, "data-bo-a")}</div>` : ""}
        <p class="cu-nota" id="cu-dice"></p><p class="error" id="cu-error" role="alert"></p>${this.boton("bo-pasa-si", "Anotar")}`];
    },
    "bo-gasta"() {
      const B = Bote, s = B.estado(), l = this.enTengo(); B._g = { cat: "", de: B.conSaldo(l, s.sacable) };
      return ["Gastar del bote", `<p class="cu-motivo">Puedes usar ${dinero(s.sacable)}</p>${this.campo("cu-monto", "¿Cuánto costó?", s.sacable.toFixed(2), { plata: 1 })}${this.campo("bo-nota", "¿Qué fue? (opcional)", "", { texto: 1 })}
        <h3 class="cu-h" id="bo-h3">Categoría</h3><div class="cu-chips" role="group" aria-labelledby="bo-h3">${this.chips(CATEGORIAS.map(c => ({ id: c, nombre: c })), "", "data-bo-cat")}</div>
        ${l.length > 1 ? `<h3 class="cu-h" id="bo-h4">¿Con qué pagaste?</h3><div class="cu-chips" role="group" aria-labelledby="bo-h4">${this.chips(l, B._g.de, "data-bo-con")}</div>` : ""}
        <p class="cu-nota" id="cu-dice"></p><p class="error" id="cu-error" role="alert"></p>${this.boton("bo-gasta-si", "Anotar el gasto")}`];
    },
    "bo-rompe"() {
      const B = Bote, s = B.estado(); B._m = "";
      return ["Romper el bote", `<p class="cu-motivo">Saca solo lo que necesitas. Lo demás se queda.</p>${this.campo("cu-monto", `¿Cuánto necesitas? Tienes ${dinero(s.sacable)}`, "", { plata: 1 })}
        <h3 class="cu-h" id="bo-h5">¿Cuál es la emergencia?</h3><div class="cu-chips" role="group" aria-labelledby="bo-h5">${this.chips(B.MOTIVOS.map(m => ({ id: m, nombre: m })), "", "data-bo-mot")}</div>
        <p class="cu-nota" id="cu-dice" aria-live="polite"></p><p class="error" id="cu-error" role="alert"></p>${this.boton("bo-sigue", "Seguir")}`];
    },
    "bo-golpe"() {
      const B = Bote, s = B.estado();
      return ["Romper el bote", `<div class="bo">${B.motor() ? '<div class="bo-esc"></div>' : `<div class="bo-top">${B.jarra(s)}</div>`}<div class="bo-res" id="bo-res"><p class="bo-g">Sacas ${dinero(B._r)}</p><p class="bo-ojo"><b>Penitencia</b>La meta sube ${dineroCorto(s.b.sube)}: se abre al llegar a ${dineroCorto(redondear(s.meta + s.b.sube))}. No pagas nada ahora.</p>
        <p class="error" id="cu-error" role="alert"></p><button type="button" class="boton-grande bo-manten" id="bo-manten"><i></i><span>Mantén presionado para romper</span></button></div></div>`];
    }
  },

  // De qué cuenta de ahorro sale y a cuál entra lo que hay que traer de vuelta
  trae(m, a) {
    const mov = Almacen.leerMovimientos().filter(x => x.tipo === "traspaso" && x.bote > 0), c = this.ahorros().filter(x => mov.some(t => t.a === x.id)).sort((x, y) => Cuentas.saldo(y) - Cuentas.saldo(x))[0];
    return c && a && m > 0.005 ? Almacen.agregarMovimiento({ tipo: "traspaso", monto: m, fecha: hoy(), cuenta: c.id, a, bote: m, nota: `Del bote: de ${c.nombre} a ${Cuentas.nombreDe(a)}` }) : null;
  },
  // Lo que se dice mientras escribes
  alEscribir() {
    const C = Cuentas, v = (C.pila[C.pila.length - 1] || [])[0], d = $("cu-dice"); if (!d || !["bo-pasa", "bo-gasta", "bo-rompe"].includes(v)) return;
    const s = this.estado(), m = C.num("cu-monto"), pasa = m > (v === "bo-pasa" ? this.porPasar(s) : s.sacable) + 0.005, tr = this.delAhorro(m || 0, s), de = tr > 0.005 ? ` Trae ${dinero(tr)} de tu ahorro: queda anotado.` : "", queda = dinero(redondear(Math.max(0, s.n - (m || 0))));
    d.classList.toggle("cu-ojo", pasa);
    if (v === "bo-pasa") d.textContent = !(m > 0) ? "Escribe cuánto pasaste." : pasa ? `Del bote solo faltan ${dinero(this.porPasar(s))} por pasar.` : `Tengo baja ${dinero(m)}. Puedes gastar no cambia: ese dinero ya no contaba.`;
    if (v === "bo-gasta") d.textContent = !(m > 0) ? "Escribe cuánto costó." : pasa ? `Hay ${dinero(s.sacable)}. Lo demás anótalo como un gasto normal.` : `Puedes gastar no cambia. En el bote quedan ${queda}.${de}`;
    if (v === "bo-rompe") { d.textContent = !(m > 0) ? "" : pasa ? `El bote tiene ${dinero(s.sacable)}.` : `Hay ${dinero(m)} más para usar. En el bote quedan ${queda}.${de}`; }
  },
  rompe() {
    const C = Cuentas, s = this.estado(), m = this._r; if (!(m > 0) || m > s.sacable + 0.005 || !this._m || !$("bo-manten")) return;
    const tr = this.delAhorro(m, s), id = Almacen.nuevoId(); if (!this.poner({ rotos: [...s.b.rotos, { id, fecha: hoy(), monto: m, motivo: this._m, sube: s.b.sube, momento: Almacen.ahora() }] })) return C.error("No se pudo guardar en este aparato.");
    const t = this.trae(tr, (C.principal() || {}).id);
    this._deshace = () => { this.poner({ rotos: this.datos().rotos.filter(x => x.id !== id) }); if (t) Almacen.borrarMovimiento(t.id); };
    // La ventana se queda para ver cómo se rompe. Ya no se puede volver atrás: solo "Listo" o "Deshacer"
    const d = this.estado(), T = this.motor(), res = $("bo-res"), a = document.querySelector("#hoja-explica .cu-atras"); if (T) T.rompe(this.como(d).n, () => T.pon(this.como(this.estado()), true));
    C.pila = [["bo-golpe"]]; if (a) a.style.visibility = "hidden"; res.style.minHeight = res.offsetHeight + "px";
    res.innerHTML = `<p class="bo-g" role="status">${dinero(m)} ya se pueden usar</p><p class="bo-k">En el bote quedan ${dinero(d.n)}. Ahora se abre al llegar a ${dineroCorto(d.meta)}.</p>${C.boton("bo-listo", "Listo")}${C.boton("bo-deshaz", "Deshacer", "enlace cu-link")}`;
    if (!Suave.quieto()) res.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: T ? 500 : 0, fill: "backwards" }); C.cambio();
  },
  cierra(texto, deshacer) {
    Cuentas.listo(); Pantalla.aviso(texto, 7000, deshacer ? { texto: "Deshacer", fn: () => { deshacer(); Cuentas.cambio(); } } : null);
  },

  HACER: {
    "bote-abrir"() { this.abrir("bote"); },
    "bo-usa"(k) { Bote.cambia({ [k]: !Bote.regla()[k] }); this.cambio(); Bote.repite(); },
    "bo-paseo"(id) { const m = Almacen.leerMovimientos().find(x => x.id === id); Almacen.actualizarMovimiento(id, { paseo: m.paseo ? undefined : true }); this.cambio(); Bote.repite(); },
    "bo-beb-si"() { const m = this.num("cu-monto"); if (!(m > 0)) return this.error("Escribe cuánto por semana.", "cu-monto"); Bote.cambia({ bebida: m }); this.listo(`Bebidas: ${dinero(m)} por semana. Puedes gastar ${dinero(Plan.semanaReal().libre)}`); },
    "bo-beb-no"() { Bote.cambia({ bebida: null }); this.listo("Bebidas sin presupuesto"); },
    "bo-reglas-si"() { const a = this.num("bo-meta"), b = this.num("bo-sube"); if (!(a > 0)) return this.error("Escribe con cuánto se abre.", "bo-meta"); if (!(b >= 0)) return this.error("Debe ser un número.", "bo-sube"); Bote.poner({ meta: a, sube: b }); this.listo("Reglas cambiadas"); },
    "bo-pasa-si"() {
      const B = Bote, m = this.num("cu-monto"), de = this.de(B._p.de), a = this.de(B._p.a), max = B.porPasar(); if (!(m > 0)) return this.error("Escribe cuánto pasaste.", "cu-monto");
      if (m > max + 0.005) return this.error(`Del bote solo faltan ${dinero(max)} por pasar.`, "cu-monto"); if (m > this.saldo(de) + 0.005) return this.error(`En ${de.nombre} solo hay ${dinero(Math.max(0, this.saldo(de)))}.`, "cu-monto");
      const t = Almacen.agregarMovimiento({ tipo: "traspaso", monto: m, fecha: hoy(), cuenta: de.id, a: a.id, bote: m, nota: `Del bote: de ${de.nombre} a ${a.nombre}` }); if (!t) return this.error("No se pudo guardar en este aparato."); B.poner({ cuenta: a.id });
      B.cierra(`Pasaste ${dinero(m)} a ${a.nombre}`, () => Almacen.borrarMovimiento(t.id));
    },
    "bo-sigue"() {
      const m = this.num("cu-monto"), s = Bote.estado(); if (!(m > 0)) return this.error("Escribe cuánto necesitas.", "cu-monto"); if (m > s.sacable + 0.005) return this.error(`El bote tiene ${dinero(s.sacable)}.`, "cu-monto"); if (!Bote._m) return this.error("Elige la emergencia.");
      Bote._r = m; if (document.activeElement) document.activeElement.blur(); this.ver("bo-golpe");
    },
    "bo-listo"() { this.listo(); },
    "bo-deshaz"() { const T = Bote.motor(); Bote._deshace(); this.cambio(); if (T && T.ocupado()) T.reinicia(); this.abrir("bote"); },
    "bo-vuelve"() { const s = Bote.estado(), t = Bote.trae(s.sobra, (this.principal() || {}).id); Bote.cierra(`Regresaste ${dinero(s.sobra)}`, () => t && Almacen.borrarMovimiento(t.id)); },
    async "bo-gasta-si"() {
      const B = Bote, s = B.estado(), g = B._g, m = this.num("cu-monto"); if (!(m > 0)) return this.error("Escribe cuánto costó.", "cu-monto"); if (m > s.sacable + 0.005) return this.error(`Hay ${dinero(s.sacable)}.`, "cu-monto"); if (!g.cat) return this.error("Elige una categoría.");
      const tr = B.delAhorro(m, s), nota = $("bo-nota").value.trim() || "Del bote", mov = { tipo: "gasto", monto: m, fecha: hoy(), categoria: g.cat, nota, bote: m, ...(g.de ? { cuenta: g.de } : {}) };
      if (!(await this.seguro(mov, tr))) return; const t = B.trae(tr, g.de), x = Almacen.agregarMovimiento(mov); if (!x) return this.error("No se pudo guardar en este aparato.");
      B.cierra(`Gastaste ${dinero(m)} del bote`, () => { Almacen.borrarMovimiento(x.id); if (t) Almacen.borrarMovimiento(t.id); });
    }
  },

  iniciar() {
    const C = Cuentas, B = this; Object.assign(C.VISTAS, this.VISTAS); Object.assign(C.HACER, this.HACER);
    C.tras(C, "alEscribir", () => { this.alEscribir(); this.monta(); }); C.tras(Inicio, "mostrar", () => this.pinta());
    // Si pasas dinero a un ahorro desde "Pasar dinero" y el bote tiene algo sin pasar, se pregunta: si no, se restaría dos veces
    const pasar = C.HACER["guardar-pasar"]; C.HACER["guardar-pasar"] = async function () {
      const p = this._pasar, de = this.de(p.de), a = this.de(p.a), m = this.num("cu-monto"), q = redondear(Math.min(m || 0, B.porPasar())), va = de && a && de.enTengo && !a.enTengo && q > 0.005 && m <= this.saldo(de) + 0.005;
      const si = va && await preguntar({ titulo: "¿Ese dinero es del bote?", filas: [["Del bote faltan por pasar", dinero(B.porPasar())]], nota: "Si lo es, no se resta otra vez de lo que puedes gastar." }, "Sí, es del bote", "No, es aparte");
      const ya = new Set(Almacen.leerMovimientos().map(x => x.id)), r = pasar.apply(this, arguments);
      if (si) { const t = Almacen.leerMovimientos().find(x => !ya.has(x.id) && x.tipo === "traspaso"); if (t) { Almacen.actualizarMovimiento(t.id, { bote: q }); this.cambio(); } } return r;
    };
    document.addEventListener("click", e => {
      const x = e.target.closest("[data-bo-de],[data-bo-a],[data-bo-cat],[data-bo-con],[data-bo-mot]"); if (!x) return; const [k, v] = Object.entries(x.dataset).find(([n]) => /^bo[A-Z]/.test(n));
      x.parentElement.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", c === x)); ({ boDe() { B._p.de = v; }, boA() { B._p.a = v; }, boCat() { B._g.cat = v; }, boCon() { B._g.de = v; }, boMot() { B._m = v; } })[k](); C.alEscribir();
    });
    // Mantener presionado: que no se rompa por un toque. Con teclado, Enter
    let reloj = null; const golpea = si => { if (this._t) this._t.presiona(si); }, suelta = () => { golpea(false); clearTimeout(reloj); reloj = null; const b = $("bo-manten"); if (b) b.classList.remove("va"); };
    document.addEventListener("pointerdown", e => { const b = e.target.closest("#bo-manten"); if (!b || b.disabled) return; b.classList.add("va"); golpea(true); reloj = setTimeout(() => { suelta(); this.rompe(); }, 1200); });
    ["pointerup", "pointercancel", "pointerout"].forEach(t => document.addEventListener(t, e => { if (t !== "pointerout" || !e.relatedTarget || !e.relatedTarget.closest("#bo-manten")) suelta(); }));
    document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "bo-manten" && !e.target.disabled) { e.preventDefault(); this.rompe(); } });
    document.addEventListener("contextmenu", e => { if (e.target.closest("#bo-manten")) e.preventDefault(); });
    // Al cambiar entre claro y oscuro, otra foto y otra luz
    new MutationObserver(() => { this.pinta(); if (this._t) this._t.despierta(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    this.pinta();
  }
});
if (Datos.actual && !Sync.soloVer()) { try { Bote.iniciar(); } catch (e) { console.error(e); } }
