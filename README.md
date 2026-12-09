# YouTube Analytics Dashboard

Dashboard React para consultar métricas públicas de YouTube y guardar cada lectura y evento en MySQL con fecha y hora.

## Preparar

1. Ejecuta `server/schema.sql` en MySQL Workbench para crear la base y sus tablas.
2. Completa `.env` con `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID` y los datos `DB_*`. Usa la clave solo en el servidor.
3. Instala dependencias con `npm install`.

## Ejecutar

Abre dos terminales en esta carpeta:

- Terminal 1: `npm run server`
- Terminal 2: `npm run dev`

Cada carga o refresco del dashboard registra una lectura, las métricas de videos disponibles y un evento timestamp en MySQL. El historial queda en `channel_readings`, `video_readings` y `system_events`.

## Integrantes

- Facundo Roman
- Nacho Paez

## Persistencia del ESP32 simulado

La guía para conectar las tramas JSON de Wokwi a MySQL está en [bridge/README.md](bridge/README.md).

