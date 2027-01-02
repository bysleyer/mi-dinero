/* TU PERSONAJE: qué pose sale y qué dice. No hace cuentas: lee Proyeccion, Plan, Vencimientos, Consejero, Metas y Xp.
 * Orden: 1) lo bueno que acaba de pasar (10 minutos) 2) lo urgente 3) tu día (hasta mediodía) 4) cómo está tu dinero. */
const Poses = {
  MOMENTO: 10 * 60e3, BASTANTE: 100, // "bastante" = desde $100 libres (por confirmar con el dueño)
  // pose: nombre para leer
  TODAS: {
    "falta": "Te falta", "vencido": "Pago vencido", "justo": "Vas justo", "poco": "Puedes gastar poco", "bastante": "Puedes gastar bastante", "cobro": "Hoy cobras", "reloj": "Mañana vence algo", "renta": "Pagaste la renta", "abono": "Abonaste a una deuda", "libre-deuda": "Terminaste una deuda", "trabajo": "Día de trabajo", "descanso": "Día libre", "regla": "Rompiste una regla", "meta": "Cumpliste una meta", "racha": "7 días anotando"
  },
  limpio: t => String(t || "").replace(/\s*\(.*\)\s*$/, "").trim(),

  reciente(fecha) { return Date.now() - new Date(fecha).getTime() < this.MOMENTO; },
  racha() { // días seguidos anotando, contando hoy
    const g = Xp.leer().ganados; let n = 0;
    while (g["registro:" + Jornadas.sumarDias(hoy(), -n)]) n++;
    return n;
  },

  momento() {
    const nuevos = Almacen.leerMovimientos().filter(m => this.reciente(m.creado)).sort((a, b) => b.creado.localeCompare(a.creado));
    const meta = Almacen.leerPlaneados().find(g => Metas.esMeta(g) && this.reciente(g.modificado) && Metas.falta(g) < 0.005);
    if (meta) return ["meta", `¡Ya juntaste todo para ${meta.nombre}!`];
    const deuda = nuevos.find(m => m.tipo === "pagoDeuda");
    if (deuda && nombreTipo(deuda) === "Renta") {
      const mes = deuda.nota.replace(/^Renta de /, ""), c = Proyeccion.rentaMeses(hoy(), Jornadas.sumarDias(hoy(), 62)).find(x => Proyeccion.esPagoDeMes(deuda, x.fecha) && x.pendiente > 0.005);
      return ["renta", c ? `Pagaste ${dinero(deuda.monto)} de la renta de ${mes}. Faltan ${dinero(c.pendiente)}` : `Pagaste la renta de ${mes}`];
    }
    if (deuda) {
      const d = Datos.deudasDeAntes().find(x => x.id === deuda.deudaId), nombre = d ? d.nombre : "la deuda", debe = Datos.saldoReparto(deuda.deudaId);
      return debe < 0.005 ? ["libre-deuda", `¡Terminaste de pagar ${nombre}!`] : ["abono", `Abonaste ${dinero(deuda.monto)} a ${nombre}. Te quedan ${dinero(debe)}`];
    }
    if (nuevos.some(esCheque)) return ["cobro", "¡Ya cobraste!"];
    const roto = nuevos.find(m => (m.reglasFueraPlan || []).length); if (roto) return this.regla(roto);
    const n = nuevos.length ? this.racha() : 0;
    if (n && n % 7 === 0) return ["racha", `${n} días seguidos anotando`];
    return null;
  },
  regla(m) {
    const r = Vigilante.reglas().find(x => m.reglasFueraPlan.includes(x.id));
    return ["regla", `Me agarraron: te pasaste en ${r ? this.limpio(r.nombre).toLowerCase() : "una regla"}`];
  },

  actual(sem) {
    const ya = this.momento(); if (ya) return ya;
    const h = hoy(), man = Jornadas.sumarDias(h, 1);
    const debe = i => redondear(i.partes.filter(p => !p.pagado).reduce((s, p) => s + p.monto, 0));
    const vivos = (a, b) => Vencimientos.entre(a, b).filter(i => !i.alerta && !i.inmediato && debe(i) > 0.005);
    const venc = vivos(Vencimientos.desdeVencidos(h), Jornadas.sumarDias(h, -1)).filter(i => !i.planeado && !["recargo", "plandeuda"].includes(i.id))[0];
    if (venc && venc.partes.some(p => p.posible)) return ["vencido", `¿Ya pagaste ${this.limpio(venc.nombre)}? Toca ese pago en Lo que viene`];
    if (venc) return ["vencido", `Venció ${this.limpio(venc.nombre)} y no está pagado: ${dinero(debe(venc))}`];
    const motivo = Plan.motivoLibre(sem);
    if (Proyeccion.faltante(sem.pr) && !(sem.libre > 0.005)) return ["falta", motivo];
    const v = vivos(h, man)[0];
    if (v) return ["reloj", `${v.fecha === h ? "Hoy" : "Mañana"} vence ${this.limpio(v.nombre)}: ${dinero(debe(v))}`];
    const roto = Almacen.leerMovimientos().filter(m => m.fecha === h && (m.reglasFueraPlan || []).length).pop(); if (roto) return this.regla(roto);
    const plata = motivo; // el monto ya va arriba en el globo
    if ((sem.pr.porDia[h] || { lineas: [] }).lineas.some(l => l.tipo === "cheque" && !l.sinRegistrar)) return ["cobro", `¡Hoy cobras! ${plata}`];
    if (new Date().getHours() < 12) {
      const fin = [0, 6].includes(new Date().getDay()), trabaja = Almacen.leerJornadas().some(j => j.fecha === h) || (!fin && !Calendario.libreDe(h));
      return trabaja ? ["trabajo", `Día de trabajo. ${plata}`] : ["descanso", `Hoy no trabajas. ${plata}`];
    }
    if (sem.libre > 0.005) return [sem.libre >= this.BASTANTE ? "bastante" : "poco", sem.libre >= this.BASTANTE ? `¡Vas muy bien! ${plata}` : plata || "Te queda un poco para gastar"];
    return ["justo", motivo];
  },

  /* Las imágenes son privadas: NO van en este repositorio público. Se bajan del repositorio de datos (personaje/poses.json)
   * con la misma llave de Sincronizar y quedan solo en este aparato (IndexedDB). No van en los respaldos. Sin ellas, la app se ve igual pero sin personaje. */
  ARCHIVO: "personaje/poses.json", imagenes: {},
  img(p, alt = "") { const s = this.imagenes[p]; return s ? `<img class="px-yo" src="${s}" alt="${escapar(alt)}">` : ""; },

  _caja(modo, hacer) {
    return new Promise((ok, mal) => {
      const a = indexedDB.open("mi-dinero-personaje", 1);
      a.onupgradeneeded = () => a.result.createObjectStore("poses");
      a.onerror = () => mal(a.error);
      a.onsuccess = () => {
        const db = a.result, tr = db.transaction("poses", modo), r = hacer(tr.objectStore("poses"));
        tr.oncomplete = () => { db.close(); ok(r && r.result); };
        tr.onerror = tr.onabort = () => { db.close(); mal(tr.error); };
      };
    });
  },
  _poner(d) {
    // Solo imágenes webp en base64: nada más entra a la página
    this.imagenes = {};
    Object.keys(this.TODAS).forEach(p => { const x = d && d.poses && d.poses[p]; if (typeof x === "string" && /^[A-Za-z0-9+/]+=*$/.test(x)) this.imagenes[p] = "data:image/webp;base64," + x; });
    window.dispatchEvent(new Event("personaje-cambio"));
  },
  async cargar() { try { const d = await this._caja("readonly", s => s.get("poses")); if (d) this._poner(d); } catch (e) { /* sin IndexedDB: sin personaje */ } },

  // Después de sincronizar: la primera vez, y luego una vez al día por si cambiaron (con ETag, si no cambió no se baja nada)
  async bajar() {
    if (this._bajando || !Sync.activo() || Sync.soloVer()) return;
    this._bajando = true;
    try {
      const d = await this._caja("readonly", s => s.get("poses"));
      if (d && Date.now() - d.visto < 86400e3) return;
      const c = Sync.config(), h = { Authorization: `Bearer ${c.token}`, Accept: "application/vnd.github.raw+json" };
      if (d && d.etag) h["If-None-Match"] = d.etag;
      const r = await fetch(`https://api.github.com/repos/${c.repo}/contents/${this.ARCHIVO}`, { cache: "no-store", headers: h });
      if (r.status === 304 && d) { d.visto = Date.now(); await this._caja("readwrite", s => s.put(d, "poses")); return; }
      if (!r.ok) return;
      const j = await r.json(); if (!j || j.formato !== "mi-dinero-personaje" || !Sync.activo()) return; // se desconectó mientras bajaba
      const nuevo = { poses: j.poses, etag: r.headers.get("etag") || "", visto: Date.now() };
      await this._caja("readwrite", s => s.put(nuevo, "poses"));
      this._poner(nuevo);
    } catch (e) { /* sin internet: se intenta en la próxima sincronización */ } finally { this._bajando = false; }
  },
  async borrar() { this._poner(null); try { await this._caja("readwrite", s => s.delete("poses")); } catch (e) { /* nada que borrar */ } }
};
if (Datos.actual && !Sync.soloVer()) { Poses.cargar(); if (Sync.activo()) Poses.bajar(); }
