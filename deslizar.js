/*
 * DESLIZAR PARA CERRAR: en el teléfono, las ventanas que suben se cierran bajándolas desde cualquier punto. No hay botón "Cerrar"
 * (queda oculto para VoiceOver y teclado). Si se cierra con algo escrito, sale "Volver" y no se pierde.
 */
{
const q = (s, r = document) => r.querySelector(s);
// Si la lista está a la mitad, el dedo la mueve; estando arriba, baja la ventana. Lo que se desliza de lado no la toca.
const baja = (v, cierra) => {
  const c = q(".hoja-caja, .ventana-caja", v); let g = null;
  const arriba = e => { for (let x = e; x && x !== v; x = x.parentElement) if (x.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return false; return true; };
  c.addEventListener("touchstart", e => { if (innerWidth >= 900 || e.touches.length > 1) { g = null; return; } const t = e.touches[0]; g = { x: t.clientX, y: t.clientY, puede: arriba(e.target) && !e.target.closest('input[type="range"]'), v: [] }; }, { passive: true });
  c.addEventListener("touchmove", e => {
    if (!g || !g.puede) return; const t = e.touches[0], dy = t.clientY - g.y, dx = t.clientX - g.x;
    if (!g.va) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; if (dy <= 0 || Math.abs(dx) > dy || !e.cancelable) { g.puede = false; return; } g.va = true; g.y = t.clientY; c.style.transition = "none"; const a = document.activeElement; if (a && a.matches("input, textarea") && v.contains(a)) a.blur(); }
    e.preventDefault(); g.d = Math.max(0, t.clientY - g.y); g.v.push([e.timeStamp, t.clientY]); if (g.v.length > 5) g.v.shift(); c.style.transform = `translateY(${g.d}px)`;
  }, { passive: false });
  const fin = e => { if (!g) return; const x = g; g = null; if (!x.va) return; const a = x.v[0], z = x.v[x.v.length - 1], vel = (z[1] - a[1]) / Math.max(16, z[0] - a[0]); c.style.transition = c.style.transform = ""; if (e.type === "touchend" && (x.d > Math.min(96, c.offsetHeight * .3) && vel > -.1 || (x.d > 24 && vel > .35))) cierra(); };
  c.addEventListener("touchend", fin); c.addEventListener("touchcancel", fin);
};
// Cerrar sin querer no borra lo escrito: se puede volver
const vuelve = abre => Pantalla.aviso("No se guardó lo que escribiste", 8000, { texto: "Volver", fn: abre });
const cierraHoja = () => {
  const r = !$("hoja-registrar").hidden && ($("hoja-monto").value || $("hoja-nota").value), cu = !r && [...document.querySelectorAll("#hoja-explica input[type=text], #hoja-explica input:not([type])")].some(x => x.value !== x.defaultValue);
  if (!r && !cu) return Nav.cerrarHoja(true);
  const ed = Nav.editando, fo = Nav.fechaOriginal; Nav.cerrarHoja(); vuelve(() => { Nav.editando = ed; Nav.fechaOriginal = fo; $("hoja").hidden = false; Nav.bloquearFondo(); });
};
baja($("hoja"), cierraHoja);
$("hoja").addEventListener("click", e => { if (e.target.id === "hoja") { e.stopImmediatePropagation(); cierraHoja(); } }, true);
q(".hoja-barra").addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") e.stopImmediatePropagation(); }, true);
const foto = () => [...document.querySelectorAll("#form-campos :is(input, select, textarea)")].map(x => x.type === "checkbox" ? x.checked : x.value).join("|"); let ini = "";
new MutationObserver(() => { if (!$("ventana").hidden) setTimeout(() => ini = foto(), 50); }).observe($("ventana"), { attributes: true, attributeFilter: ["hidden"] });
baja($("ventana"), () => { const c = foto() !== ini, f = formularioAbierto; cerrarFormulario(); if (c) vuelve(() => { formularioAbierto = f; $("ventana").hidden = false; document.body.style.overflow = "hidden"; }); });
baja($("fu-dia"), () => $("fu-dia-cerrar").click());
document.querySelectorAll(".ventana").forEach(v => { const a = document.createElement("span"); a.className = "vn-asa"; a.setAttribute("aria-hidden", "true"); q(".ventana-caja", v).prepend(a); });
}
