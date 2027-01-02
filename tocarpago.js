/*
 * TOCAR UN PAGO en "Lo que viene": abre una ventana con todo lo que se puede hacer con él.
 * Un gasto planeado se paga, se cambia de día (viendo qué días alcanza), se salta una vez o se edita. Todo se puede deshacer.
 * Los demás pagos (renta, luz, metas, aportes) muestran ahí las mismas acciones que ya tenían.
 * Al mover una vez que se repite, la vez vieja queda "saltada" (movidaA = día nuevo) y se agrega otra "movida". Planeados.materializar las respeta.
 */
{
const q = (s, r = document) => r.querySelector(s), dC = f => Futuro.diaCorto(f), cuando = f => Avisos.cuando(f);
const plan = id => Almacen.leerPlaneados().find(g => g.id === id);
const fijar = (id, cambio) => { Almacen.guardarPlaneado({ id, ...cambio }); Planeados.alCambiar(); Vencimientos.mostrar(); };
const avisa = (t, id, antes) => Pantalla.aviso(t, 7000, { texto: "Deshacer", fn: () => { fijar(id, antes); Pantalla.aviso("Listo, quedó como antes"); } });
const ACC = { paga: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', mueve: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M9 15h6M13 13l2 2-2 2"/>', salta: '<path d="M5 6l8 6-8 6zM18 6v12"/>', edita: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', vuelve: '<path d="M4 9h10a5 5 0 0 1 0 10h-3"/><path d="M8 5 4 9l4 4"/>', factura: Avisos.ICO.factura, ver: '<path d="M9 6l6 6-6 6"/>' };
const fecha = f => f < hoy() ? `Tocaba el ${dC(f)}. ¿Lo hiciste?` : cuando(f);
const op = (k, t, s, d) => `<button type="button" class="vn-op" ${d}><span class="vn-ico">${Piel.ic(ACC[k])}</span><span class="vn-txt"><b>${t}</b>${s ? `<small>${s}</small>` : ""}</span></button>`;
let P = null; // { g, i, parte, li }
const proxDe = (g, i) => (g.elegido || []).map((p, k) => ({ ...p, k })).filter(p => p.k !== i && Planeados.activa(g, p.k) && p.fecha > g.elegido[i].fecha).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
const yaAnotado = (g, p) => { // un gasto reciente que parece ser este mismo pago y no está unido a ninguno
  const u = (g.elegido || []).map((x, k) => x.fecha < p.fecha && Planeados.parteComprada(g, k) ? x.fecha : "").sort().pop() || "", d = [Jornadas.sumarDias(hoy(), -9), u].sort().pop(), n = g.nombre.toLowerCase().slice(0, 4);
  return Almacen.leerMovimientos().filter(m => m.tipo === "gasto" && !m.borrado && !m.planeadoId && !m.vencimiento && m.fecha >= d && Math.abs(m.monto - p.monto) < .01 && (m.nota || "").toLowerCase().includes(n)).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]; };
const abre = (t, html) => { const e = $("hoja-explica"); if (!$("hoja").hidden && !e.hidden) Suave.cambia(q("#hoja .hoja-caja"), () => { e.innerHTML = html; $("hoja-titulo-barra").textContent = t; q("#hoja .hoja-caja").scrollTop = 0; }); else { e.innerHTML = html; delete e.dataset.cu; Nav.abrirHoja("explica", t); } };
const cab = (monto, sub) => `<div class="vn-pago"><b>${typeof monto === "string" ? monto : dinero(monto)}</b><p>${sub}</p></div>`;

const pagoDe = (g, i) => Almacen.leerMovimientos().find(m => !m.borrado && m.planeadoId === g.id && m.planeadoParte === i);
const verPlan = () => {
  const g = plan(P.g), p = g.elegido[P.i], rep = Planeados.repetido(g), sig = rep && proxDe(g, P.i), hecho = pagoDe(g, P.i), y = !p.saltada && !hecho && yaAnotado(g, p), de = g.elegido.findIndex(x => x.movidaA === p.fecha && x.saltada);
  if (hecho) return abre(g.nombre, cab(hecho.monto, `Pagado el ${dC(hecho.fecha)}.${sig ? ` El próximo es el ${dC(sig.fecha)}.` : ""}`) + `<div class="vn-g">${op("vuelve", "Ese no era el pago", "Vuelve a quedar pendiente. El gasto sigue anotado", "data-vn-p=suelta")}${op("edita", "Editar", "Nombre, monto y cada cuándo", "data-vn-p=edita")}</div>`);
  if (p.saltada) return abre(g.nombre, cab(p.monto, `Saltaste el ${dC(p.fecha)}.${sig ? ` Vuelve el ${dC(sig.fecha)}.` : ""}`) + `<div class="vn-g">${op("vuelve", "Recuperarlo", `Vuelve a contar el ${dC(p.fecha)}`, "data-vn-p=recupera")}${op("edita", "Editar", "Nombre, monto y cada cuándo", "data-vn-p=edita")}</div>`);
  const paso = p.fecha < hoy(); // v156: ya pasó y no dijiste si lo hiciste. Sigue contando hasta que contestes
  abre(g.nombre, cab(p.monto, `${fecha(p.fecha)}${paso ? "" : rep ? `, cada ${g.repite.cada}` : ""}`) +
    (y ? `<div class="vn-es"><p><b>¿Ya es este?</b>Anotaste ${escapar(y.nota || g.nombre)}, ${dinero(y.monto)}, ${Jornadas.diasEntre(hoy(), y.fecha) === -1 ? "ayer" : "el " + dC(y.fecha)}.</p><button type="button" class="vn-b lleno" data-vn-p="une" data-m="${y.id}">Sí, es este</button><small>No se anota otra vez.</small></div>` : "") +
    `<div class="vn-g">${op("paga", paso ? "Sí, ya lo pagué" : "Ya lo pagué", "Se anota como gasto", "data-vn-p=paga")}${op("mueve", paso ? "Todavía no, otro día" : "Cambiar el día", "Ves qué días te alcanza", "data-vn-p=mueve")}${p.movida && de >= 0 ? op("vuelve", `Volver al ${dC(g.elegido[de].fecha)}`, "El día que tenía antes", "data-vn-p=regresa") : ""}${rep && (sig || paso) ? op("salta", paso ? "No lo voy a hacer" : "Saltar esta vez", sig ? `Vuelve el ${dC(sig.fecha)}` : "Era la última vez", "data-vn-p=salta") : ""}${op("edita", "Editar", rep ? "Nombre, monto y cada cuándo" : "Nombre, monto y fecha", "data-vn-p=edita")}</div>`);
};
// ¿Alcanza si se paga ese día? Mira el saldo desde ese día hasta el siguiente cheque
const alcanza = (pr, f0, m, d) => { const s = pr.cheques.find(c => c > d) || pr.hasta; const l = Object.keys(pr.porDia).filter(x => x >= d && (x < s || x === d)); return !l.length ? null : Math.min(...l.map(x => pr.porDia[x].saldoFin + (x >= f0 ? m : 0) - m)) >= -.005; };
const verMover = () => {
  const g = plan(P.g), p = g.elegido[P.i], rep = Planeados.repetido(g), sig = rep && proxDe(g, P.i), pr = Proyeccion.calcular({}), fin = sig ? Jornadas.sumarDias(sig.fecha, -1) : Jornadas.sumarDias(hoy(), 27), dias = [];
  for (let d = hoy(); d <= fin && dias.length < 35; d = Jornadas.sumarDias(d, 1)) dias.push(d);
  const hueco = (Jornadas.aFecha(dias[0]).getDay() + 6) % 7, s = P.dia, ok = s && alcanza(pr, p.fecha, p.monto, s), dist = s && sig && Jornadas.diasEntre(s, sig.fecha), si = ok === false && dias.find(d => d !== p.fecha && (d > s) && alcanza(pr, p.fecha, p.monto, d));
  abre("Cambiar el día", `<p class="vn-int">${escapar(g.nombre)}, ${dinero(p.monto)}. ${p.fecha < hoy() ? "Tocaba" : "Ahora está para"} ${cuando(p.fecha) === "Hoy" || cuando(p.fecha) === "Mañana" ? cuando(p.fecha).toLowerCase() : "el " + dC(p.fecha)}.</p>
    <div class="vn-cal"><div class="vn-sem">${["L", "M", "M", "J", "V", "S", "D"].map(x => `<span>${x}</span>`).join("")}</div><div class="vn-dias">${"<i></i>".repeat(hueco)}${dias.map(d => { const a = alcanza(pr, p.fecha, p.monto, d), es = d === p.fecha; return `<button type="button" class="${a === false ? "no" : a ? "si" : ""}${es ? " era" : ""}" data-vn-dia="${d}" aria-pressed="${d === s}" ${es ? "disabled" : ""} aria-label="${dC(d)}${es ? ", el día que tiene" : a === false ? ", no alcanza" : ", alcanza"}"><b>${Number(d.slice(8))}</b><small>${es ? "ahora" : d.slice(8) === "01" || d === dias[0] ? dC(d).split(" ").pop() : ""}</small></button>`; }).join("")}</div>
    <p class="vn-ley"><span class="si">Alcanza</span><span class="no">No alcanza</span></p></div>
    ${rep ? `<h3 class="vn-h">¿Y las que siguen?</h3><div class="vn-dos"><button type="button" data-vn-todas="" aria-pressed="${!P.todas}"><b>Solo esta vez</b><small>La otra sigue el ${sig ? dC(sig.fecha) : "día de siempre"}</small></button><button type="button" data-vn-todas="1" aria-pressed="${!!P.todas}"><b>Cambiar todas</b><small>${s ? `Cada ${g.repite.cada} desde el ${dC(s)}` : "Cuentan desde el nuevo día"}</small></button></div>` : ""}
    <p class="vn-av2${s && ok === false ? " mal" : ""}" role="status">${!s ? "Toca el día que quieras." : ok === false ? si ? `Ese día no te alcanza. El primero que sí es el ${dC(si)}.` : "Ese día no te alcanza, ni los que siguen antes del próximo." : !P.todas && dist && dist <= 2 ? `Te quedarían dos muy juntos: ${dC(s)} y ${dC(sig.fecha)}.` : "Ese día te alcanza."}</p>
    <div class="vn-pie">${si ? `<button type="button" class="vn-b" data-vn-p="guarda">Mover igual</button><button type="button" class="vn-b lleno" data-vn-dia="${si}">Usar el ${dC(si)}</button>` : `<button type="button" class="vn-b" data-vn-p="atras">Atrás</button><button type="button" class="vn-b lleno" data-vn-p="guarda" ${s ? "" : "disabled"}>${s ? ok === false ? "Mover igual" : `Mover al ${dC(s)}` : "Mover"}</button>`}</div>`);
};
const clon = x => JSON.parse(JSON.stringify(x));
const hace = { // cada acción guarda cómo estaba, para poder deshacerla
  paga() { const f = Vencimientos._filas.find(f => f.p.accion.planeadoId === P.g && f.p.accion.parte === P.i); Nav.cerrarHoja(); if (f) Vencimientos.pagar(f.p.clave); },
  mueve() { P.dia = ""; P.todas = false; verMover(); }, atras() { verPlan(); },
  edita() { const g = plan(P.g); Nav.cerrarHoja(); Planeados.abrirFormulario(g); },
  salta() { const g = plan(P.g), e = clon(g.elegido), antes = clon(g.elegido), s = proxDe(g, P.i); e[P.i].saltada = true; Nav.cerrarHoja(); fijar(g.id, { elegido: e }); avisa(`${g.nombre}: saltado.${s ? ` Vuelve el ${dC(s.fecha)}` : ""}`, g.id, { elegido: antes }); },
  recupera() { const g = plan(P.g), e = clon(g.elegido), antes = clon(e); delete e[P.i].saltada; Nav.cerrarHoja(); fijar(g.id, { elegido: e }); avisa(`${g.nombre}: vuelve a contar el ${dC(e[P.i].fecha)}`, g.id, { elegido: antes }); },
  regresa() { const g = plan(P.g), antes = clon(g.elegido), e = clon(antes), k = e.findIndex(x => x.movidaA === e[P.i].fecha && x.saltada); delete e[k].saltada; delete e[k].movidaA; e[P.i].retirada = true; Nav.cerrarHoja(); fijar(g.id, { elegido: e }); avisa(`${g.nombre}: volvió al ${dC(e[k].fecha)}`, g.id, { elegido: antes }); },
  suelta() { const g = plan(P.g), m = pagoDe(g, P.i), i = P.i; Nav.cerrarHoja(); const pon = x => { Almacen.actualizarMovimiento(m.id, x); Planeados.alCambiar(); window.dispatchEvent(new Event("movimientos-cambiaron")); }; pon({ planeadoId: undefined, planeadoParte: undefined }); Pantalla.aviso(`${g.nombre}: pendiente otra vez`, 7000, { texto: "Deshacer", fn: () => pon({ planeadoId: g.id, planeadoParte: i }) }); },
  une(b) { const g = plan(P.g), id = b.dataset.m; Nav.cerrarHoja(); const pon = x => { Almacen.actualizarMovimiento(id, x); Planeados.alCambiar(); window.dispatchEvent(new Event("movimientos-cambiaron")); }; pon({ planeadoId: g.id, planeadoParte: P.i }); Pantalla.aviso(`${g.nombre}: pagado. No se anotó otra vez`, 7000, { texto: "Deshacer", fn: () => pon({ planeadoId: undefined, planeadoParte: undefined }) }); },
  guarda() {
    const g = plan(P.g), antes = { elegido: clon(g.elegido), ...(g.repite ? { repite: clon(g.repite) } : { fechaLimite: g.fechaLimite }) }, e = clon(g.elegido), d = P.dia; Nav.cerrarHoja();
    if (!Planeados.repetido(g)) { e[P.i].fecha = d; fijar(g.id, { elegido: e, fechaLimite: d }); }
    else if (P.todas) { const r = { ...g.repite, desde: d }; if (e[P.i].movida) e[P.i].retirada = true; fijar(g.id, { repite: r, elegido: Planeados.materializar({ ...g, repite: r, elegido: e }) }); }
    else { e[P.i].saltada = true; e[P.i].movidaA = d; const k = e.findIndex(x => x.movida && x.fecha === d && x.retirada); k >= 0 ? delete e[k].retirada : e.push({ fecha: d, monto: e[P.i].monto, movida: true }); fijar(g.id, { elegido: e }); }
    avisa(`${g.nombre}: ${P.todas ? `cada ${g.repite.cada} desde el` : "ahora es el"} ${dC(d)}`, g.id, antes);
  }
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-vn-p]"), d = e.target.closest("[data-vn-dia]"), t = e.target.closest("[data-vn-todas]"), r = e.target.closest("[data-vn-real]");
  if (b) hace[b.dataset.vnP](b); if (d) { P.dia = d.dataset.vnDia; verMover(); } if (t) { P.todas = !!t.dataset.vnTodas; verMover(); }
  if (r) { const x = P.reales[+r.dataset.vnReal]; Nav.cerrarHoja(); setTimeout(() => x.click(), 60); }
});
// Los demás pagos (renta, luz, metas, aportes): las mismas acciones que ya tienen, en la misma ventana
const SUB = { "Ya lo pagué": ["paga", "Se anota como pagado"], "Cambiarlo o quitarlo": ["edita", "Abre esa deuda en Debo"], "Mover": ["mueve", "Ves qué días te alcanza"], "Llegó el recibo": ["factura", "Pones el monto y la fecha"], "Cambiar recibo": ["factura", "Corriges el monto o la fecha"], "Ya lo compré": ["paga", "Se anota como gasto"] };
$("proximos-pagos").addEventListener("click", e => {
  const li = e.target.closest("li.pago-fila"); if (!li || (e.target.closest("button") && e.isTrusted)) return; if (!e.isTrusted && e.target !== li) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (li.dataset.g) { P = { g: li.dataset.g, i: +li.dataset.i }; return verPlan(); }
  const bs = [...li.querySelectorAll(".pago-lado button")]; if (!bs.length) return; P = { reales: bs };
  const nom = q(".mov-tipo", li).cloneNode(true); nom.querySelectorAll("span").forEach(x => x.remove());
  const po = li.dataset.pos && Almacen.leerMovimientos().find(m => m.id === li.dataset.pos);
  const det = q(".mov-detalle", li).textContent.trim(), fijo = bs.some(b => b.dataset.recibo);
  abre(nom.textContent.trim().replace(/^Renta atrasada.*/, "Renta atrasada"), cab(q(".mov-monto", li).textContent, escapar(det)) + (po ? `<div class="vn-es"><p><b>¿Lo pagaste con este?</b>Anotaste ${escapar(po.nota || po.categoria)}, ${dinero(po.monto)}, el ${dC(po.fecha)}.</p><div class="vn-dos2"><button type="button" class="vn-b lleno" data-vn-esta="1" data-m="${escapar(po.id)}" data-c="${escapar(li.dataset.cl)}">Sí, es este</button><button type="button" class="vn-b" data-vn-esta="" data-m="${escapar(po.id)}" data-c="${escapar(li.dataset.cl)}">No, es otro gasto</button></div></div>` : "") + `<div class="vn-g">${bs.map((b, i) => { const t = b.textContent.trim(), s = SUB[t] || ["ver", ""]; return op(s[0], t === "Mover" ? "Cambiar el día" : t, s[1], `data-vn-real="${i}"`); }).join("")}${fijo ? op("edita", "Editar", "Nombre, monto y día de cada mes", `data-vn-fijo="${escapar(bs.find(b => b.dataset.recibo).dataset.recibo)}"`) : ""}</div>`);
}, true);
// v156 · "¿Lo pagaste con este?": une ese gasto a la factura, o deja dicho que no es (noEs) para no preguntar otra vez
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-vn-esta]"); if (!b) return;
  const { m: id, c: clave } = b.dataset, m = Almacen.leerMovimientos().find(x => x.id === id); Nav.cerrarHoja(); if (!m) return;
  const pon = x => { Almacen.actualizarMovimiento(id, x); Pantalla.actualizar(); avisarCambioMovimientos(); };
  const antes = { vencimiento: m.vencimiento, parcial: m.parcial, noEs: m.noEs };
  if (!b.dataset.vnEsta) { pon({ noEs: [...(m.noEs || []), clave] }); return Pantalla.aviso("Sigue pendiente", 7000, { texto: "Deshacer", fn: () => pon(antes) }); }
  const falta = await Vencimientos.faltaResto(clave, m.monto); pon({ vencimiento: clave, parcial: falta || undefined });
  Pantalla.aviso(falta ? "Anotado. Falta pagar el resto" : "Pagado. No se anotó otra vez", 7000, { texto: "Deshacer", fn: () => pon(antes) });
});
document.addEventListener("click", e => { const f = e.target.closest("[data-vn-fijo]"); if (f) { Nav.cerrarHoja(); Nav.ir("pagosfijos"); PagosFijos.abrirEditor(f.dataset.vnFijo); } });
$("proximos-pagos").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("li.pago-fila")) { e.preventDefault(); e.stopImmediatePropagation(); e.target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); } }, true);
// Marca las filas de sus planeados y deja a la vista lo que se saltó (si no, desaparece y no hay de dónde recuperarlo)
const mV = Vencimientos.mostrar; Vencimientos.mostrar = function () {
  mV.call(this); const ul = $("proximos-pagos"); if (q(".vacio", ul)) return;
  const lis = [...ul.querySelectorAll("li.pago-fila:not(.mt-fila)")];
  this._filas.forEach((f, k) => { const a = f.p.accion, li = lis[k]; if (!li) return; li.dataset.f = f.item.fecha; if (f.p.posible) { li.dataset.pos = f.p.posible; li.dataset.cl = f.p.clave; } if (a && a.planeadoId && !f.p.pagado) { li.dataset.g = a.planeadoId; li.dataset.i = a.parte; const m = q(".marca-planeado", li); if (m) m.remove(); const g = plan(a.planeadoId); if (g && Planeados.repetido(g) && f.item.fecha >= hoy()) q(".mov-detalle", li).append(`, cada ${g.repite.cada}`); } });
  const fin = Jornadas.sumarDias(hoy(), this.DIAS_ADELANTE);
  Almacen.leerPlaneados().filter(g => Planeados.repetido(g)).forEach(g => (g.elegido || []).forEach((p, i) => {
    const h = pagoDe(g, i); if ((!p.saltada && !h) || p.movidaA || p.retirada || p.fecha < hoy() || p.fecha > fin) return; const s = proxDe(g, i);
    const li = document.createElement("li"); li.className = "pago-fila px-ok vn-salt"; li.tabIndex = 0; li.setAttribute("role", "button"); li.dataset.g = g.id; li.dataset.i = i; li.dataset.f = p.fecha;
    li.innerHTML = `<span class="px-ico">${Piel.ic(h ? ACC.paga : ACC.salta)}</span><div class="mov-info"><div class="mov-tipo">${escapar(g.nombre)}</div><div class="mov-detalle">${h ? "Pagado" : "Saltado"}${s ? `. Vuelve el ${dC(s.fecha)}` : ""}</div></div><div class="pago-lado"><span class="mov-monto">${dineroCorto(p.monto)}</span><svg class="pago-flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></div>`;
    const d = lis.find(x => x.dataset.f > p.fecha); d ? ul.insertBefore(li, d) : ul.append(li);
  }));
};
if (Datos.actual) Vencimientos.mostrar();
}
