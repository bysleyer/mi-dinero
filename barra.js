// Menú de abajo: calcula de una vez dónde termina cada botón, y todo se mueve junto hasta ahí (ver barra.css)
const Barra = {
  antes: -1,
  pon() {
    const n = $("nav"), b = [...n.querySelectorAll(".nav-item:not(.nav-registrar):not(.solo-pc)")];
    if (innerWidth >= 900 || !n.offsetWidth) return;
    const chico = innerWidth <= 350, uno = chico ? 42 : 44, lado = chico ? 11 : 13, a = Math.max(0, b.findIndex(x => x.classList.contains("activo")));
    const w = b.map((x, i) => i === a ? lado * 2 + 28 + Math.ceil(x.querySelector(".nav-txt").offsetWidth) : uno), i = 4 + w.slice(0, a).reduce((s, x) => s + x, 0), t = w.reduce((s, x) => s + x, 8);
    if (this.antes >= 0 && a !== this.antes) n.classList.toggle("atras", a < this.antes);
    this.antes = a;
    b.forEach((x, k) => x.style.setProperty("--w", w[k] + "px"));
    n.style.setProperty("--barra", t + "px"); n.style.setProperty("--i", i + "px"); n.style.setProperty("--d", n.offsetWidth - i - w[a] + "px");
    if (!n.classList.contains("lista")) requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add("lista"))); // al abrir la app sale ya en su sitio
  },
  iniciar() {
    const n = $("nav"), g = document.createElement("span"); g.className = "nav-gota"; g.setAttribute("aria-hidden", "true"); n.prepend(g);
    const o = new MutationObserver(() => this.pon()); n.querySelectorAll(".nav-item").forEach(x => o.observe(x, { attributes: true, attributeFilter: ["class"] }));
    new ResizeObserver(() => this.pon()).observe(n); // al aparecer, girar o cambiar de tamaño
    this.pon();
  }
};
Barra.iniciar();
