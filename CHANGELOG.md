# Changelog

## [0.3.0] - 2026-12-25

### Añadido

- `veriko_list_api_requests`, en el perfil `usage`: las peticiones hechas con clave de API, de la
  más reciente a la más antigua, con `page` y `per_page` (hasta 100).
- `veriko_list_beneficiaries` acepta `q`, `date`, `banks`, `page` y `per_page`, y
  `veriko_list_webhooks` acepta `q`, `page` y `per_page`.
- `veriko_validate_direct` acepta `source_validation_id`, que corrige una validación anterior sin
  confirmar. Consume una unidad de cuota.
- Las validaciones con `not_found` pueden traer `attributes.bank_health`, con la salud de conexión
  SPEI de los bancos.

### Cambiado

- `veriko_list_beneficiaries` y `veriko_list_webhooks` devuelven una página, de 50 filas por
  omisión, en `items` (antes `data`), con `page`, `per_page`, `total`, `total_pages` y `has_next`.
- `veriko_download_beneficiary_import_template` ya no exige `format`; sin él descarga `csv`.
- `page` de `veriko_list_validations` admite hasta 100000.
- El servidor incluye la versión 0.7.0 del SDK de JavaScript y el contrato público del repositorio
  pasa a la versión 1.432.0 de la API.

### Corregido

- La descripción de `veriko_get_api_usage` indica que los datos vienen en `attributes`.

## [0.2.9] - 2026-12-25

### Seguridad

- Las llamadas a herramientas tienen un tope de elementos en sus argumentos (`maxToolInputElements`,
  10000 por omisión; en HTTP se ajusta con `VERIKO_MCP_MAX_TOOL_INPUT_ELEMENTS`). Sin ese tope, una
  petición con millones de elementos diminutos agota la memoria del proceso durante la validación
  (CVE-2026-111768). Una cadena larga, como una imagen en base64, cuenta como un solo elemento.

### Cambiado

- El servidor pide la versión 2.3.0 o posterior del SDK de MCP, la primera que ofrece ese tope.

## [0.2.8] - 2026-11-28

### Cambiado

- El contrato público del repositorio pasa a la versión 1.277.0 de la API. Los nombres de las
  herramientas, sus parámetros, sus esquemas y los códigos de error no cambian.

## [0.2.7] - 2026-11-26

### Cambiado

- El servidor incluye la versión 0.6.3 del SDK de JavaScript (antes la 0.6.1), que sigue el contrato
  1.272.0 de la API. Las herramientas, sus parámetros y su comportamiento no cambian.

## [0.2.6] - 2026-11-26

### Cambiado

- El contrato público del repositorio pasa a la versión 1.272.0 de la API. Los nombres de las
  herramientas, sus parámetros y sus esquemas no cambian.
- Una validación por imagen puede traer `attributes.truncated_fields`, con los campos que el
  comprobante muestra cortados con puntos suspensivos, y `error_code` suma `tracking_key_truncated`
  y `other_account_exists`. Las instrucciones del servidor y los prompts `check_transfer` y
  `triage_failed_validations` explican qué hacer con cada uno, y el README los describe.

## [0.2.5] - 2026-11-25

### Cambiado

- El contrato público del repositorio pasa a la versión 1.263.1 de la API. Los nombres de las
  herramientas, sus parámetros, sus esquemas y los códigos de error no cambian.
- Los textos de `detail` y `hint` de los errores son más cortos y claros, por ejemplo cuando el
  cuerpo no es JSON válido o cuando no existe lo que pediste. Los envía la API en cada respuesta,
  así que también los recibes con versiones anteriores del servidor. Decide siempre según `code`.
- La tabla de costo de `tools/list` por perfil del README se midió de nuevo.

## [0.2.4] - 2026-11-15

### Seguridad

- El servidor remoto verifica cada token de acceso OAuth antes de leer el cuerpo de la petición: la
  firma con la clave publicada por el servidor de autorización, el emisor, la vigencia y que la
  audiencia sea exactamente el recurso del MCP. Un token falso, vencido o emitido para otro recurso
  recibe `401` con `error="invalid_token"` sin llegar a la API.
- La clave de API o el token sólo se envían a la URL de la API (`VERIKO_BASE_URL`). Una petición a
  cualquier otra dirección sale sin el encabezado `Authorization`, y sin seguir redirecciones.

### Cambiado

- Si `VERIKO_BASE_URL` trae sólo el dominio (`https://api.veriko.mx`), el servidor le añade `/v1`.
  Antes toda llamada respondía `404`.
- `veriko_get_usage_limits` devuelve también la cuota del plan en `quota` (límite, consumidas,
  restantes y reinicio), además de `rate_limits`.
- Las instrucciones y las descripciones sólo nombran herramientas que el perfil ofrece. En el servidor
  remoto, las descargas se explican como recursos incrustados, sin enlaces `veriko://artifact/*`.
- Los resultados usan llaves en `snake_case` (`idempotent_replayed`, `per_page`, `has_next`) y
  ya no repiten la cadena original ni la firma del CEP dentro de `banxico_result`.
- Textos de error de los esquemas en español y sin mezclar idiomas.

## [0.2.3] - 2026-11-15

### Cambiado

- Toda herramienta que crea, modifica o borra datos se anuncia con `destructiveHint: true`, como
  pide el directorio de conectores de Claude. Antes sólo la llevaban las que borran o sobrescriben.
  Las lecturas siguen con `readOnlyHint: true` y `destructiveHint: false`.

## [0.2.2] - 2026-11-15

### Agregado

- El servidor remoto acepta un token de acceso OAuth en `Authorization: Bearer`, además de la
  clave de API. Así Claude, ChatGPT y otros clientes MCP se conectan con OAuth: la persona elige
  los permisos en Veriko y no tiene que copiar su clave.
- `VERIKO_MCP_RESOURCE_METADATA_URL`: si se indica, el `401` la anuncia en `WWW-Authenticate`
  (`resource_metadata`, RFC 9728) para que el cliente encuentre el servidor de autorización.

## [0.2.1] - 2026-11-14

### Agregado

- Servidor remoto en `https://api.veriko.mx/mcp`, con Streamable HTTP y tu clave de API en el
  encabezado `Authorization: Bearer`. El README trae la configuración para Cursor y VS Code.
- `idempotency_key` opcional en `veriko_send_cep_to_telegram`, como en el resto de las escrituras.

### Cambiado

- Las instrucciones del servidor, los títulos y las descripciones de las herramientas, los
  mensajes de los esquemas, los prompts, los recursos y los mensajes de error y de progreso están
  en español. Los nombres de herramientas, parámetros y campos, los valores de enum y los códigos
  de error no cambian.
- El servidor se registra en el registro MCP como `mx.veriko/veriko`, y su ficha enlaza la
  documentación en español. El paquete declara el mismo nombre en `mcpName`.
- Usa la versión 0.6.1 del SDK de Veriko.
- Con las descripciones en español, anunciar el perfil `all` cuesta unos 43,100 tokens estimados.
  La tabla del README tiene el costo de cada perfil.

## [0.2.0] - 2026-11-13

### Agregado

- Herramientas `veriko_validate_account`, `veriko_wait_for_validation`, `veriko_wait_for_cep_export`
  y `veriko_wait_for_beneficiary_import`. Las herramientas de espera consultan hasta que el recurso
  llega a un estado terminal, respetan `next_poll_after_seconds` y `Retry-After`, y usan `ETag`
  para que un recurso sin cambios cueste un `304`.
- Cubre 73 de las 75 operaciones públicas de máquina a máquina. Las dos operaciones de purga siguen
  sin exponerse.
- `outputSchema` y `structuredContent` en cada herramienta, con un objeto `_call` que lleva el id de
  la petición, `Idempotent-Replayed` y los encabezados de cuota.
- `idempotency_key` opcional en cada escritura, e `idempotent_replayed` en el resultado.
- `immediate` en `veriko_regenerate_webhook_secret`, y `recipient_is_bank` en la validación por OCR.
- Recursos `veriko://catalog/banks`, `veriko://catalog/spei-calendar/{year}`, `veriko://plans`,
  `veriko://status/banxico` y `veriko://docs`.
- Prompts `check_transfer`, `reconcile_month`, `triage_failed_validations`, `set_up_webhook` e
  `import_beneficiaries`.
- Las descargas devuelven recursos incrustados hasta 256 KiB y `resource_link` por encima de eso, con
  un tipo MIME inferido para `application/octet-stream`.
- Variables de entorno `VERIKO_TIMEOUT_MS`, `VERIKO_MAX_RETRIES` y `VERIKO_ACCEPT_LANGUAGE`.
- Confirmación mediante elicitation antes de `veriko_delete_validation`, `veriko_delete_webhook`,
  `veriko_regenerate_webhook_secret`, `veriko_delete_beneficiary`,
  `veriko_delete_beneficiary_import_row`, `veriko_commit_beneficiary_import` y los dos cambios de
  política de reintentos, cuando el cliente declara la capacidad `elicitation`. Una pregunta
  rechazada devuelve `executed: false` y no envía nada a la API.
- Notificaciones de avance de las herramientas de espera y de las descargas cuando la petición trae
  un `progressToken`, y cancelación que aborta la llamada en curso, sus reintentos y la pausa entre
  consultas. Una llamada cancelada devuelve el código `cancelled`.
- Autocompletado de argumentos para códigos de banco, estados de validación, eventos de webhook,
  formatos de exportación y el año del calendario SPEI. Nueva plantilla de recurso
  `veriko://catalog/banks/{code}` y nuevo prompt `export_validations`.
- `image_path` en `veriko_validate_ocr` y `file_path` en `veriko_create_beneficiary_import`, sólo por
  stdio y dentro de los directorios de `VERIKO_MCP_FILE_ROOTS`.
- `rate_limit`, `deprecation` y `sunset` en `_call`, leídos de los metadatos de la respuesta del SDK.
- Encabezados HTTP `X-Veriko-Profile`, `X-Veriko-Max-Risk` (los dos sólo pueden acotar la
  configuración del servidor) y `Accept-Language` (`en` o `es`).
- `artifact_too_large` lleva `size`, `limit` y un `hint` que nombra los argumentos que reducen el
  archivo.

### Cambiado

- Los campos de entrada usan los nombres de la API en `snake_case` (`validation_id`,
  `with_deleted`, `retry_policy`, etcétera). Los nombres de las herramientas no cambian.
- Cada campo de entrada tiene descripción, y los enums, mínimos, máximos y campos obligatorios
  siguen el contrato público. `with_deleted` y `with_archived` toman `0` o `1`, como en la API.
- Las claves de idempotencia son aleatorias en cada llamada. Ya no se derivan de los argumentos, así
  que repetir la misma llamada es un intento nuevo, salvo que envíes la misma `idempotency_key`.
- Los errores devuelven `isError` con la lista completa `errors`, el estado, `retryable`,
  `retry_after_seconds` y `request_id`. Un `304` no es un error. Una cuota agotada o un límite de
  frecuencia devuelven de inmediato `retry_after_seconds`.
- `veriko_get_usage_limits` pertenece al perfil `core`.
- Las anotaciones son coherentes en cada operación: `readOnlyHint`, `destructiveHint`,
  `idempotentHint` y `openWorldHint`.
- El `User-Agent` es `veriko-mcp/<versión> (<transporte>) veriko-sdk-js/<versión> (...)`.
- El transporte HTTP valida el encabezado `Host` contra una lista (nueva variable
  `VERIKO_MCP_ALLOWED_HOSTS`, obligatoria si el servidor escucha fuera de `127.0.0.1`) y, con
  `VERIKO_MCP_ALLOWED_ORIGINS` vacía, rechaza toda petición que llegue con `Origin`.
- El transporte HTTP responde 401 a una clave que no tiene la forma de una clave de Veriko antes de
  procesar la petición, y 413 a un cuerpo declarado mayor que el tope, sin leerlo.

### Corregido

- Las herramientas de finanzas ya no aceptan el `userId` exclusivo de administradores.
- El texto JSON de un resultado se recorta a 64 KiB; `structuredContent` nunca se recorta.
- Las herramientas de espera marcan el ritmo de sus consultas con `meta.next_poll_after_seconds` del
  cuerpo de la respuesta, y no sólo con `Retry-After`.

## [0.1.14] - 2026-11-09

- Una clave de API que no sea `veriko_` seguida de 64 hexadecimales en minúscula falla antes de
  salir a la red, sin incluir la clave en el mensaje.
- `validateDirect` rechaza un monto de más de 13 dígitos enteros, como el contrato.

## [0.1.13] - 2026-11-08

- Transporte Streamable HTTP sin estado, además de stdio (nuevo ejecutable `veriko-mcp-http`). La
  clave de API del integrador viaja como `Authorization: Bearer` en cada petición y no se guarda.
  En HTTP las descargas se incrustan en la respuesta (tope de 8 MB) en lugar de usar enlaces
  `veriko://artifact/` que dependen de la memoria del proceso. El modo stdio no cambia.
- La versión que anuncia el servidor sale de `package.json` (antes reportaba `0.1.1`).
- Herramientas para exportar CEP en segundo plano: `createFinanceCepExport`,
  `listFinanceCepExports`, `getFinanceCepExport` y `downloadFinanceCepExport`.
- `validateDirect` acepta la validación sin fecha de envío: si falta o no se puede usar, la API prueba
  fechas candidatas contra Banxico.

## [0.1.12] - 2026-10-27

- `myProfile` sigue el contrato `1.111.0`: ya no devuelve `role`, agrega `platform_access` y
  `roles`, y las claves de `permissions` tienen la forma `validations.records.read`.

## [0.1.11] - 2026-10-15

- `createBeneficiary` devuelve `reactivated`: `true` cuando el alta reactivó una cuenta archivada con
  el mismo número, y `false` en un alta nueva.

## [0.1.10] - 2026-10-15

- Herramienta `getSpeiCalendar`: devuelve los días inhábiles SPEI de un año y la disposición oficial
  de la que salen. Admite `ifNoneMatch`. No consume cuota.
- `validateOcr` acepta los códigos de banco emisor y receptor: la clave SPEI de 4 o 5 dígitos
  sustituye al banco leído del comprobante antes de consultar a Banxico.
- `listValidations`, `validationStats` y `exportValidations` aceptan `banks`, hasta 50 claves
  SPEI; filtra por banco emisor o receptor.
- Las cuatro herramientas de entregas aceptan `responseStatus`, `validationId`, `q`, `from`, `to`,
  `minAttempt` y `minResponseTimeMs`, y `status`, `eventType` y `responseStatus` admiten una
  lista. `listAllDeliveries` y `exportAllDeliveries` aceptan `endpointIds`, hasta 20 endpoints.

## [0.1.9] - 2026-10-02

- Herramienta `recheckValidation`: vuelve a consultar a Banxico el estado de pago de una
  validación `valid` creada hace 72 horas como máximo, y la pasa a `returned` si el pago se
  devolvió. No consume cuota.
- `validateDirect` y `validateOcr` aceptan `candidate_accounts`, varias cuentas en una sola
  validación y con una sola unidad de cuota, en lugar de `beneficiary_account`. `validateDirect`
  exige una de las dos formas, no las dos.
- `validateOcr` acepta `retainImage`; con `false`, la plataforma no conserva el archivo del
  comprobante.
- Los webhooks admiten suscribirse al evento `validation.returned`.

## [0.1.8] - 2026-10-01

- `validateDirect` exige `beneficiary_account`: la API no la busca entre los beneficiarios
  guardados.
- `validateDirect`, `validateOcr`, `listValidations`, `validationStats` y `exportValidations`
  aceptan `clientRef`, una referencia propia de 1 a 64 caracteres. En las dos primeras vuelve en la
  validación y en los webhooks; en las otras tres filtra por coincidencia exacta.

## [0.1.6] - 2026-09-28

- El resumen de uso distingue una cuota de prueba (`quota_kind`) y si se repone (`renews`).

## [0.1.5] - 2026-09-27

- `validateOcr` acepta el comprobante en PDF, y `getValidationImage` lo devuelve como recurso con
  su tipo `application/pdf`.

## [0.1.3] - 2026-09-24

- Los parámetros de las herramientas aplican los límites del contrato público:
  longitud máxima de los textos, formato de cuentas y claves de banco, y topes
  de `limit`. Un valor fuera de rango se rechaza antes de llamar a la API.
- `format` es obligatorio al descargar la plantilla de importación de
  beneficiarios (`downloadBeneficiaryImportTemplate`), como en la API.

## [0.1.0] - 2026-09-20

Primera versión en npm.

- Catálogo de 66 operaciones públicas de máquina a máquina.
- Perfiles por familia y una política de riesgo independiente.
- Idempotencia determinista para las operaciones compatibles.
- Descargas como recursos MCP efímeros.
- Transporte local `stdio`.
- Límites binarios verificados de punta a punta: 12 MB para OCR y 20 MB para
  importaciones.
