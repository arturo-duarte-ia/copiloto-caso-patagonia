// Función de servidor (Vercel): recibe el mensaje, llama a Claude con las herramientas del agente
// y devuelve la respuesta y la trazabilidad. La clave de API vive solo en el servidor.
require("../datos.js");
require("../motor.js");
const C = globalThis.COPILOTO, M = globalThis.MOTOR;

const MODELO = process.env.MODELO || "claude-sonnet-5-5";
const MAX_VUELTAS = 5;

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(500).json({ error: "El servidor no tiene configurada la clave ANTHROPIC_API_KEY." });

  let body = req.body;
  try { if (typeof body === "string") body = JSON.parse(body || "{}"); } catch (e) { body = {}; }
  body = body || {};
  const mensaje = String(body.mensaje || "").slice(0, 1500).trim();
  if (!mensaje) return res.status(400).json({ error: "Mensaje vacío." });

  const historial = (Array.isArray(body.historial) ? body.historial : []).slice(-12)
    .map(h => ({ role: h && h.rol === "user" ? "user" : "assistant", content: String((h && h.texto) || "").slice(0, 2000) }))
    .filter(m => m.content);
  while (historial.length && historial[0].role !== "user") historial.shift();

  const tickets = new Array(Math.max(0, Math.min(999, Number(body.tickets) || 0))).fill(null);
  const llamadas = [];
  const defs = M.herramientas((herramienta, entrada, resultado) => llamadas.push({ herramienta, entrada, resultado }), tickets);
  const tools = defs.map(t => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
  const messages = [...historial, { role: "user", content: mensaje }];

  try {
    for (let i = 0; i < MAX_VUELTAS; i++) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: MODELO, max_tokens: 700, system: C.INSTRUCCIONES, tools, messages })
      });
      if (!r.ok) {
        const t = await r.text();
        const status = r.status === 429 ? 429 : 502;
        return res.status(status).json({ error: r.status === 429 ? "Hay muchas consultas en este momento. Intenta en un minuto." : `Error del modelo (${r.status}).`, detalle: t.slice(0, 300) });
      }
      const data = await r.json();
      messages.push({ role: "assistant", content: data.content });
      const usos = (data.content || []).filter(b => b.type === "tool_use");
      if (data.stop_reason !== "tool_use" || !usos.length) {
        const texto = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
        return res.status(200).json({ texto: texto || "¿Me cuentas un poco más para ayudarte?", llamadas, modelo: data.model });
      }
      const resultados = [];
      for (const b of usos) {
        const def = defs.find(d => d.name === b.name);
        let out;
        try { out = def ? await def.execute(b.input) : { error: "herramienta desconocida" }; }
        catch (e) { out = { error: String((e && e.message) || e) }; }
        resultados.push({ type: "tool_result", tool_use_id: b.id, content: JSON.stringify(out) });
      }
      messages.push({ role: "user", content: resultados });
    }
    return res.status(200).json({ texto: "No pude completar la respuesta. Intenta de nuevo o pide hablar con una persona.", llamadas });
  } catch (e) {
    return res.status(500).json({ error: "No se pudo contactar al modelo.", detalle: String((e && e.message) || e).slice(0, 200) });
  }
};
