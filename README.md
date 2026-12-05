# Copiloto de atención y talla · Caso Patagonia

Prototipo académico de la Maestría en IA para la Dirección Empresarial. Agente de IA que recomienda tallas con una regla verificable, responde con políticas citando la fuente, ofrece reparar o reutilizar antes de reemplazar y escala a una persona los casos sensibles. Todos los datos son de demostración; no es un servicio de Patagonia ni está afiliado a ella.

## Archivos

| Archivo | Qué es |
| --- | --- |
| `index.html` | Sitio: agente, tienda de demostración, el caso, pruebas y configuración |
| `datos.js` | Configuración: instrucciones, políticas, guía de tallas, catálogo y banco de 40 pruebas |
| `motor.js` | Regla de talla, búsqueda de políticas y herramientas del agente |
| `api/chat.js` | Función de servidor que llama a Claude; guarda la clave de API |
| `package.json` | Datos del proyecto para Vercel |

## Variables de entorno (en Vercel)

| Variable | Valor |
| --- | --- |
| `ANTHROPIC_API_KEY` | Clave de API de Anthropic del grupo (obligatoria) |
| `MODELO` | Opcional. Por defecto `claude-sonnet-5-5` |

## Publicación

1. Crear una clave de API en console.anthropic.com, cargar crédito y fijar un límite de gasto mensual.
2. Crear un repositorio en GitHub y subir estos archivos manteniendo la carpeta `api`.
3. En vercel.com: Add New → Project → importar el repositorio → en Environment Variables agregar `ANTHROPIC_API_KEY` → Deploy.
4. Abrir el enlace `https://<nombre-del-proyecto>.vercel.app` y probar.

Cada cambio que se suba a GitHub se publica solo en el mismo enlace.
