/* ESTRATEGA: la pantalla del consejero (Ahora · Estrategia · Oficina), encima de consejero.js.
 * Guarda en "estratega" (se sincroniza): qué camino elegiste, tu estrategia, las decisiones y el expediente.
 * El expediente empieza con expediente.json del repositorio PRIVADO de datos; aquí no va ningún dato tuyo. Las cifras salen de Motor (la cuenta de la app) en el momento de verlas; nada se paga ni se cambia solo. */
const Estratega = {
  tab: "ahora", gasto: null,
  leer() { return { exp: [], decisiones: [], ...(Almacen.leerMapa("estratega") || {}) }; },
  guardar(c) { Almacen.guardar("estratega", { ...this.leer(), ...c }); },
  dia: f => Futuro.diaCorto(f), cuando: f => new Date(f.length > 10 ? f : f + "T12:00:00").toLocaleDateString("es", { day: "numeric", month: "short" }).replace(".", ""),
  signo: n => (n < -0.005 ? "−" : "") + dinero(Math.abs(n)),

  // ---------- Ahora ----------
  camino(ops, e) { // el que recomienda: el que no deja otra deuda y deja más margen, sin los que ya fallaron
    const no = (e.actual && e.actual.no) || [], v = ops.filter(o => !no.includes(o.id));
    return v.slice().sort((a, b) => (a.id === "cubrir") - (b.id === "cubrir") || b.el - a.el)[0] || null;
  },
  ahora() {
    const e = this.leer(), h = Motor.hueco(), pose = Poses.actual(Plan.semanaReal())[0], cara = Poses.img(pose, "Tú: " + Poses.TODAS[pose]);
    if (!h) return `<section class="tarjeta es"><div class="es-ya"><div><h2>No te falta para nada de lo que viene</h2><p class="g">Miré los próximos ${Math.round(Motor.DIAS / 30)} meses con lo que tienes anotado.</p></div>${cara}</div><button type="button" class="es-bot" data-es-tab="estrategia">Ver tu estrategia</button></section>`;
    const { f, pr } = h, ops = Motor.decisiones(), rec = this.camino(ops, e), a = e.actual && e.actual.fecha === f.fecha && !e.actual.no.includes(e.actual.id) ? e.actual : null, op = a && ops.find(o => o.id === a.id);
    const ch = pr.lineas.find(l => l.fecha === f.fecha && l.monto > 0 && /cheque/i.test(l.nombre));
    const cab = `<div class="es-ya"><div><p class="g">El ${this.dia(f.fecha)} te faltan</p><p class="es-cifra mal">${dinero(f.falta)}</p><p>${f.rentaCubierta && f.rentaNombre ? `La ${escapar(f.rentaNombre.toLowerCase())} sí se cubre. Falta para ${escapar(Proyeccion.lista(f.cortos).toLowerCase())}.` : `Para ${escapar(Proyeccion.lista(f.cortos).toLowerCase())}.`}</p></div>${cara}</div>${ch ? `<p class="g" style="margin-top:12px">Cuenta con un cheque estimado de ${dinero(ch.monto)}. Si llega con menos, el hueco crece.</p>` : ""}`;
    if (op && a.estado) return `<section class="tarjeta es">${cab}</section><section class="tarjeta es"><p class="g">Quedamos en esto</p><h2>${escapar(op.titulo)}</h2>${this.pregunta(op, a)}</section>`;
    const el = this.sel && ops.some(o => o.id === this.sel) ? this.sel : rec && rec.id, no = (e.actual && e.actual.no) || [], v = ops.filter(o => !no.includes(o.id));
    return `<section class="tarjeta es">${cab}</section><section class="tarjeta es"><h2>${no.length ? "Entonces, lo que queda" : "Hay que decidir esto"}</h2>${v.map(o => `<button type="button" class="es-op" data-es-op="${o.id}" aria-pressed="${o.id === el}"><span class="cab"><b>${escapar(o.titulo)}</b>${rec && o.id === rec.id ? '<span class="et">Yo haría esta</span>' : ""}</span><span class="g">${escapar(o.costo)}</span><span class="es-dos"><span>El ${this.dia(f.fecha)} te queda<b style="display:block;color:var(--texto)">${this.signo(o.el)}</b></span>${o.sig ? `<span>El ${this.dia(o.sig)}${o.debe ? ", ya devuelto" : " te queda"}<b style="display:block;color:var(--texto)">${this.signo(o.luego)}</b></span>` : ""}</span></button>`).join("") || '<p class="g">Con lo que hay en tu app, ningún camino cierra sin dinero nuevo. Pregúntale abajo.</p>'}${el ? `<button type="button" class="es-bot" data-es-elige="${el}">Vamos con esta</button>` : ""}</section>`;
  },
  pregunta(op, a) {
    const b = (l, x) => `<div class="es-fila">${l.map(([k, t]) => `<button type="button" data-es-resp="${k}">${t}</button>`).join("")}</div>${x || ""}`;
    if (a.estado === "si" && !op.deudaId) return `<p class="es-cifra bien" style="font-size:1.25rem!important">Hecho</p><p class="g">Anota cada cosa en la app cuando pase, para que la cuenta la vea.</p>${b([["otra", "Cambiar"]])}`;
    if (a.estado === "si") return `<p class="es-cifra bien" style="font-size:1.25rem!important">Resuelto</p><p class="g">Con eso, el ${this.dia(a.fecha)} quedas en ${this.signo(op.el)}. Guarda la respuesta por escrito y cambia la fecha en Debo: hasta entonces la app sigue contando el pago viejo.</p><button type="button" class="es-bot" data-es-debo>Cambiar la fecha en Debo</button>${b([["otra", "Cambiar"]])}`;
    if (a.estado === "que") return `<p>¿Qué te contestaron?</p>${b([["si", "Que sí"], ["no", "Que no"], ["espera", "Nada todavía"]])}`;
    if (a.estado === "por") return `<p>No pasa nada. ¿Qué pasó?</p>${b([["tiempo", "No tuve tiempo"], ["no", "No quiero hacer eso"]], '<div class="es-fila"><button type="button" data-es-resp="hablar">Es otra cosa</button></div>')}`;
    return `<p>${escapar(op.que)}</p>${a.nota ? `<p class="es-aviso" style="margin:10px 0 0!important">${escapar(a.nota)}</p>` : ""}${op.deudaId ? '<button type="button" class="es-bot" data-es-di="Escríbeme el mensaje para pedir esto, listo para copiar. Corto, respetuoso y con las fechas y los montos exactos. Pídele que lo confirme por escrito. Escríbelo en inglés y luego en español.">Que me escriba el mensaje</button>' : ""}${b(op.deudaId ? [["que", "Ya lo pedí"], ["por", "No pude"], ["otra", "Cambiar"]] : [["si", "Hecho"], ["por", "No pude"], ["otra", "Cambiar"]])}`;
  },
  responde(k) {
    const e = this.leer(), a = { ...e.actual }, op = Motor.decisiones().find(o => o.id === a.id), t = op ? op.titulo : a.id; let ds = e.decisiones;
    if (k === "hablar") { a.estado = "va"; this.guardar({ actual: a }); this.mostrar(); $("cj-pregunta").focus(); return; }
    if (k === "otra") a.id = null;
    else if (k === "que" || k === "por") a.estado = k;
    else if (k === "si") { a.estado = "si"; ds = [{ id: Almacen.nuevoId(), fecha: hoy(), texto: t, fin: "Resuelto" }, ...ds.filter(d => d.fin || d.texto !== t)]; }
    else if (k === "no") { a.no = [...a.no, a.id]; ds = [{ id: Almacen.nuevoId(), fecha: hoy(), texto: t, fin: "No se pudo" }, ...ds.filter(d => d.fin || d.texto !== t)]; a.id = null; this.sel = null; }
    else if (k === "espera") { a.estado = "va"; a.nota = "Sin respuesta todavía. Si mañana sigue igual, llama en vez de escribir."; }
    else if (k === "tiempo") { a.estado = "va"; a.nota = "Queda para mañana. Son dos minutos: el mensaje te lo escribe Claude."; }
    this.guardar({ actual: a, decisiones: ds }); this.mostrar();
  },

  // ---------- Hablar: la app contesta sola lo simple; lo demás se abre en tu app de Claude con tu situación ya escrita ----------
  ideas() {
    const g = Almacen.leerPlaneados().find(x => !Planeados.comprado(x) && !Planeados.repetido(x)), l = ["¿Cómo salgo más rápido de deudas?", ...(g ? [`¿Me conviene comprar ${g.nombre} ahora?`] : []), "¿Qué estoy haciendo mal?", "¿Y si la semana viene floja?"];
    $("es-ideas").innerHTML = l.map(i => `<button type="button" data-es-di="${escapar(i)}">${escapar(i)}</button>`).join("");
  },
  contexto() { // lo que el resumen de consejero.js no lleva
    const e = this.leer(), h = Motor.hueco(), fu = Motor.sinEsperar(), L = [], corto = (t, n) => t.length > n ? t.slice(0, n) + "…" : t;
    if (h) { const ops = Motor.decisiones(); if (ops.length) L.push("Caminos ya calculados por mi app: " + ops.map(o => `${o.titulo} (${o.costo}): el ${this.cuando(h.f.fecha)} quedo en ${this.signo(o.el)}${o.sig ? ` y el ${this.cuando(o.sig)} en ${this.signo(o.luego)}` : ""}`).join("; ") + `.${e.actual && e.actual.id && ops.some(o => o.id === e.actual.id) ? " Elegí: " + ops.find(o => o.id === e.actual.id).titulo + "." : ""}`); }
    L.push(`Gastos que mi app no espera: ${dinero(fu.semana)} en una semana normal (las últimas 4 fueron de ${dinero(fu.menor)} a ${dinero(fu.mayor)})${fu.unicas.length ? ` (sin ${dinero(fu.totalUnicas)} de compras únicas en 4 semanas)` : ""}. Las fechas de abajo NO los restan.`);
    L.push("Estrategias: " + this.lista(0).map(s => `${s.nombre}: ${s.items.map(i => `${i.nombre} ${dineroCorto(i.monto)} → ${i.listo === "ya" ? "ya" : i.listo || "no llega"}`).join(", ")}`).join(" | ") + `.${e.estrategia ? " La mía: " + e.estrategia.id + "." : ""}`);
    const x = e.exp.filter(z => !z.fuera); if (x.length) L.push("Lo que ya sabes de mí: " + corto(x.map(z => `${z.tema ? z.tema + ": " : ""}${z.texto}${z.duda ? " (sin confirmar)" : ""}`).join(" "), 900));
    const no = e.decisiones.filter(d => d.fin === "No se pudo").slice(0, 4); if (no.length) L.push("Ya no funcionó: " + no.map(d => d.texto).join("; ") + ".");
    L.push("Contéstame como mi estratega: primero la respuesta, luego el porqué con números y fechas, y al final una sola cosa que hacer. No repitas lo que ya no funcionó. Si te falta un dato, hazme una sola pregunta.");
    return L.join("\n");
  },
  di(texto, claude) { $("cj-pregunta").value = texto; $("cj-respuesta-local").hidden = true; claude ? Consejero.preguntarAClaude() : Consejero.preguntar(); },

  // ---------- Estrategia ----------
  g() { return this.gasto == null ? Math.round(Motor.sinEsperar().semana) : this.gasto; },
  base() { const e = this.leer(), ops = Motor.decisiones(), o = ops.find(x => e.actual && x.id === e.actual.id) || this.camino(ops, e); return Motor.memo("base" + (o ? o.id : ""), () => Motor.calcular(o ? o.mod : {})); },
  lista(g) {
    const pr = this.base(), limpio = n => n.replace(/\s*\(.*/, ""), planeadas = pr.lineas.filter(l => l.id === "plandeuda" || (l.id === "tarjeta" && l.viejo > 0.005)).map(l => l.deudaId);
    const falta = redondear(Plan.metaColchon() - Proyeccion.colchon()), C = falta > 0.005 ? [{ id: "colchon", nombre: "Emergencias", monto: falta }] : [];
    const D = Datos.todoLoQueDebes().filter(d => Datos.saldoReparto(d.id) > 0.005 && !planeadas.includes(d.id)).sort((a, b) => (a.prioridad ?? 99) - (b.prioridad ?? 99)).map(d => ({ id: d.id, nombre: limpio(d.nombre), monto: Datos.saldoReparto(d.id), deuda: true, luz: d.id === "deudaLuz" }));
    const hueco = Motor.hueco(), P = Almacen.leerPlaneados().filter(x => !Planeados.comprado(x) && !Planeados.repetido(x) && !(x.elegido && x.elegido.length)).map(x => ({ id: x.id, nombre: x.nombre, monto: x.monto, limite: x.fechaLimite, gusto: true }));
    const grande = P.filter(x => x.monto >= 500).sort((a, b) => b.monto - a.monto)[0], chicos = P.filter(x => x !== grande), G = grande ? [grande] : [], r = [];
    // Lo que se pasó al otro cheque ya está en la cuenta: aquí solo se dice cuándo queda pagado
    const S = (id, nombre, que, items) => r.push({ id, nombre, que, items: Motor.repartir(pr, items, g) });
    S("deudas", "Deudas primero", "Emergencias, luego lo que debes, y al final los gustos.", [...C, ...D, ...chicos, ...G]);
    if (grande) {
      const prim = D.filter(d => !d.luz), luego = D.filter(d => d.luz), cabe = m => { const i = Motor.repartir(pr, [...C, ...prim, ...chicos, { ...grande, monto: m }], g).pop(); return i.listo && i.listo <= grande.limite; };
      let tope = 0; for (let m = 50; m < grande.monto; m += 50) if (cabe(m)) tope = m; else break;
      if (tope >= grande.monto / 3) S("dos", `Las dos cosas, con ${grande.nombre.toLowerCase()} de ${dineroCorto(tope)}`, "Emergencias y a quien le debes; después, los gustos en su fecha con lo que quede.", [...C, ...prim, ...chicos, { ...grande, monto: tope }, ...luego]);
      S("gustos", `${grande.nombre} completo primero`, "Primero tus metas; las deudas esperan.", [...chicos, ...G, ...C, ...D]);
      const llega = x => { const i = Motor.repartir(pr, [...chicos, ...G], x).pop(); return !!i.listo && i.listo <= grande.limite; };
      if (llega(0)) { let m = 0; while (m < 500 && llega(m + 5)) m += 5; r[r.length - 1].hasta = m; }
    }
    r.forEach(s => { s.libre = s.items.filter(i => i.deuda).reduce((m, i) => (m === null || !i.listo ? null : i.listo === "ya" ? m : i.listo > m ? i.listo : m), ""); s.atiempo = s.items.filter(i => i.limite).every(i => i.listo && i.listo <= i.limite); });
    return r;
  },
  gastos(l, otra) { return `<ol class="es-lin">${l.map(x => `<li><time datetime="${x.fecha}">${this.cuando(x.fecha)}</time><span>${escapar(x.nota || x.categoria)}<button type="button" class="es-marca" data-es-unica="${escapar(x.id)}">${otra}</button></span><b>${dinero(x.monto)}</b></li>`).join("")}</ol>`; },
  // Las fechas grandes son las del plan, sin gastos de más. Lo que se va sin planear se prueba aparte (Metas sí lo cuenta desde la v160).
  estrategia() {
    const e = this.leer(), g = this.g(), fu = Motor.sinEsperar(), L = this.lista(0), max = Math.max(50, Math.ceil(fu.semana / 10) * 10 + 50), mia = e.estrategia && e.estrategia.id;
    const el = [this.ver, mia, "dos"].find(id => id && L.some(s => s.id === id)) || L[0].id, s = L.find(x => x.id === el);
    const fecha = f => f === null ? "No llega" : f === "ya" || !f ? "Ya" : this.cuando(f) + (f.slice(0, 4) !== hoy().slice(0, 4) ? " " + f.slice(0, 4) : "");
    const meta = items => items.filter(i => i.limite && i.monto >= 50).sort((a, b) => b.monto - a.monto)[0], bien = i => !!i.listo && (i.listo === "ya" || i.listo <= i.limite);
    const libre = items => items.filter(i => i.deuda).reduce((m, i) => (m === null || !i.listo ? null : i.listo !== "ya" && i.listo > m ? i.listo : m), "");
    const dos = items => { const i = meta(items); return `<span class="es-dos"><span>Sin deudas<b style="display:block;color:var(--texto)">${fecha(libre(items))}</b></span>${i ? `<span>${escapar(i.nombre)} ${dineroCorto(i.monto)}<b style="display:block" class="${bien(i) ? "atiempo" : "tarde"}">${bien(i) ? this.cuando(i.limite) + " " + i.limite.slice(0, 4) : fecha(i.listo)}<small>${bien(i) ? "A tiempo" : `Tarde: era para el ${this.cuando(i.limite)}`}</small></b></span>` : ""}</span>`; };
    const con = x => Motor.repartir(this.base(), s.items, x), real = con(g), m = meta(s.items); let tope = null;
    const G = m && m.monto >= 500 ? m : null, cabe = G && redondear(Motor.repartir(this.base(), [...s.items.filter(i => i.gusto && i.id !== G.id), { ...G, monto: 1e6 }], g).pop().pagos.filter(p => p.fecha <= G.limite).reduce((t, p) => t + p.monto, 0));
    if (m && bien(m)) { tope = 0; while (tope < 500 && bien(meta(con(tope + 1)))) tope++; }
    const pagos = {}; s.items.forEach(i => i.pagos.forEach(p => { (pagos[p.fecha] = pagos[p.fecha] || []).push({ n: i.nombre, m: p.monto, fin: i.listo === p.fecha }); }));
    const filas = Object.keys(pagos).sort().flatMap(f => pagos[f].map((p, k) => `<li><time datetime="${f}">${k ? "" : this.cuando(f)}</time><span>${escapar(p.n)}${p.fin ? "<small>Completo</small>" : ""}</span><b>${dinero(p.m)}</b></li>`));
    return `<section class="tarjeta es"><h2>Tu estrategia</h2><p class="g">Fechas si solo gastas lo que está en tu plan. Metas cuenta además lo que gastas de más en una semana normal.</p>${L.map(x => `<button type="button" class="es-op" data-es-ver="${x.id}" aria-pressed="${x.id === el}"><span class="cab"><b>${escapar(x.nombre)}</b>${mia === x.id ? '<span class="et">La tuya</span>' : ""}</span><span class="g">${escapar(x.que)}</span>${dos(x.items)}</button>`).join("")}
      <button type="button" class="es-bot" data-es-estr="${el}"${mia === el ? " disabled" : ""}>${mia === el ? "Es tu estrategia" : "Quiero esta"}</button></section>
      <section class="tarjeta es"><h2>¿Y con lo que gastas de más?</h2><p class="g">Son los gastos que la app no espera: ni súper, ni transporte, ni pagos fijos, ni lo que planeaste.</p><div class="es-gasto"><label for="es-gasto" class="g">Por semana</label><output id="es-gv">${dineroCorto(g)}</output></div><input type="range" id="es-gasto" min="0" max="${max}" step="1" value="${g}">${dos(real)}${tope !== null ? `<p style="margin-top:12px">Para llegar a tiempo a ${escapar(m.nombre.toLowerCase())}, ${tope > 0 ? `hasta ${dineroCorto(tope)} por semana` : "nada de esto"}.</p>` : ""}${cabe !== null ? `<p style="margin-top:8px">Gastando ${dineroCorto(g)} por semana y con tus metas primero, para ${escapar(G.nombre.toLowerCase())} ${cabe >= 1 ? `te caben <b>${dineroCorto(Math.floor(cabe))}</b>` : "no te cabe nada"}.</p>` : ""}<p class="g" style="margin-top:8px">Tu semana normal es ${dinero(fu.semana)}. Las últimas 4 fueron de ${dinero(fu.menor)} a ${dinero(fu.mayor)}${fu.unicas.length ? `, sin contar ${fu.unicas.length === 1 ? "una compra única" : fu.unicas.length + " compras únicas"} (${dinero(fu.totalUnicas)})` : ""}.</p>${fu.movs.length + fu.unicas.length ? `<button type="button" class="es-bot sec" data-es-cuales aria-expanded="${!!this.cuales}">${this.cuales ? "Ocultar" : `Ver cuáles son (${fu.movs.length + fu.unicas.length})`}</button>` : ""}${this.cuales ? `${fu.unicas.length ? `<h3 style="margin-top:16px">Compras únicas</h3><p class="g">No se restan cada semana.</p>${this.gastos(fu.unicas, "Sí se repite")}` : ""}<label class="es-desde g" for="es-desde">Se aparta sola si no se repite y es desde <span>$<input id="es-desde" data-plata type="text" inputmode="numeric" autocomplete="off" value="${Motor.unicaDesde()}"></span></label><h3 style="margin-top:16px">De todas las semanas</h3><p class="g">Si uno se repite, ponlo en Pagos fijos, en “Se repiten”: la app lo aparta y sale de aquí.</p>${this.gastos(fu.movs.slice(0, 8), "Fue una sola vez")}${fu.movs.length > 8 ? `<details class="es-resto"><summary>Ver los más chicos (${fu.movs.length - 8})</summary>${this.gastos(fu.movs.slice(8), "Fue una sola vez")}</details>` : ""}` : ""}</section>
      <section class="tarjeta es"><h2>Cheque por cheque</h2><p class="g">“${escapar(s.nombre)}”, si solo gastas lo de tu plan. Con cheques estimados.</p><ol class="es-lin">${filas.slice(0, this.todo ? 99 : 6).join("") || '<li><span style="grid-column:1/-1" class="g">No sobra nada para repartir.</span></li>'}</ol>${filas.length > 6 && !this.todo ? `<button type="button" class="es-bot sec" data-es-todo>Ver todo (${filas.length})</button>` : ""}</section>`;
  },

  // ---------- Oficina: lo que de verdad tiene y ha hecho ----------
  armar() {
    const m = $("pantalla-consejero"), viejas = [...m.querySelectorAll("section.tarjeta")], sec = id => $(id).closest("section");
    m.querySelector(".pestanas").remove(); viejas.forEach(s => { s.removeAttribute("data-sec"); s.classList.remove("mx-cj"); s.hidden = false; });
    m.insertAdjacentHTML("beforeend", `<div class="es-tabs" role="group" aria-label="Partes del consejero">${[["ahora", "Ahora"], ["estrategia", "Estrategia"], ["oficina", "Sobre ti"]].map(([k, t]) => `<button type="button" data-es-tab="${k}">${t}</button>`).join("")}</div><div id="es-ahora"><div id="es-ya"></div></div><div id="es-estrategia"></div><section id="es-oficina" class="tarjeta es es-of"></section>`);
    const h = sec("cj-pregunta"); h.classList.add("es"); $("es-ahora").append(h);
    h.querySelector("h2").textContent = "Habla con él"; h.querySelector(".ayuda").textContent = "Lo simple te lo contesta la app. Lo demás se abre en tu app de Claude con tus cuentas ya escritas: tú decides si lo envías.";
    h.querySelector(".ayuda").insertAdjacentHTML("afterend", '<div id="es-ideas" class="es-ideas"></div>'); $("cj-preguntar").className = "es-bot"; $("cj-pregunta").placeholder = "Escríbele…";
    const d = (id, t) => { const x = document.createElement("details"); x.id = "es-" + id; x.innerHTML = `<summary>${t}<small></small></summary><div class="cuerpo"></div>`; $("es-oficina").append(x); return x.lastElementChild; };
    d("exp", "Tu expediente").innerHTML = '<div id="es-hechos"></div><form id="es-nuevo" class="es-form"><label for="es-dato" class="sr-solo">Algo que deba saber</label><input id="es-dato" maxlength="240" placeholder="Algo que deba saber" autocomplete="off"><button type="submit" aria-label="Guardar en tu expediente">+</button></form>';
    d("dec", "Decisiones");
    d("topes", "Topes de la semana").append(sec("cj-reglas"), sec("cj-fuera")); sec("cj-metas").hidden = true;
    d("inf", "Informe de anoche").append(sec("cj-informe"), $("cj-pasos-caja"), sec("cj-metas"));
    d("com", "Sus comentarios").append(sec("cj-comentarios")); sec("cj-comentarios").querySelector("h2").remove();
    d("notas", "Déjale una nota").append(sec("cj-nota")); sec("cj-nota").querySelector("h2").remove();
    $("cj-estado").hidden = true;
  },
  oficina() {
    const e = this.leer(), n = (id, t) => { $("es-" + id).querySelector("small").textContent = t; }, c = Consejero.leer();
    $("es-hechos").innerHTML = `<ul class="es-exp">${e.exp.map(x => `<li${x.fuera ? ' class="fuera"' : ""}>${x.tema ? `<h3>${escapar(x.tema)}</h3>` : ""}<p>${escapar(x.texto)}</p><p class="${x.duda ? "duda" : "g"}">${x.duda ? "Sin confirmar · " : ""}${escapar(x.de || "")}, ${this.cuando(x.fecha)}</p>${x.duda && !x.fuera ? `<button type="button" data-es-exp="ok:${escapar(x.id)}">Es cierto</button>` : ""}<button type="button" data-es-exp="no:${escapar(x.id)}">${x.fuera ? "Deshacer" : "Ya no es así"}</button></li>`).join("") || '<li class="g">Vacío. Escribe abajo lo que deba saber de ti.</li>'}</ul>`; n("exp", String(e.exp.filter(x => !x.fuera).length));
    $("es-dec").lastElementChild.innerHTML = `<ul class="es-exp">${e.decisiones.map(x => `<li><h3>${escapar(x.texto)}</h3><p class="g">${this.cuando(x.fecha)} · ${escapar(x.fin || "En marcha")}</p></li>`).join("") || '<li class="g">Todavía no han decidido nada juntos.</li>'}</ul>`; n("dec", String(e.decisiones.length));
    const r = Vigilante.reglas().filter(x => Vigilante.estado(x).pasado).length; n("topes", r ? `${r} ${r === 1 ? "pasado" : "pasados"}` : Vigilante.reglas().length ? "Vas bien" : "");
    const viejo = c && c.actualizadoInforme && Almacen.leerMovimientos().some(m => (m.modificado || m.creado || "") > c.actualizadoInforme), b = $("es-inf").lastElementChild; let av = b.querySelector(".es-aviso");
    if (viejo && !av) b.insertAdjacentHTML("afterbegin", '<p class="es-aviso">Anotaste cosas después de este informe. Las cifras buenas son las de “Ahora”.</p>'); else if (!viejo && av) av.remove();
    n("inf", viejo ? "Desactualizado" : ""); n("notas", String(Consejero.notas().length)); const u = c && (c.comentarios || [])[0]; n("com", u ? this.cuando(u.momento) : "");
  },

  mostrar() {
    if ($("pantalla-consejero").hidden) return;
    document.querySelectorAll(".es-tabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.esTab === this.tab));
    ["ahora", "estrategia", "oficina"].forEach(k => { $("es-" + k).hidden = k !== this.tab; });
    try {
      if (this.tab === "ahora") { $("es-ya").innerHTML = this.ahora(); this.ideas(); }
      else if (this.tab === "estrategia") $("es-estrategia").innerHTML = this.estrategia();
      else this.oficina();
    } catch (x) {
      console.error(x);
      const d = { ahora: "es-ya", estrategia: "es-estrategia" }[this.tab]; if (d) $(d).innerHTML = '<section class="tarjeta es"><h2>No pude hacer la cuenta</h2><p class="g">Tus datos están bien. Revisa que tu cheque y tus deudas estén completos en Cobro y presupuesto.</p><button type="button" class="es-bot" data-es-tab="' + this.tab + '">Probar otra vez</button></section>';
    }
  },

  // Hechos que deja el consejero en expediente.json (repositorio privado): se agregan los nuevos; lo que tú marcaste no se toca
  async bajar() {
    if (!Sync.activo() || Sync.soloVer()) return;
    try {
      const r = await Sync.api("/contents/expediente.json"); if (!r.ok) return;
      const j = await r.json(), x = JSON.parse(Sync.deBase64(j.content || "")); if (!x || x.formato !== "mi-dinero-expediente" || !Array.isArray(x.hechos)) return;
      const e = this.leer(), ya = new Set(e.exp.map(h => h.id)), nuevos = x.hechos.filter(h => h && typeof h.id === "string" && h.texto && /^\d{4}-\d\d-\d\d/.test(h.fecha || "") && !ya.has(h.id));
      if (nuevos.length) { this.guardar({ exp: [...nuevos, ...e.exp] }); this.mostrar(); }
    } catch (e) { /* sin internet: en la próxima sincronización */ }
  },

  iniciar() {
    this.armar();
    const v = Consejero.mostrar; Consejero.mostrar = function () { const r = v.apply(this, arguments); Estratega.mostrar(); return r; };
    const b0 = Consejero.bajar; Consejero.bajar = function () { Estratega.bajar(); return b0.apply(this, arguments); };
    const r0 = Consejero.resumen; Consejero.resumen = function (p) { const t = r0.call(this, p), i = t.lastIndexOf("\nMi pregunta: "); let x = ""; try { x = Estratega.contexto(); } catch (e) { console.error(e); } return i < 0 || !x ? t : `${t.slice(0, i)}\n${x}\n${t.slice(i)}`; };
    window.addEventListener("movimientos-cambiaron", () => { Motor._k = null; });
    window.addEventListener("personaje-cambio", () => { if (this.tab === "ahora") this.mostrar(); });
    const m = $("pantalla-consejero");
    m.addEventListener("click", ev => {
      const b = ev.target.closest("button"), d = b && b.dataset; if (!b) return;
      if (d.esTab) { this.tab = d.esTab; this.mostrar(); window.scrollTo(0, 0); }
      else if (d.esOp) { this.sel = d.esOp; this.mostrar(); }
      else if (d.esElige) { const h = Motor.hueco(), e = this.leer(), o = Motor.decisiones().find(x => x.id === d.esElige); this.guardar({ actual: { id: o.id, fecha: h.f.fecha, estado: "va", no: (e.actual && e.actual.no) || [] }, decisiones: [{ id: Almacen.nuevoId(), fecha: hoy(), texto: o.titulo }, ...e.decisiones.filter(x => x.fin)] }); this.mostrar(); window.scrollTo(0, 0); }
      else if (d.esResp) this.responde(d.esResp);
      else if (d.esDi) this.di(d.esDi, !b.closest("#es-ideas"));
      else if ("esDebo" in d) Nav.ir("deudas");
      else if (d.esUnica) { const f = Motor.sinEsperar(), y = scrollY; this.guardar({ unicas: { ...(this.leer().unicas || {}), [d.esUnica]: !f.unicas.some(x => x.id === d.esUnica) } }); this.gasto = null; this.mostrar(); window.scrollTo(0, y); }
      else if ("esCuales" in d) { this.cuales = !this.cuales; this.mostrar(); }
      else if (d.esVer) { this.ver = d.esVer; this.todo = false; this.mostrar(); }
      else if (d.esEstr) { const s = this.lista(0).find(x => x.id === d.esEstr), e = this.leer(); this.guardar({ estrategia: { id: s.id, fecha: hoy() }, decisiones: [{ id: Almacen.nuevoId(), fecha: hoy(), texto: "Estrategia: " + s.nombre, fin: "Elegida" }, ...e.decisiones] }); this.ver = null; this.mostrar(); Pantalla.aviso("Esta es tu estrategia", 2500); }
      else if ("esTodo" in d) { this.todo = true; this.mostrar(); }
      else if (d.esExp) { const i = d.esExp.indexOf(":"), k = d.esExp.slice(0, i), id = d.esExp.slice(i + 1); this.guardar({ exp: this.leer().exp.map(x => x.id !== id ? x : k === "ok" ? { ...x, duda: false } : { ...x, fuera: !x.fuera }) }); this.mostrar(); }
    });
    m.addEventListener("submit", ev => {
      if (ev.target.id !== "es-nuevo") return; ev.preventDefault();
      const t = $("es-dato").value.trim(); if (!t) return;
      this.guardar({ exp: [{ id: Almacen.nuevoId(), texto: t, de: "Lo escribiste tú", fecha: hoy() }, ...this.leer().exp] }); $("es-dato").value = ""; this.mostrar(); Pantalla.aviso("Guardado en tu expediente", 2500);
    });
    m.addEventListener("change", ev => { if (ev.target.id !== "es-desde") return; const n = Number(ev.target.value), y = scrollY; if (n > 0) this.guardar({ unicaDesde: redondear(n) }); this.gasto = null; this.mostrar(); window.scrollTo(0, y); });
    m.addEventListener("input", ev => { if (ev.target.id !== "es-gasto") return; this.gasto = Number(ev.target.value); $("es-gv").textContent = dineroCorto(this.gasto); clearTimeout(this._t); this._t = setTimeout(() => { const y = scrollY; this.mostrar(); window.scrollTo(0, y); $("es-gasto").focus({ preventScroll: true }); }, 180); });
  }
};
if (Datos.actual && !Sync.soloVer()) { try { Estratega.iniciar(); } catch (e) { console.error(e); } }
