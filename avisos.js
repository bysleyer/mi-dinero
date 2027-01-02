/*
 * AVISOS Y CAMPANA 🔔
 * Afuera (en el inicio) solo lo que tienes que saber sí o sí:
 *   el faltante más cercano · la renta si NO se cubre · pagos que vencen hoy o mañana ·
 *   acción legal del día 15 (3 días o menos) · sincronización rota.
 * Todo lo demás va a la campana. "Entendido" lo quita hasta que la situación cambie.
 * Los avisos de afuera no se pueden quitar mientras sigan pasando.
 */
const Avisos = {
  vistos() { return Almacen.leer("avisosVistos") || {}; },

  calcular() {
    const afuera = [], campana = [];
    const esc = Futuro.estado().escenario;
    const pr = Proyeccion.calcular({ chequeEscenario: Escenarios.config()[esc], horizonte: 92 });
    const hoyClave = hoy(), manana = Jornadas.sumarDias(hoyClave, 1);
    const dia = f => Jornadas.textoDia(f).toLowerCase();

    // 1) El faltante más cercano
    const f = Proyeccion.faltante(pr); this._pr = pr;
    const avisoFaltante = f ? { id: "faltante", clase: "rojo", cuenta: f, t: `Te faltan ${dinero(f.falta)}`, s: `${this.cuando(f.fecha)}, para ${this.la(f.cortos)}`, texto: Proyeccion.textoFaltante(f), porque: "faltante", acciones: [["¿Cómo lo cubro?", "cubrir"]] } : null;
    if (avisoFaltante) afuera.push(avisoFaltante);

    // 2) La renta del mes
    const r = Proyeccion.estadoRenta(pr);
    if (r && r.falta > 0.005) {
      if (!f || f.fecha !== r.fecha) afuera.push({ id: "renta", clase: "rojo", t: `Te faltan ${dinero(r.falta)} para la renta`, s: this.cuando(r.fecha),
        texto: `${r.nombre}: faltan ${dinero(r.falta)} para el ${dia(r.fecha)}${r.vence ? ` (${r.vence < hoyClave ? "venció" : "vence"} el ${Futuro.diaCorto(r.vence)})` : ""}.`,
        porque: "renta", acciones: [["¿Cómo lo cubro?", "cubrir"], ["Mover", "renta"]], clave: r.claveMov });
    } else if (r && !(r.vence < hoyClave && r.fecha === hoyClave)) campana.push({ id: "renta-ok", t: `${r.nombre}: ${dinero(r.monto)}`, s: `${this.cuando(r.fecha)}. Cubierta`, firma: `${r.fecha}|${r.monto}|${r.faltaDia}`,
      texto: `${r.nombre}: ${dinero(r.monto)} para el ${dia(r.fecha)} — queda cubierta` +
        (r.faltaDia > 0.005 ? `, pero ese día faltan ${dinero(r.faltaDia)} para ${Proyeccion.lista(r.cortosDia)}.` : "."), acciones: [["Ver en Futuro", "futuro"]] });
    const atr = Proyeccion.rentaAtrasada();
    const diaLegal = Calendario.diaDelMes("accionLegal", 15), vencida = Proyeccion.rentaVencida(); // vencida: con la del mes que no se pagó el día 1
    const faltan = Deudas.diasParaDia(diaLegal);
    if (atr > 0.005 && faltan > 7) campana.push({ id: "renta-atrasada", t: `Renta atrasada: ${dinero(atr)}`, s: "Aparte de la del mes", firma: String(atr), texto: `Renta atrasada (aparte de la del mes): ${dinero(atr)}. Se paga con lo que sobra o con un plan de pagos.`, acciones: [["Debo", "deudas"]] });

    // Acuerdos que "quedaron en responder" y pasó su fecha (bitácora de acuerdos)
    Acuerdos.vencidos().forEach(a => campana.push({ id: `acuerdo-${a.id}`, t: `${a.con} no ha respondido`, s: `Quedó en hacerlo el ${Acuerdos.dia(a.hasta)}`, firma: a.hasta, clave: a.deudaId,
      texto: `${a.con} quedó en responder el ${Acuerdos.dia(a.hasta)} y todavía no anotaste respuesta.` +
        (a.deudaId === Plan.ID_DEUDA_RENTA && atr > 0.005 ? " Lo del día 15 sigue en pie: insiste por escrito." : ""),
      acciones: [["Ver acuerdos", "acuerdos"]] }));

    // Del 1 al 5: ya está el cierre del mes anterior (una vez por mes; 2.5)
    try {
      const cm = Cierre.avisoPendiente();
      if (cm) campana.push({ id: `cierre-${cm}`, t: `Cierre de ${Cierre.nombreMes(cm).toLowerCase()}`, s: "Ya está listo", firma: cm, clave: cm, acciones: [["Ver el cierre", "cierre"]],
        texto: `Ya está tu cierre de ${Cierre.nombreMes(cm).toLowerCase()}: lo que entró, lo que salió y cómo cambió cada categoría.` });
    } catch (e) { /* un aviso nunca debe romper los demás */ }

    // v113 · Hace una semana o más que no comparas tu dinero con el banco (la última vez que lo contaste, o la última corrección)
    try {
      const rev = Almacen.leerRevision(), ini = Cuentas.hay() ? { momento: Cuentas.dinero().map(c => c.momento).sort().pop() } : Almacen.leerDineroInicial();
      const desde = [rev && rev.momento, ini && ini.momento].filter(Boolean).sort().pop() || null; // la más reciente: corregir una cuenta también es contarla
      if (desde) {
        const dias = Math.round((Jornadas.aFecha(hoyClave) - Jornadas.aFecha(String(desde).slice(0, 10))) / 86400000);
        if (dias >= 7) campana.push({ id: "cuadre", t: "Cuenta tu dinero", s: `Hace ${dias} días que no lo haces`, firma: String(desde).slice(0, 10), acciones: [["Cuadrar mi dinero", "cuadrar"]],
          texto: `Hace ${dias} días que no cuentas tu dinero contra el banco. Hazlo después de cobrar: así los gastos que faltan se encuentran a tiempo.` });
      }
    } catch (e) { /* un aviso nunca debe romper los demás */ }

    // Se acaba el préstamo semanal: ¿a dónde va ese dinero? (una sola vez; 1.4)
    try {
      const lb = Liberado.base(pr);
      if (Liberado.pendiente(lb)) campana.push({ id: `liberado-${lb.clave}`, t: "Termina tu préstamo semanal", s: `El ${Futuro.diaCorto(lb.fin)}. Decide a dónde van ${dineroCorto(lb.cuota)}`, firma: lb.clave,
        texto: `El préstamo semanal termina el ${Futuro.diaCorto(lb.fin)}. Desde el ${Futuro.diaCorto(lb.desde)} quedan ${dineroCorto(lb.cuota)} por semana: ¿a dónde van?`,
        acciones: [["Decidir", "liberado"]] });
    } catch (e) { /* un aviso nunca debe romper los demás */ }

    // 3) Pagos que vencen hoy o mañana sin pagar
    const vencen = Vencimientos.entre(hoyClave, manana).filter(i => !i.alerta && !(i.inmediato && !i.movido))
      .map(i => ({ fecha: i.fecha, nombre: i.nombre, monto: redondear(i.partes.filter(p => !p.pagado).reduce((x, p) => x + p.monto, 0)) }))
      .filter(v => v.monto > 0.005);
    // Si el faltante es de hoy o mañana, lo que vence ese día va en el mismo aviso (no dos veces)
    if (avisoFaltante && (f.fecha === hoyClave || f.fecha === manana)) {
      const delDia = vencen.filter(v => v.fecha === f.fecha);
      if (delDia.length) {
        avisoFaltante.texto = `${f.fecha === hoyClave ? "Hoy" : "Mañana"} vence ${delDia.map(v => `${v.nombre} ${dinero(v.monto)}`).join(", ")}` +
          ` y te faltan ${dinero(f.falta)} para ` +
          (f.cortos.length === delDia.length && f.cortos.every(c => delDia.some(v => v.nombre.replace(/\s*\(.*\)\s*$/, "").trim() === c))
            ? (delDia.length > 1 ? "pagarlas." : "pagarla.") : `${Proyeccion.lista(f.cortos)}.`) +
          (f.rentaCubierta ? ` (La ${f.rentaNombre.charAt(0).toLowerCase() + f.rentaNombre.slice(1)} sí se cubre.)` : "");
        avisoFaltante.acciones.push(["Ver próximos pagos", "pagos"]);
        delDia.forEach(v => vencen.splice(vencen.indexOf(v), 1));
      }
    }
    if (vencen.length) afuera.push({ id: "vencen", clase: "rojo", t: vencen.length > 1 ? `Vencen ${vencen.length} pagos` : `Vence ${vencen[0].nombre}`,
      s: vencen.length > 1 ? vencen.map(v => v.nombre).join(", ") : `${this.cuando(vencen[0].fecha)}, ${dinero(vencen[0].monto)}`,
      texto: "Vence " + ["hoy", "mañana"].map((cuando, k) => {
        const l = vencen.filter(v => v.fecha === (k ? manana : hoyClave));
        return l.length ? `${cuando}: ${l.map(v => `${v.nombre} ${dinero(v.monto)}`).join(", ")}` : "";
      }).filter(Boolean).join("; ") + ".", acciones: [["Ver próximos pagos", "pagos"]] });

    // 3a) Lo que venció hace poco y sigue sin pagarse: la cuenta lo cuenta como pago de hoy (Proyeccion)
    const vencidos = Vencimientos.entre(Vencimientos.desdeVencidos(hoyClave), Jornadas.sumarDias(hoyClave, -1))
      .filter(i => !i.alerta && !i.inmediato && !i.planeado && i.id !== "recargo")
      .map(i => ({ nombre: i.nombre.replace(/\s*\(.*\)\s*$/, "").trim(), dias: -Vencimientos.diasHasta(i.fecha),
                   monto: redondear(i.partes.filter(p => !p.pagado).reduce((x, p) => x + p.monto, 0)), clave: i.claveMov, id: i.id, posible: i.partes.some(p => p.posible) }))
      .filter(v => v.monto > 0.005);
    if (vencidos.length) afuera.push({ id: "vencidos", clase: "rojo", t: vencidos.length > 1 ? `${vencidos.length} pagos vencidos` : vencidos[0].posible ? `¿Ya pagaste ${vencidos[0].nombre}?` : `${vencidos[0].nombre} está sin pagar`,
      s: vencidos.length > 1 ? vencidos.map(v => v.nombre).join(", ") : `${dinero(vencidos[0].monto)}, venció hace ${vencidos[0].dias} ${vencidos[0].dias === 1 ? "día" : "días"}`, firma: vencidos.map(v => `${v.clave}|${v.monto}`).join(","),
      texto: "Venció y no está pagado: " + vencidos.map(v => `${v.nombre} ${dinero(v.monto)} (hace ${v.dias} ${v.dias === 1 ? "día" : "días"})`).join(", ") +
        ". La cuenta ya lo cuenta como pago de hoy. Págalo, o muévelo si ya acordaste otra fecha.",
      clave: vencidos.length === 1 ? vencidos[0].clave : null,
      acciones: [["Ver próximos pagos", "pagos"], ...(vencidos.length === 1 && Vencimientos.MOVIBLES.includes(vencidos[0].id) ? [["Mover", "mover"]] : [])] });

    // 3b) Pagos fijos que agregué (esenciales y suscripciones): si en su fecha no alcanza, qué hacer a tiempo
    const ids = Almacen.leerPagosPropios().map(p => p.id);
    if (ids.length) {
      Vencimientos.entre(hoyClave, Jornadas.sumarDias(hoyClave, 30)).filter(i => ids.includes(i.id) && i.partes.some(p => !p.pagado)).forEach(i => {
        if (i.movido || !Mover.noAlcanza(i)) return; // los movidos ya tienen su propio aviso
        const pend = redondear(i.partes.filter(p => !p.pagado).reduce((x, p) => x + p.monto, 0));
        const dias = Vencimientos.diasHasta(i.fecha);
        const sub = Almacen.leerPagosPropios().find(p => p.id === i.id).grupo === "suscripcion";
        const cheques = pr.cheques.filter(c => c >= hoyClave && c <= i.fecha).length;
        const guarda = cheques > 1 ? ` Aparta ${dinero(redondear(pend / cheques))} de cada uno de tus próximos ${cheques} cheques,` : "";
        const a = { id: `pf-falta-${i.claveMov}`, t: `No alcanza para ${i.nombre}`, s: `${dinero(pend)}, vence el ${Futuro.diaCorto(i.fecha)}`, firma: `${pend}|${i.fecha}`, clase: dias <= 3 ? "rojo" : "amarillo",
          texto: `${i.nombre} (${dinero(pend)}) vence el ${dia(i.fecha)} y ese día no alcanza.${guarda}${guarda ? " o" : ""} muévelo o divídelo${sub ? ", o pausa la suscripción" : ""}.`
            .replace("alcanza. muévelo", "alcanza. Muévelo"),
          acciones: [["Mover o dividir", "mover"], ...(sub ? [["Pausar", "pausar"]] : [])], clave: i.claveMov };
        (dias <= 3 ? afuera : campana).push(a);
      });
    }

    // 4) Acción legal del día 15 (ya dice cuánto es la renta atrasada)
    if (vencida > 0.005 && faltan <= 7) {
      const cuando = faltan === 0 ? "hoy" : faltan === 1 ? "mañana" : `en ${faltan} días`;
      const a = { id: "dia15", t: `Renta atrasada: ${dinero(vencida)}`, s: `Día ${diaLegal}, ${cuando}: posible acción legal`, firma: `${faltan}|${vencida}`, clase: faltan <= 3 ? "rojo" : "amarillo", gravedad: 0,
        negrita: `Día ${diaLegal}, ${cuando}:`,
        texto: `Día ${diaLegal}, ${cuando}: puede haber acción legal. Debes ${dineroCorto(vencida)} de renta atrasada. Pide un acuerdo de pago por escrito y guarda tus comprobantes.`,
        acciones: [["Debo", "deudas"]] };
      (faltan <= 3 ? afuera : campana).push(a);
    }

    // 5) Sincronización
    const sc = typeof Sync !== "undefined" && Sync.activo() ? Sync.config() : null;
    if (sc && sc.error) {
      const leve = /^Sin internet|No se pudo conectar con GitHub|otro aparato estaba guardando/.test(sc.estado || "");
      (leve ? campana : afuera).push({ id: "sync", t: "No se pudo sincronizar", s: sc.estado, firma: sc.estado, clase: "amarillo", texto: `Sincronizar: ${sc.estado}`, acciones: [["Ir a Respaldo", "respaldo"]] });
    }

    // ---------- Solo en la campana ----------
    const d = new Date().getDay();
    if (d >= 1 && d <= 5 && !Almacen.leerMovimientos().some(m => m.fecha === hoyClave))
      campana.push({ id: "hoy", t: "Hoy no has anotado nada", s: "", firma: hoyClave, texto: "Hoy no has anotado nada.", acciones: [["Anotar", "registrar"]] });
    // Cargos que parecen repetirse cada mes y no están en Pagos fijos (máximo 2 a la vez; "Entendido" lo quita hasta que cambie)
    try {
      Patrones.repetidos().slice(0, 2).forEach(x => campana.push({ id: `repetido-${x.clave}`, t: `¿${x.nota} es un pago fijo?`, s: `${dinero(x.monto)} al mes, cerca del ${x.dia}`, largo: "Si lo agregas, la app lo cuenta cada mes.", firma: `${x.monto}|${x.dia}`, clave: x.clave,
        texto: `Parece que pagas ${x.nota} cada mes (unos ${dinero(x.monto)}, hacia el día ${x.dia}). ¿Lo agrego a Pagos fijos?`,
        acciones: [["Sí, es una suscripción", "pf-suscripcion"], ["Sí, es esencial", "pf-esencial"]] }));
    } catch (e) { /* sin esta sugerencia */ }
    // Facturas que ya se generaron y no has anotado (monto y vencimiento exactos), y cambios de precio que se acercan
    try {
      Recibos.pendientes().forEach(x => campana.push({ id: `factura-${x.id}-${x.mes}`, factura: x.nombre, firma: x.mes, clave: `${x.id}@${x.mes}`,
        texto: `Ya salió la factura de ${x.nombre} (se genera el día ${x.dia}). Anótala con su monto y su fecha de vencimiento para que los números sean exactos.`,
        acciones: [["Anotar factura", "recibo"]] }));
      Vencimientos.facturasDeDatos().filter(g => g.cambio && g.cambio.desde >= hoyClave && Jornadas.diasEntre(hoyClave, g.cambio.desde) <= 10).forEach(g =>
        campana.push({ id: `cambio-${g.id}-${g.cambio.desde}`, t: `${g.nombre} cambia a ${dinero(g.cambio.monto)}`, s: `Desde el ${Futuro.diaCorto(g.cambio.desde)}`, firma: `${g.cambio.monto}`,
          texto: `${g.nombre}: el ${Futuro.diaCorto(g.cambio.desde)} cambia a ${dinero(g.cambio.monto)} al mes${g.cambio.nota ? ` (${g.cambio.nota.toLowerCase()})` : ""}. Si puedes, llama antes para renovar el descuento.`,
          acciones: [["Ver pagos fijos", "pagosfijos"]] }));
    } catch (e) { /* un aviso nunca debe romper los demás */ }
    const sinFecha = Planeados.sinFecha();
    if (sinFecha) campana.push({ id: "sin-fecha", t: `${sinFecha} ${sinFecha === 1 ? "gasto" : "gastos"} sin fecha`, s: "En lo que planeaste", firma: String(sinFecha), texto: `Tienes ${sinFecha} ${sinFecha === 1 ? "gasto planeado" : "gastos planeados"} sin fecha.`, acciones: [["Ver", "planeados"]] });
    Datos.deudas().filter(x => x.venceInmediato && Datos.saldoDeuda(x.id) > 0.005 && !Almacen.leerPagosMovidos()[`${x.id}@inmediato`]).forEach(x =>
      campana.push({ id: `inm-${x.id}`, t: x.nombre, s: `${dinero(Datos.saldoDeuda(x.id))} pendientes`, firma: String(Datos.saldoDeuda(x.id)),
        texto: `${x.nombre}: ${dinero(Datos.saldoDeuda(x.id))} pendientes. ${x.id === "deudaInternet" ? "Ya hubo suspensión; " : ""}págalo cuando puedas.`, acciones: [["Ver próximos pagos", "pagos"]] }));
    Object.entries(Almacen.leerPagosMovidos()).filter(([, m]) => !m.acordado && !Vencimientos.mismaFecha(m) && (m.partes || []).some(p => p.fecha >= hoyClave)).forEach(([clave, m]) =>
      campana.push({ id: `acordar-${clave}`, t: `Falta acordar ${m.nombre || clave.split("@")[0]}`, s: `Movido al ${m.partes.map(p => Futuro.diaCorto(p.fecha)).join(" y ")}`, firma: JSON.stringify(m.partes), texto: `Falta acordar con la empresa: ${m.nombre || clave.split("@")[0]} (movido al ${m.partes.map(p => Futuro.diaCorto(p.fecha)).join(" y ")}).`,
        acciones: [["Abrir", "mover"]], clave }));
    const t = Transporte.resumen();
    if (t.porDia && t.hoy > t.porDia + 0.005) campana.push({ id: "transporte", t: `Transporte: ${dinero(t.hoy)} hoy`, s: `${dinero(redondear(t.hoy - t.porDia))} más que tu meta del día`, largo: `Tu meta es ${dinero(t.porDia)} al día.`, firma: `${hoyClave}|${t.hoy}`, texto: `Transporte: hoy llevas ${dinero(t.hoy)} (la meta del día es ${dinero(t.porDia)}).` });
    ["aviso-respaldo", "aviso-ejemplo", "aviso-datos-viejos"].forEach(id => {
      const b = $(id);
      if (b && !b.hidden) campana.push({ id, firma: b.textContent, texto: b.textContent, acciones: [["Ir a Respaldo", "respaldo"]] });
    });
    // v131 · Metas: llegó la fecha y no está completa
    try {
      Metas.vivas().filter(g => g.fechaLimite && g.fechaLimite <= hoyClave && Metas.falta(g) > 0.005).forEach(g =>
        campana.unshift({ id: `meta-${g.id}`, t: `Te faltan ${dinero(Metas.falta(g))} para ${g.nombre}`, s: g.fechaLimite === hoyClave ? "Hoy es el día" : "Ya llegó la fecha", clave: g.id, firma: `${g.fechaLimite}|${Metas.falta(g)}`, acciones: [["Decidir", "meta"]],
          texto: `${g.nombre}: ${g.fechaLimite === hoyClave ? "hoy es el día" : "ya llegó la fecha"} y te faltan ${dinero(Metas.falta(g))} de ${dinero(g.monto)}.` }));
    } catch (e) { /* un aviso nunca debe romper los demás */ }
    this.juntarRenta(afuera, campana, f, r, atr);
    // Lo más grave primero: el día 15 (acción legal), la renta que no se cubre, el faltante, lo que vence hoy o mañana…
    const peso = a => a.gravedad ?? { renta: 1, "renta-junto": 1, faltante: 2, vencen: 3, sync: 6 }[a.id] ?? (a.id.startsWith("pf-falta") ? 4 : 5);
    afuera.sort((x, y) => peso(x) - peso(y));
    [...afuera, ...campana].forEach(a => { if (!a.largo) a.largo = [a.texto, a.detalle].filter(Boolean).join(" "); }); // completo, antes de partirlo
    afuera.forEach(a => this.partir(a));
    return { afuera, campana };
  },

  // v131 · Todo lo de la renta en un solo aviso: la del mes, lo atrasado, lo que falta, la factura y el acuerdo.
  // Quedan aparte el del día 15 (acción legal) y el faltante cuando también es por otros pagos o por lo que vence hoy o mañana.
  juntarRenta(afuera, campana, f, r, atr) {
    const soloRenta = !!f && f.cortos.some(c => /^renta/i.test(c)) && f.cortos.every(c => /^(renta|transporte)/i.test(c));
    const es = a => ["renta", "renta-ok", "renta-atrasada"].includes(a.id) || /^(factura-renta-|acordar-renta@|acordar-deudaRenta@)/.test(a.id) ||
      (a.id === "faltante" && soloRenta && a.acciones.length === 1);
    const juntos = [...afuera, ...campana].filter(es);
    if (juntos.length < 2) return;
    const urgente = afuera.some(es), conFaltante = juntos.some(a => a.id === "faltante");
    const minuscula = t => t.charAt(0).toLowerCase() + t.slice(1);
    const deben = [];
    if (r) deben.push(`${r.nombre}: ${dinero(r.monto)} para el ${Futuro.diaCorto(r.fecha)}`);
    if (atr > 0.005) deben.push(r ? `${dinero(atr)} atrasados` : `Renta atrasada: ${dinero(atr)}`);
    const falta = conFaltante ? ` Te faltan ${dinero(f.falta)} el ${Futuro.diaCorto(f.fecha)} para ${Proyeccion.lista(f.cortos.map(minuscula))}.`
      : r && r.falta > 0.005 ? ` Te faltan ${dinero(r.falta)} para la del mes.` : r ? " La del mes queda cubierta." : "";
    const detalle = [];
    if (conFaltante && r && !(r.falta > 0.005) && f.rentaCubierta) detalle.push(`La ${minuscula(r.nombre)} sí se cubre; lo que falta es para ${Proyeccion.lista(f.cortos.map(minuscula))}.`);
    juntos.filter(a => /^(factura|acordar)-/.test(a.id)).forEach(a => detalle.push(a.texto));
    // Cada botón lleva la clave de su propio pago
    const acciones = [];
    juntos.forEach(a => (a.acciones || []).forEach(([t, acc]) => { if (!acciones.some(x => x[1] === acc)) acciones.push([t, acc, a.clave]); }));
    const faltaRenta = conFaltante ? f.falta : r && r.falta > 0.005 ? r.falta : 0;
    const uno = { id: "renta-junto", clase: urgente ? "rojo" : "", cuenta: conFaltante ? f : null,
      t: faltaRenta ? `Te faltan ${dinero(faltaRenta)} para la renta` : r ? `Renta: ${dinero(r.monto)}` : `Renta atrasada: ${dinero(atr)}`,
      s: conFaltante ? this.cuando(f.fecha) : r ? `${this.cuando(r.fecha)}.${faltaRenta ? "" : " Cubierta"}`.replace(/\.$/, "") : "", firma: juntos.map(a => `${a.id}:${a.firma || a.texto}`).join("|"),
      texto: `${deben.join(" y ")}.${falta}`, detalle: detalle.join(" "), porque: (juntos.find(a => a.porque) || {}).porque, acciones };
    [afuera, campana].forEach(l => { for (let i = l.length - 1; i >= 0; i--) if (es(l[i])) l.splice(i, 1); });
    (urgente ? afuera : campana).unshift(uno);
  },

  // B7 · Un aviso urgente cabe en 3 líneas: la frase principal se ve; el resto va plegado en "Ver más".
  // Nunca se pierde texto: principal + detalle = el texto de antes. No cambia cuándo sale cada aviso.
  MAX_PRINCIPAL: 95,
  partir(a) {
    const t = a.texto || "";
    if (a.detalle) return a; // ya viene partido (el de la renta)
    if (t.length <= this.MAX_PRINCIPAL) return a;
    // Fin de frase = signo + espacio (así "$1,655.09" no se corta)
    const trozos = t.split(/([.!?])\s+/), frases = [];
    for (let k = 0; k < trozos.length; k += 2) frases.push(trozos[k] + (trozos[k + 1] || ""));
    let principal = frases[0], i = 1;
    while (i < frases.length && (principal + " " + frases[i]).length <= this.MAX_PRINCIPAL) principal += " " + frases[i++];
    let detalle = frases.slice(i).join(" ");
    if (!detalle) { // una sola frase larga: se corta en el paréntesis, si lo hay ("… (la renta de diciembre sí se cubre).")
      const k = t.indexOf(" (", 30);
      if (k < 0) return a;
      principal = t.slice(0, k).replace(/[,;]$/, "") + ".";
      detalle = t.slice(k + 2).replace(/\)\.?$/, "").replace(/^./, c => c.toUpperCase()) + ".";
    }
    a.texto = principal; a.detalle = detalle;
    return a;
  },

  // ---------- La lista: una línea por aviso; lo demás sale al tocarlo ----------
  ICO: {
    alerta: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5M12 17v.1"/>', factura: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    cuenta: '<path d="M4 9.5 12 5l8 4.5"/><path d="M6 10v7M10 10v7M14 10v7M18 10v7M4 19.5h16"/>', repite: '<path d="M4 11a8 8 0 0 1 14-4l2 2M20 5v4h-4"/><path d="M20 13a8 8 0 0 1-14 4l-2-2M4 19v-4h4"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.1"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
  },
  GRUPOS: ["Urgente", "Por hacer", "Para que sepas"],
  PARA_SABER: /^(renta-junto|renta-ok|renta-atrasada|transporte|cierre-|cambio-)/,
  abierto: "", _verVistos: false,

  cuando(f) { const d = Jornadas.diasEntre(hoy(), f); return d === 0 ? "Hoy" : d === 1 ? "Mañana" : d === -1 ? "Ayer" : Futuro.diaCorto(f).replace(/^./, x => x.toUpperCase()); },
  la(nombres) { return (/^renta/i.test(nombres[0] || "") ? "la " : "") + Proyeccion.lista(nombres).replace(/^Renta/, "renta"); },
  botonLista(t, acc, clave, lleno) { return `<button type="button" class="vn-b${lleno ? " lleno" : ""}" data-av-accion="${acc}"${clave ? ` data-av-clave="${escapar(clave)}"` : ""}>${escapar(t)}</button>`; },

  // De dónde sale lo que falta: con cuánto llegas a ese día y qué se paga
  cuentaFalta(f) {
    const d = this._pr.porDia, fs = Object.keys(d).sort(), antes = fs[fs.indexOf(f.fecha) - 1], limpio = n => n.replace(/ \(.*/, "");
    const si = d[f.fecha].lineas.filter(x => x.monto < 0 && x.saldo >= -.005).map(x => limpio(x.nombre));
    const filas = d[f.fecha].lineas.filter(x => Math.abs(x.monto) > .005).map(x => [limpio(x.nombre).replace(/^Súper$/, "Súper de la semana").replace(/^Transporte$/, "Transporte de la semana"), x.monto]);
    return `<ul class="vn-cuenta"><li><span>Tendrás</span><b>${dinero(antes ? d[antes].saldoFin : this._pr.inicial)}</b></li>` +
      filas.map(([n, m]) => `<li><span>${escapar(n)}</span><b>${m < 0 ? "−" : "+"}${dinero(Math.abs(m))}</b></li>`).join("") +
      `<li class="tot"><span>Te faltan</span><b>${dinero(f.falta)}</b></li></ul>${si.length ? `<p>Sí alcanza para ${escapar(this.la(si))}.</p>` : ""}`;
  },

  // Cada renglón: id, grupo, ícono, título, subtítulo, lo que se ve al abrirlo y si ya lo vio. Las facturas van juntas en uno.
  renglones() {
    const vistos = this.vistos(), visto = a => vistos[a.id] === (a.firma || ""), l = [], fac = [];
    const botones = (a, con = a.acciones || []) => con.map(([t, acc, clave = a.clave], i) => this.botonLista(t, acc, clave, !i)).join("");
    (this._afuera || []).forEach(a => l.push({ id: a.id, g: 0, ico: "alerta", col: "mal", t: a.t || a.texto, s: a.s || "", html: a.cuenta ? this.cuentaFalta(a.cuenta) : "", largo: a.largo,
      b: botones(a, a.id === "faltante" ? a.acciones.slice(0, 1) : a.acciones) + (a.porque === "renta" ? this.botonLista("¿Por qué?", "porque-renta") : "") }));
    (this._campana || []).forEach(a => {
      if (a.factura) return fac.push({ n: a.factura.replace(/ \(.*/, ""), clave: a.clave, a, v: visto(a) });
      let con = a.acciones || [];
      if (a.id === "renta-junto") { // su factura va con las otras; se recuerda aparte si ya la vio
        const r = con.find(x => x[1] === "recibo"); con = con.filter(x => x[1] !== "recibo");
        if (r) { const fa = { id: "factura-renta", firma: r[2] }; fac.push({ n: "Renta", clave: r[2], a: fa, v: visto(fa) }); }
      }
      const partes = a.texto.split(/:\s|\.\s/);
      l.push({ id: a.id, a: [a], v: visto(a), g: this.PARA_SABER.test(a.id) ? 2 : 1, ico: a.id.startsWith("renta") ? "casa" : a.id === "transporte" ? "viaje" : a.id === "cuadre" ? "cuenta" : a.id.startsWith("repetido-") ? "repite" : a.clase ? "alerta" : "info",
        col: a.id === "transporte" || a.clase ? "aviso" : "", t: a.t || partes[0].replace(/\.$/, ""), s: a.s ?? partes.slice(1).join(". "), largo: a.largo, b: botones(a, con) });
    });
    [false, true].forEach(v => {
      const x = fac.filter(f => f.v === v); if (!x.length) return;
      const n = x.map(f => f.n);
      l.push({ id: "facturas" + v, v, g: 1, ico: "factura", a: x.map(f => f.a), t: x.length > 1 ? `Anota ${x.length} facturas` : `Anota la factura de ${n[0]}`, s: x.length > 1 ? Proyeccion.lista(n).replace(/^./, c => c.toUpperCase()) : "Ya salió",
        largo: `${x.length > 1 ? "Ya salieron" : "Ya salió"}. Con su monto y su fecha, los números quedan exactos.`,
        b: x.map(f => this.botonLista(x.length > 1 ? `Anotar ${f.n}` : "Anotar factura", "recibo", f.clave, x.length === 1)).join("") });
    });
    return l;
  },

  renglon(x) {
    const si = this.abierto === x.id, ico = { casa: Nav.ICONOS_CAT.Casa, viaje: Nav.ICONOS_CAT.Transporte }[x.ico] || this.ICO[x.ico];
    return `<div class="vn-av" data-id="${escapar(x.id)}"><button type="button" class="vn-cab" aria-expanded="${si}" data-vn-abre="${escapar(x.id)}"><span class="vn-ico ${x.col || ""}">${Piel.ic(ico)}</span><span class="vn-txt"><b>${escapar(x.t)}</b>${x.s ? `<small>${escapar(x.s)}</small>` : ""}</span>${this.FLECHA}</button>` +
      (si ? `<div class="vn-det">${x.html || (x.largo ? `<p>${escapar(x.largo)}</p>` : "")}<div class="vn-bs">${x.b || ""}${x.g ? `<button type="button" class="vn-b solo" data-vn-visto="${escapar(x.id)}">${x.v ? "Volver a mostrarlo" : "Ya lo vi, quitarlo"}</button>` : ""}</div></div>` : "") + `</div>`;
  },
  FLECHA: '<svg class="vn-fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',

  mostrar() {
    if (!document.body.classList.contains("con-nav")) return;
    const { afuera, campana } = this.calcular();
    this._campana = campana;
    this._afuera = afuera;
    // Todo aviso (urgente o nuevo) vive en la campana: el inicio ya no muestra ninguno
    // El número cuenta renglones, igual que la lista
    const n = this.renglones().filter(x => !x.v).length;
    ["campana-num", "nav-avisos-num", "nav-inicio-num"].forEach(i => { $(i).textContent = n; $(i).hidden = !n; });
    $("campana").setAttribute("aria-label", n ? `Avisos: ${n}` : "Avisos");
    // B6 · Número en el ícono de la app (los avisos urgentes). En el iPhone solo se actualiza cuando abres la app.
    try {
      if ("setAppBadge" in navigator) {
        const r = afuera.length ? navigator.setAppBadge(afuera.length) : navigator.clearAppBadge();
        if (r && r.catch) r.catch(() => {});
      }
    } catch (e) { /* un navegador sin esta función no debe fallar */ }
    if (!$("hoja").hidden && !$("hoja-avisos").hidden) this.mostrarCampana();
  },

  mostrarCampana() {
    const l = this._lista = this.renglones(), nuevos = l.filter(x => !x.v), vistos = l.filter(x => x.v);
    $("avisos-lista").innerHTML = (nuevos.length ? this.GRUPOS.map((t, g) => { const y = nuevos.filter(x => x.g === g); return y.length ? `<h3 class="vn-h">${t}</h3><div class="vn-g">${y.map(x => this.renglon(x)).join("")}</div>` : ""; }).join("")
        : `<div class="vn-vacio"><span class="vn-ico bien">${Piel.ic(this.ICO.ok)}</span><b>Todo al día</b><small>No tienes avisos nuevos.</small></div>`) +
      (vistos.length ? `<button type="button" class="vn-vistos" aria-expanded="${this._verVistos}" data-vn-vistos>Ya los viste (${vistos.length})${this.FLECHA}</button>${this._verVistos ? `<div class="vn-g">${vistos.map(x => this.renglon(x)).join("")}</div>` : ""}` : "");
  },

  abrirCampana() {
    this.mostrar();
    this.abierto = (this._afuera || []).length ? this._afuera[0].id : ""; this._verVistos = false; // lo urgente sale abierto
    Nav.abrirHoja("avisos");
    this.mostrarCampana();
  },

  // Abrir un renglón, quitarlo o ver los ya vistos
  tocar(e) {
    const a = e.target.closest("[data-vn-abre]"), v = e.target.closest("[data-vn-visto]"), vv = e.target.closest("[data-vn-vistos]");
    if (!a && !v && !vv) return;
    const foco = a && a.dataset.vnAbre;
    Suave.cambia(document.querySelector("#hoja .hoja-caja"), () => {
      if (a) this.abierto = this.abierto === foco ? "" : foco;
      if (vv) this._verVistos = !this._verVistos;
      if (v) {
        const x = this._lista.find(y => y.id === v.dataset.vnVisto), m = this.vistos();
        x.a.forEach(y => { if (x.v) delete m[y.id]; else m[y.id] = y.firma || ""; });
        Almacen.guardar("avisosVistos", m); this.abierto = "";
      }
      this.mostrar(); this.mostrarCampana();
    });
    if (foco) { const b = document.querySelector(`[data-vn-abre="${CSS.escape(foco)}"]`); if (b) b.focus({ preventScroll: true }); }
  },

  accion(acc, clave) {
    Nav.cerrarHoja();
    if (acc === "porque-faltante" || acc === "porque-renta") return Explica.abrir(acc.slice(7));
    if (acc === "pf-esencial" || acc === "pf-suscripcion") {
      const x = Patrones.repetidos().find(r => r.clave === clave);
      Nav.ir("pagosfijos");
      return PagosFijos.abrirEditor(null, acc.slice(3), x ? { nombre: x.nota, monto: x.monto, dia: x.dia } : undefined);
    }
    if (acc === "recibo" && clave) { const [id, mes] = clave.split("@"); Nav.ir("pagosfijos"); return PagosFijos.abrirRecibo(id, mes); }
    if (acc === "pagosfijos") return Nav.ir("pagosfijos");
    if (acc === "acuerdos" && clave) { Nav.ir("deudas"); return Acuerdos.abrir(clave); }
    if (acc === "cierre") { Cierre._pedido = clave || null; return Nav.ir("cierre"); }
    if (acc === "liberado") { Nav.ir("deudas"); return Liberado.abrir(); }
    if (acc === "cubrir") return Cubrir.abrir();
    if (acc === "futuro") return Nav.ir("futuro");
    if (acc === "deudas") return Nav.ir("deudas");
    if (acc === "meta") return Metas.abrir(clave, Nav.visible());
    if (acc === "planeados") return Nav.ir("planeados");
    if (acc === "pausar" && clave) { Nav.ir("pagosfijos"); return PagosFijos.abrirEditor(clave.split("@")[0]); }
    if (acc === "respaldo") return Nav.ir("respaldo");
    if (acc === "cuadrar") return Nav.ir("resumen");
    if (acc === "registrar") return Nav.abrirHoja("registrar");
    if (acc === "pagos") { Nav.ir("inicio"); $("proximos-pagos").scrollIntoView({ block: "start" }); return; }
    if ((acc === "renta" || acc === "mover") && clave) {
      const id = Futuro.estado().escenario;
      Mover.abrir(clave, Nav.visible(), { monto: Escenarios.config()[id], titulo: Futuro.ESCENARIOS.find(e => e.id === id).titulo });
    }
  },

  iniciar() {
    $("campana").addEventListener("click", () => this.abrirCampana());
    $("nav-avisos").addEventListener("click", () => this.abrirCampana());
    document.addEventListener("click", e => {
      const a = e.target.closest("[data-av-accion]");
      if (a) this.accion(a.dataset.avAccion, a.dataset.avClave);
      this.tocar(e);
    });
    window.addEventListener("movimientos-cambiaron", () => this.mostrar());
    window.addEventListener("jornadas-cambiaron", () => this.mostrar());
    this.mostrar();
  }
};

if (Datos.actual && document.body.classList.contains("con-nav")) Avisos.iniciar();
