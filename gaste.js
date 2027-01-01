/*
 * GASTÉ: la ventana de anotar un gasto, en dos pasos: el monto con su propio teclado y después la categoría, que al tocarla guarda.
 * Solo es la pantalla: escribe en los campos de siempre (hoja-monto, hoja-nota, hoja-efectivo...), que quedan ocultos, y guarda con Nav.guardarHoja.
 * Me pagaron, Deuda y Emergencias siguen con la ventana de nav.js. Carga después de cuentas-pantalla.js, suave.js y deslizar.js.
 */
{
const C = Cuentas, E = escapar, q = (s, r = document) => r.querySelector(s);
let abre = null, paso = 1, todas = false, error = "";
const ico = c => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${Nav.ICONOS_CAT[c] || Nav.ICONOS_CAT.Otros}</svg>`;
const BAJA = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg>', ATRAS = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M11 3L5 9l6 6"/></svg>';

$("hoja-registrar").insertAdjacentHTML("afterbegin", '<div id="gx" hidden><div id="gx-cuerpo"></div></div>');
const gx = $("gx"), cu = $("gx-cuerpo");

// ---------- Lo que ya sabe la app ----------
// Las categorías van por lo que más usas. Se cuentan hasta el mes pasado: así no cambian de sitio a mitad de mes.
const orden = () => {
  const mes = hoy().slice(0, 8) + "01", desde = Jornadas.sumarDias(mes, -90), n = {};
  Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && m.fecha >= desde && m.fecha < mes && (m.creado || "") < mes).forEach(m => { n[m.categoria] = (n[m.categoria] || 0) + 1; });
  return CATEGORIAS.slice().sort((a, b) => (n[b] || 0) - (n[a] || 0));
};
const repite = () => { const l = Patrones.frecuentes(), t = ((Patrones._memoria.frecuentes || {}).valor || []).slice().sort((a, b) => b.veces - a.veces); return l.concat(t.filter(g => !l.some(x => x.nota === g.nota && x.categoria === g.categoria))); };
const lindo = () => { const [a, b] = (monto() || "0.00").split("."); return `${a.replace(/\B(?=(\d{3})+$)/g, ",")}.${b}`; }; // 1,250.00: se nota si sobra o falta un cero
const monto = () => $("hoja-monto").value, ponMonto = v => { $("hoja-monto").value = v; $("hoja-monto").dispatchEvent(new Event("input")); };
const cuenta = () => C.hay() && !$("cu-hoja").hidden ? C.de(C._elegida) : null;
const dia = () => { const f = Nav.fechaHoja(); return !f || Nav.fechaModo === "hoy" ? "Hoy" : Nav.fechaModo === "ayer" ? "Ayer" : Nav.textoFechaHoja(f); };
const extra = () => [$("hoja-nota").value.trim(), $("hoja-efectivo").value.trim() && "efectivo", $("hoja-proceso").getAttribute("aria-pressed") === "true" && "en proceso"].filter(Boolean);

// ---------- Piezas ----------
const datos = () => {
  const c = cuenta(), x = extra(), b = (k, t) => `<button type="button" data-gx="abre" data-v="${k}" aria-expanded="${abre === k}"><span>${E(t)}</span>${BAJA}</button>`;
  return `<div class="gx-datos">${c ? b("cuenta", c.nombre) : ""}${b("dia", dia())}${b("mas", x.length ? x.join(", ") : "Nota")}</div>` + panel() + `<p class="gx-nota"></p>`;
};
const panel = () => {
  if (abre === "cuenta") return `<div class="gx-caja" role="group" aria-label="¿Con qué pagaste?">${C.paraTipo("gasto").map(c => `<button type="button" class="gx-op" data-gx="cuenta" data-v="${E(c.id)}"><i aria-hidden="true">${c.id === C._elegida ? "✓" : ""}</i><b>${E(c.nombre)}</b><small>${c.tipo === "credito" ? "crédito" : dinero(C.saldo(c))}</small></button>`).join("")}</div>`;
  if (abre === "dia") return `<div class="gx-caja" role="group" aria-label="¿Qué día fue?">${[["hoy", "Hoy"], ["ayer", "Ayer"], ["otro", "Otro día"]].map(([k, t]) => `<button type="button" class="gx-op" data-gx="dia" data-v="${k}"><i aria-hidden="true">${Nav.fechaModo === k ? "✓" : ""}</i><b>${t}</b></button>`).join("")}${Nav.fechaModo === "otro" ? `<div style="padding:0 12px 12px"><label class="gx-campo"><span>¿Qué día fue?</span><input type="date" id="gx-fecha" max="${hoy()}" value="${E($("hoja-fecha-otro").value)}"></label></div>` : ""}</div>`;
  if (abre === "mas") return `<div class="gx-caja dentro"><label class="gx-campo"><span>Nota (opcional)</span><input type="text" id="gx-nota" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Ej.: Uber Eats, taxi" value="${E($("hoja-nota").value)}"></label>${Nav.editando ? "" : `<label class="gx-campo"><span>Me dieron en efectivo (opcional)</span><input id="gx-efectivo" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="Ej.: 20.00" value="${E($("hoja-efectivo").value)}"></label>`}<button type="button" class="gx-t ancho" data-gx="proceso" aria-pressed="${$("hoja-proceso").getAttribute("aria-pressed")}">En proceso en el banco</button></div>`;
  return "";
};
const campoMonto = () => `<label class="gx-monto"><span aria-hidden="true">$</span><input id="gx-monto" data-plata type="text" inputmode="numeric" autocomplete="off" placeholder="0.00" aria-label="Monto" value="${monto()}"></label>`;
const teja = c => `<button type="button" class="gx-t" data-gx="cat" data-v="${E(c)}" aria-pressed="${c === Nav.categoriaHoja}">${ico(c)}<span>${E(c)}</span></button>`;
const cats = (todo, n = innerWidth <= 380 ? 9 : 8) => { let l = orden(); const t = l.length; if (!todo && !todas) { l = l.slice(0, n); if (Nav.categoriaHoja && !l.includes(Nav.categoriaHoja)) l[n - 1] = Nav.categoriaHoja; } return `<p class="gx-eti">¿En qué?</p><div class="gx-g" role="group" aria-label="Categoría">${l.map(teja).join("")}</div>${todo ? "" : `<button type="button" class="gx-todas" data-gx="todas">${todas ? "Ver menos" : `Ver las ${t}`}</button>`}`; };
const pie = (t, f, a = "ok") => `<div class="gx-pie"><button type="button" class="gx-ok${f ? " falta" : ""}" data-gx="${a}">${E(t)}</button></div>`;
const guardar = () => pie($("hoja-continuar").textContent, Nav.faltaHoja());

// ---------- Las dos vistas ----------
// Editar un gasto: todo junto, con lo que ya tenía
const editar = () => campoMonto() + datos() + (abre ? "" : cats()) + '<p class="gx-err" role="alert"></p>' + guardar();
const nuevo = () => {
  if (paso === 1) return `<div class="gx-monto${monto() ? "" : " vacio"}" aria-live="polite"><span>$</span><span id="gx-num">${lindo()}</span></div>` + datos() + (abre ? "" : `<div class="gx-tec">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "00", 0].map(n => `<button type="button" data-gx="num" data-v="${n}">${n}</button>`).join("")}<button type="button" data-gx="num" data-v="b" aria-label="Borrar"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M10 6h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H10l-7-8zM13 11l6 6M19 11l-6 6"/></svg></button></div>`) + '<p class="gx-err" role="alert"></p>' + pie(monto() ? "Seguir" : "Escribe el monto", !monto(), "seguir");
  const s = repite().map((f, i) => ({ ...f, i })).filter(f => Math.abs(f.monto - Number(monto())) < 0.005).slice(0, 2), c = cuenta();
  return `<button type="button" class="gx-atras" data-gx="volver" aria-label="Cambiar el monto">${ATRAS}<b>${dinero(Number(monto()))}</b><small>${[c && c.nombre, dia(), ...extra()].filter(Boolean).map(E).join(", ")}</small></button>` +
    (s.length ? `<p class="gx-eti">Por el monto, parece</p>${s.map(f => `<button type="button" class="gx-t ancho gx-sug" data-gx="parece" data-v="${f.i}">${ico(f.categoria)}<b>${E(f.nota)}</b></button>`).join("")}` : "") +
    cats(true).replace("¿En qué?", "¿En qué? Al tocarla se guarda") + '<p class="gx-err" role="alert"></p>';
};

// ---------- Dibujar ----------
const ancho = () => { const i = $("gx-monto"); if (i) { i.style.width = `${Math.max(4, (i.value || "0.00").length) * .6 + .1}em`; i.parentNode.classList.toggle("vacio", !i.value); } };
const ligero = () => { // lo que cambia al escribir: no toca los campos, así el teclado no se cierra
  const b = q('[data-gx="ok"]', gx), f = Nav.faltaHoja(); if (b) { b.textContent = $("hoja-continuar").textContent; b.classList.toggle("falta", !!f); }
  gx.querySelectorAll('[data-gx="cat"]').forEach(x => x.setAttribute("aria-pressed", x.dataset.v === Nav.categoriaHoja));
  const n = q(".gx-datos + .gx-nota, .gx-caja + .gx-nota", gx), d = $("cu-hoja-dice"), c = cuenta(); if (n) { const ojo = d && d.classList.contains("cu-ojo"); n.classList.toggle("ojo", !!ojo); n.innerHTML = c && (ojo || c.tipo === "credito") ? d.innerHTML.replace("Aquí", `En ${E(c.nombre)}`) : ""; }
  const e = q(".gx-err", gx); if (e) e.textContent = error; const mo = q(".gx-monto", gx); if (mo) mo.classList.toggle("largo", monto().length > 8); ancho();
};
const pinta = () => {
  const on = Nav.tipoHoja() === "gasto"; $("hoja-registrar").classList.toggle("gx", on); gx.hidden = !on; if (!on) return;
  cu.innerHTML = Nav.editando ? editar() : nuevo(); ligero();
};
const cambia = (f = () => {}) => { error = ""; f(); Suave.cambia(q(".hoja-caja"), pinta); };
const entra = d => { if (!Suave.quieto()) cu.animate([{ transform: `translateX(${d * 48}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: Suave.CURVA }); };
const limpia = () => { abre = null; paso = 1; todas = false; error = ""; };
const guarda = () => { const f = Nav.faltaHoja(); if (f) { const m = q(".gx-monto", gx), i = $("gx-monto"); error = f + "."; ligero(); if (/monto/i.test(f)) { if (m) { m.classList.remove("falta"); void m.offsetWidth; m.classList.add("falta"); } if (i) i.focus({ preventScroll: true }); } return; } Nav.guardarHoja(); if (!$("hoja").hidden) { error = $("hoja-error").textContent; ligero(); } };

const HACE = {
  abre: v => cambia(() => { abre = abre === v ? null : v; }),
  cuenta: v => cambia(() => { C._elegida = v; C.enHoja(); abre = null; Nav.textoBotonHoja(); }),
  dia: v => cambia(() => { Nav.ponerFechaHoja(v); Nav.textoBotonHoja(); if (v !== "otro") abre = null; }),
  proceso: () => cambia(() => { const p = $("hoja-proceso"); p.setAttribute("aria-pressed", p.getAttribute("aria-pressed") !== "true"); }),
  todas: () => cambia(() => { todas = !todas; }),
  cat: v => { error = ""; Nav.elegirCategoriaHoja(v, false); Nav.textoBotonHoja(); if (!Nav.editando) return guarda(); ligero(); },
  ok: guarda,
  num: v => { const d = monto().replace(/\D/g, ""); ponMonto(v === "b" ? d.slice(0, -1) : d + v); error = ""; $("gx-num").textContent = lindo(); q(".gx-monto", gx).classList.toggle("vacio", !monto()); const b = q(".gx-ok", gx); b.textContent = monto() ? "Seguir" : "Escribe el monto"; b.classList.toggle("falta", !monto()); ligero(); },
  seguir: () => { if (!monto()) { const m = q(".gx-monto", gx); m.classList.remove("falta"); void m.offsetWidth; m.classList.add("falta"); return; } cambia(() => { paso = 2; abre = null; }); entra(1); q(".hoja-caja").scrollTop = 0; },
  volver: () => { cambia(() => { paso = 1; }); entra(-1); },
  parece: v => { const f = repite()[v]; if (!$("hoja-nota").value.trim()) $("hoja-nota").value = f.nota; Nav.elegirCategoriaHoja(f.categoria, false); Nav.textoBotonHoja(); guarda(); }
};
gx.addEventListener("click", e => { e.stopPropagation(); if ($("hoja").hidden) return; /* ya se guardó: un segundo toque no lo guarda otra vez */ const b = e.target.closest("[data-gx]"); if (b) HACE[b.dataset.gx](b.dataset.v); });
gx.addEventListener("mousedown", e => { if (e.target.closest("button") && gx.contains(document.activeElement) && document.activeElement.matches("input")) e.preventDefault(); });
gx.addEventListener("input", e => { const i = e.target; error = "";
  if (i.id === "gx-monto") { ponMonto(i.value); }
  if (i.id === "gx-nota") { $("hoja-nota").value = i.value; Nav.sugerirCategoriaHoja(); }
  if (i.id === "gx-efectivo") { $("hoja-efectivo").value = i.value; Nav.textoBotonHoja(); }
  if (i.id === "gx-fecha") { $("hoja-fecha-otro").value = i.value; Nav.textoBotonHoja(); }
  ligero(); });
gx.addEventListener("change", e => { if (["gx-nota", "gx-efectivo", "gx-fecha"].includes(e.target.id) && paso === 1) { const s = q(`[data-v="${e.target.id === "gx-fecha" ? "dia" : "mas"}"] span`, gx); if (s) s.textContent = e.target.id === "gx-fecha" ? dia() : extra().join(", ") || "Nota"; } });
gx.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); e.target.blur(); } });
document.addEventListener("keydown", e => { if (paso === 1 && !abre && !Nav.editando && !gx.hidden && !$("hoja-registrar").hidden && !$("hoja").hidden && !e.target.matches("input")) { if (/^\d$/.test(e.key)) HACE.num(e.key); else if (e.key === "Backspace") HACE.num("b"); else if (e.key === "Enter" && !e.target.closest("button")) HACE.seguir(); } });
// Después de quien abre: así entra también lo que ya trae puesto ("Anotar interés o cargo")
C.tras(Nav, "abrirHoja", cual => { if (cual === "registrar") { limpia(); pinta(); queueMicrotask(pinta); } });
C.tras(Nav, "editarMovimiento", pinta);
}
