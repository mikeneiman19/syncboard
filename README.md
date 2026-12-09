# SyncBoard

Pizarra colaborativa de notas adhesivas en tiempo real. Reto integrador, Unidad 4, Programación Funcional.

## Integrantes

- Tomalá Tumbaco Mike Neiman (GitHub: [mikeneiman19](https://github.com/mikeneiman19))

## Video demostrativo

[Ver video demostrativo](https://drive.google.com/file/d/1OykxzVsCvF71-zchschV17Rretok2AaQ/view?usp=sharing)

## Funciones

- Salas aisladas con código de 4 a 8 caracteres y nombre de usuario
- Crear, mover y eliminar notas
- Sincronización inmediata por WebSocket
- Usuarios conectados y cursores remotos
- Historial con usuario, hora y versión
- Reconexión automática y recuperación del estado mientras el servidor siga activo

## Instalación y ejecución

Requiere Node.js.

```bash
npm install
npm test
node src/server.js
```

Abrir http://localhost:3001

## Uso del túnel

Con el servidor encendido, en otra terminal:

```bash
cloudflared tunnel --url http://localhost:3001
```

Compartir la dirección `https://...trycloudflare.com` solo con los participantes y cerrar el túnel con Ctrl + C al terminar. La interfaz y el WebSocket usan el mismo origen (HTTPS y WSS).

## Arquitectura (Functional Core, Imperative Shell)

```
Navegador (public/index.html)
        ↕ WSS
Servidor Node.js + ws (src/server.js)
        ↕
Flujo de eventos RxJS (src/server.js)
        ↕
Núcleo funcional (src/core/)
```

- **Núcleo (`src/core/`)**: funciones puras. `applyOperation` recibe el estado, la operación, el usuario y la hora, y devuelve un estado nuevo o un error. No modifica el estado anterior ni accede a la red o al reloj.
- **Periferia**: conexiones, envío de mensajes, temporizadores, reloj e interfaz.
- **Funciones de orden superior**: `safe`, `consume` y `ofType`.

## Programación reactiva

Todos los mensajes entran en un `Subject` (`events$`).

| Consumidor | Operadores | Propósito |
|---|---|---|
| Entrada y salida de salas | `filter` | Presencia |
| Sincronización | `filter` | Aplicar y difundir operaciones |
| Métricas | `filter`, `map`, `scan` | Contar operaciones recibidas |
| Cursores | `filter`, `groupBy`, `mergeMap`, `throttleTime` | Un cursor cada 50 ms por conexión |
| Latido | `interval` | Cerrar conexiones sin respuesta |

El control de ráfagas se aplica solo a los cursores, así que no descarta operaciones de edición. `safe` captura los errores de cada consumidor y las suscripciones se liberan al apagar el servidor.

## Asincronía

- **Asíncrono**: conexiones y mensajes WebSocket, temporizadores, reconexión (cada 2 s) y espera de confirmación de cada operación (límite de 5 s).
- **Síncrono**: validaciones y transformaciones del núcleo.

## Protocolo de eventos

| Dirección | Tipo | Datos |
|---|---|---|
| Cliente → servidor | `join` | `room`, `user` |
| Cliente → servidor | `operation` | `requestId`, `operation` (`create`, `move`, `delete`) |
| Cliente → servidor | `cursor` | `x`, `y` |
| Servidor → cliente | `state` | `state` (`version`, `elements`, `history`) |
| Servidor → cliente | `ack` | `requestId`, `version` |
| Servidor → cliente | `users` | `users` |
| Servidor → cliente | `cursor` | `user`, `x`, `y` |
| Servidor → cliente | `error` | `error`, `requestId` (si aplica) |

## Política de conflictos

El servidor es la fuente autoritativa: ordena y versiona las operaciones aceptadas. Si dos usuarios mueven la misma nota, **gana la última operación aceptada**. No se puede mover una nota ya eliminada.

## Pruebas

### Automatizadas (`npm test`)

5 pruebas, 5 aprobadas, 0 fallidas: inmutabilidad al crear, mover, rechazo de mover una nota borrada, validación de sala y nombre, y validación del cursor.

### Remotas (8 de diciembre de 2026, laptop y celular, Cloudflare Tunnel)

| Prueba | Resultado |
|---|---|
| Colaboración | Los movimientos se reflejaron en ambos dispositivos |
| Conflicto sobre la misma nota | Ambos quedaron en la versión 17 con la misma posición |
| Aislamiento de salas | La sala XYZ999 no mostró las notas de ABC123 |
| Reconexión | La nota creada en la laptop apareció en el celular sin recargar |

Las capturas están en la carpeta `evidencias/`.

## Limitaciones

- El estado se guarda en memoria y se pierde al apagar el servidor.
- No hay autenticación.

## Declaración del uso de IA

Se usó Claude (Anthropic) como guía de instalación y para generar el código del núcleo, el servidor, la interfaz, las pruebas y este README. La verificación se hizo ejecutando las pruebas automatizadas y probando la aplicación en el navegador y desde un celular mediante el túnel.
