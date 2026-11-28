# Servicios de la mesa de ayuda de BioVolt

## Recorrido para la demostración

1. Abre `revision/index.html`. En **Mesa de ayuda → Catálogo de servicios y procedimientos**, abre las fichas de atención, seguridad y mantenimiento. La versión conectada ofrece estas mismas fichas a la herramienta `buscar_guia` de Gemini. Las referencias consultadas quedan en la conversación.
2. En **Plantas → Consultar órdenes**, entra con el PIN **DEMO** de la revisión, programa una orden preventiva, elige equipo, fecha, responsable y tarea. Inicia la intervención, registra el trabajo realizado y explica cómo se verificó.
3. Crea una solicitud de ejemplo en Mesa de ayuda, abre su detalle con acceso docente y selecciona **Gestión docente → Órdenes de este ticket**. Crea una correctiva y vuelve a abrir el panel para consultar su estado. El cierre del ticket y el de la orden tienen verificaciones independientes.
4. En **Mesa de ayuda → Alertas de seguridad**, asigna el aviso simulado. El ejemplo representa una dependencia corregida en origen, pendiente de revisión humana. Describe el impacto sobre el servicio, registra la evidencia y verifica el cierre. En la revisión los registros viven solo en memoria hasta recargar la página.
5. En la versión conectada, las órdenes, los casos de seguridad y las verificaciones se guardan en TiDB. El PIN docente existente autoriza estas operaciones. Los responsables seleccionados son asignaciones bajo esa sesión compartida.

## Diagrama de conexión

```mermaid
flowchart LR
  U[Solicitante] --> UI[Mesa de ayuda en BioVolt]
  D[Docente] --> UI
  D --> P[Plantas y órdenes]
  UI --> T[Netlify · API de tickets y gestión docente]
  P --> T
  T --> DB[(TiDB Cloud)]
  T --> A[Agente de la mesa]
  A --> G[Google Gemini]
  A --> H[Guías versionadas y herramientas de lectura]
  H --> DB
  A --> DB
  T --> E[SMTP de recuperación]
  GH[GitHub Dependabot] -->|HTTPS y firma HMAC| W[Netlify · recepción de alertas]
  W --> DB
```

El canal de seguridad crea casos internos en la mesa. Registra repositorio, número, paquete, gravedad, estado de origen y fecha de actualización. Las entregas repetidas se asocian al mismo caso. Al reabrirse una alerta en GitHub, vuelve a requerir revisión humana. El contenido de estas alertas, las órdenes y la evidencia quedan fuera de la conversación con Gemini y de los reportes públicos. La bandeja refleja los avisos entregados desde la activación del webhook. Los anteriores requieren un proceso separado de carga histórica si se necesitan.

## Preparación en TiDB

Revisar primero el esquema en un entorno autorizado, dentro de la base de BioVolt:

```sql
SELECT DATABASE();
SHOW COLUMNS FROM equipos;
SHOW COLUMNS FROM mantenimiento;
SHOW COLUMNS FROM solicitudes_ayuda;
```

La gestión usa los identificadores que el proyecto ya consulta en `equipos.id_equipo`, `equipos.id_planta`, `plantas.id_planta`, `plantas.nombre` y `solicitudes_ayuda.id`. La contabilidad histórica de `mantenimiento` sigue alimentando los indicadores existentes. Las órdenes planificadas tienen un ciclo de trabajo propio, por lo que no se contabilizan como costos ejecutados.

Tras revisar el esquema y contar con autorización, seleccionar la base correspondiente y ejecutar [mesa_operaciones.sql](../sql/mesa_operaciones.sql). Crea las dos tablas de trabajo con `CREATE TABLE IF NOT EXISTS`. La cuenta de Functions necesita SELECT, INSERT y UPDATE en `ayuda_ordenes` y `ayuda_alertas`, y los permisos de lectura ya descritos para los equipos, plantas y solicitudes. La migración la ejecuta una cuenta diferente con permisos de creación.

## Configuración posterior a la revisión local

1. Conserva la configuración existente de Netlify Functions y agrega `DEPENDABOT_REPOSITORY=feliperomerocarlos-crypto/bio` y `DEPENDABOT_WEBHOOK_SECRET`. Genera un secreto aleatorio independiente de al menos 32 caracteres. Usa el mismo valor en el webhook. Guárdalo exclusivamente en GitHub y Netlify.
2. Tras autorizar la publicación, usar el build habitual de Netlify (`npm run build`, carpeta `dist`, funciones en `netlify/functions`). Confirmar que la rama publicada incluye esta revisión. Validar en sesión docente la lectura de equipos y una orden en un entorno de pruebas autorizado.
3. En GitHub, con un administrador del repositorio, habilitar el gráfico de dependencias y las alertas de Dependabot si corresponde. En **Settings → Webhooks → Add webhook**, usar la URL HTTPS `https://biovol.netlify.app/api/dependabot` para el sitio actual, formato `application/json`, el secreto compartido, verificación TLS activa y únicamente **Dependabot alerts**.
4. En **Recent Deliveries** comprobar el `ping` con respuesta 200. El ping valida la configuración del canal. Confirmar también un evento real autorizado de tipo `dependabot_alert` y su aparición en la bandeja. Una entrega que falló por un problema transitorio de TiDB se puede reenviar desde GitHub. El webhook no solicita un token de acceso al repositorio.
5. GitHub marca el estado técnico de origen. Cuando indica corrección o descarte, el docente puede documentar su comprobación y cerrar el caso en BioVolt. La interfaz enlaza al aviso original, cuyo acceso también depende de los permisos de GitHub.

## Archivos y validación

Las fichas compartidas viven en `lib/service-catalog.mjs`. El agente las consulta desde `lib/helpdesk-agent.mjs`; `scripts/build-page.mjs` las incorpora al HTML. `lib/service-operations.mjs` extiende la API de tickets con operaciones docentes. La única ruta adicional es `/api/dependabot`, con autenticación por firma sobre los bytes originales y verificación del repositorio.

La interfaz se integra en `src/page.html`, `assets/helpdesk.js`, `assets/service-desk.js` y `assets/helpdesk.css`. La copia descargable utiliza `revision/demo-api.js`. Regenerar con `npm run build:review`, comprobar con `npm run check`, `npm test`, `npm run test:browser` y `npm run build`. Las pruebas de operaciones utilizan servicios simulados y validan privacidad, idempotencia, cambios de estado, firma, reapertura y acceso desde navegador.

Referencias oficiales: [eventos de webhook](https://docs.github.com/en/webhooks/webhook-events-and-payloads#dependabot_alert) y [verificación de la firma](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries).

### Resultado de esta revisión

Pasaron 48 pruebas de lógica y contratos y 84 de Chromium (81 de regresión y 3 de los nuevos flujos). Se comprobó la sintaxis, las importaciones, las rutas de Netlify, el build estático y la copia autónoma. Las pruebas nuevas de navegador cubren el flujo preventivo en móvil, el vínculo correctivo desde el ticket y la revisión de una alerta simulada.

Como comprobación adicional se inició TiDB Community 8.5.3 en loopback con TLS y almacén local UniStore. Sobre una base ficticia se ejecutó dos veces la migración y se invocaron las funciones reales para verificar selección de equipos, creación idempotente, cierre de una orden, avisos firmados duplicados o atrasados, persistencia del impacto y verificación humana. Quedan pendientes la comprobación del esquema y permisos de la instancia Cloud del proyecto, el despliegue autorizado y una entrega auténtica desde GitHub.
