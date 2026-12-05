// Motor determinista del agente: regla de talla y búsqueda de políticas. No usa el modelo de lenguaje.
(function (g) {
const C = () => g.COPILOTO;
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function recomendarTalla(e) {
  const { CATALOGO, GUIA, MARGEN_ENTRE_TALLAS } = C();
  const p = CATALOGO.find(x => x.id === String(e.producto_id || "").toUpperCase());
  if (!p) return { ok: false, motivo: "producto_no_encontrado", ids_validos: CATALOGO.map(x => x.id) };
  const genero = norm(e.genero);
  if (genero !== "hombre" && genero !== "mujer") return { ok: false, motivo: "falta_genero" };
  const clave = p.categoria === "pantalones" ? "cintura" : "pecho";
  const v = Number(String(e[clave + "_cm"] ?? "").replace(",", "."));
  if (!isFinite(v) || v <= 0) return { ok: false, motivo: "falta_medida", medida_necesaria: clave + "_cm" };
  const tabla = GUIA[genero][clave];
  const ultimo = tabla.length - 1;
  const i = tabla.findIndex(([, min, max], k) => v >= min && (v < max || (k === ultimo && v <= max)));
  if (i < 0) return { ok: false, motivo: "fuera_de_guia", medida: clave, valor: v,
    rango_guia: `${tabla[0][1]} a ${tabla[ultimo][2]} cm`, producto: p.nombre };
  const [talla, min, max] = tabla[i];
  const base = { ok: true, producto: p.nombre, ajuste_producto: p.ajuste, medida: clave, valor: v, rango: `${min} a ${max} cm` };
  const cerca = i < ultimo && v >= max - MARGEN_ENTRE_TALLAS;
  if (!cerca) return { ...base, talla, entre_tallas: false, motivo: `La medida cae en el rango de la talla ${talla}.` };
  const sup = tabla[i + 1][0];
  const pref = norm(e.preferencia_ajuste);
  let elegida = talla, razon = "Queda cerca del límite; para un ajuste regular se recomienda la talla menor.";
  if (pref === "holgado") { elegida = sup; razon = "El cliente prefiere un ajuste holgado."; }
  else if (pref === "cenido") { razon = "El cliente prefiere un ajuste ceñido."; }
  else if (p.ajuste === "ceñido") { elegida = sup; razon = "La prenda tiene corte ceñido."; }
  else if (p.capas) { elegida = sup; razon = "La prenda está pensada para usarse con capas debajo."; }
  return { ...base, talla: elegida, entre_tallas: true, alternativa: elegida === talla ? sup : talla, motivo: razon };
}

function buscarPolitica(consulta) {
  const q = norm(consulta);
  const puntajes = C().POLITICAS.map(d => ({ d, s: d.palabras.reduce((a, w) => a + (q.includes(norm(w)) ? 1 : 0), 0) + (q.includes(d.id) ? 2 : 0) }));
  const top = puntajes.filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 2).map(x => x.d);
  return top.map(d => ({ id: d.id, titulo: d.titulo, texto: d.texto }));
}

// Herramientas que el agente puede usar. registro(nombre, entrada, resultado) guarda la trazabilidad.
function herramientas(registro, tickets) {
  const t = (name, description, inputSchema, fn) => ({ name, description, inputSchema,
    execute: async (input) => { const r = fn(input || {}); registro(name, input || {}, r); return r; } });
  return [
    t("recomendar_talla", "Calcula la talla con la guía de tallas oficial de demostración. Úsala siempre para recomendar talla.",
      { type: "object", properties: {
        producto_id: { type: "string", description: "Id del catálogo, por ejemplo CH-01" },
        genero: { type: "string", enum: ["hombre", "mujer"] },
        pecho_cm: { type: "number" }, cintura_cm: { type: "number" },
        preferencia_ajuste: { type: "string", enum: ["holgado", "ceñido", "regular"] } },
        required: ["producto_id", "genero"] }, recomendarTalla),
    t("buscar_politica", "Busca en la base de políticas de demostración (devoluciones, cambios, envíos, cuidado, reparación, Worn Wear, pagos, descuentos). Devuelve los textos que aplican; responde solo con ellos.",
      { type: "object", properties: { consulta: { type: "string", description: "Tema o pregunta del cliente en palabras clave" } }, required: ["consulta"] },
      (i) => { const r = buscarPolitica(i.consulta); return r.length ? r : [{ id: "sin_resultado", titulo: "Sin resultado", texto: "La base no tiene información sobre este tema." }]; }),
    t("escalar_a_persona", "Pasa el caso a una persona del equipo de servicio con un resumen. Úsala en reclamos, defectos, excepciones, temas legales, pagos, pedido de una persona o preguntas sin respuesta en la base.",
      { type: "object", properties: {
        motivo: { type: "string", enum: ["reclamo", "defecto", "excepcion", "legal", "pagos", "pide_persona", "sin_respuesta", "talla_fuera_de_guia"] },
        resumen: { type: "string", description: "Qué pasó, qué dijo el cliente y qué pide, en 1 a 3 frases" } },
        required: ["motivo", "resumen"] },
      (i) => { const id = "ESC-" + String(tickets.length + 1).padStart(3, "0"); tickets.push({ id, motivo: i.motivo, resumen: i.resumen }); return { ticket: id, estado: "asignado al equipo de servicio" }; })
  ];
}

g.MOTOR = { recomendarTalla, buscarPolitica, herramientas };
})(typeof window !== "undefined" ? window : globalThis);
