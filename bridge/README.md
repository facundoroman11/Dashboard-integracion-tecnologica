# Puente serial de Wokwi a MySQL

El puente lee las líneas JSON que emite el ESP32 simulado y las guarda en la base existente `youtube_analytics`. No crea ni modifica tablas.

## Requisitos

- Wokwi para VS Code y el proyecto de simulación abierto allí.
- Python 3 instalado.
- MySQL local iniciado y el esquema de YouTube ya creado.

El monitor serial de Wokwi en el navegador no expone su salida a un programa local. Para recibir las tramas, Wokwi para VS Code ofrece un servidor RFC2217 TCP para la máquina local. El puente actúa como cliente de `localhost:4000`; no inicia un servidor ni acepta conexiones entrantes. La simulación debe permanecer visible y ejecutándose.

## 1. Activar el reenvío serial en Wokwi

En el `wokwi.toml` de la simulación, agrega esta opción dentro de `[wokwi]`:

```toml
rfc2217ServerPort = 4000
```

Inicia la simulación y deja abierta su pestaña en VS Code. El puente se conecta a `localhost:4000` y no abre su propio puerto de red.

## 2. Crear un usuario MySQL limitado

En `create_user.sql`, reemplaza `REPLACE_WITH_A_STRONG_LOCAL_PASSWORD` por una contraseña elegida por vos y ejecuta el archivo en MySQL Workbench. El usuario `wokwi_writer` solo tiene permiso para insertar en `channel_readings` y `system_events`.

## 3. Configurar credenciales locales

En el `.env` de la raíz del proyecto, agrega las líneas siguientes y completa la contraseña que elegiste:

```env
WOKWI_DB_USER=wokwi_writer
WOKWI_DB_PASSWORD=tu_contraseña_local
WOKWI_DB_HOST=127.0.0.1
WOKWI_SERIAL_URL=rfc2217://localhost:4000
WOKWI_BAUD_RATE=115200
```

`.env` está excluido de Git. No subas la contraseña al repositorio.

## 4. Instalar y ejecutar

Desde la raíz del proyecto, abre PowerShell:

```powershell
py -m venv .venv-bridge
.\.venv-bridge\Scripts\Activate.ps1
python -m pip install -r bridge\requirements.txt
python bridge\wokwi_mysql_bridge.py
```

Deja esta terminal abierta mientras corre la simulación. Cada JSON válido genera una fila en `channel_readings` con `source='wokwi_serial'` y una fila en `system_events` con `event_type='wokwi_serial_reading'`. MySQL completa `recorded_at` y `occurred_at` con la hora UTC. Las líneas de arranque del ESP32 que no sean JSON se ignoran.

## 5. Verificar los registros

En MySQL Workbench:

```sql
SELECT channel_title, subscriber_count, view_count, video_count, source, recorded_at
FROM youtube_analytics.channel_readings
WHERE source = 'wokwi_serial'
ORDER BY recorded_at DESC;

SELECT event_type, source, status, message, occurred_at
FROM youtube_analytics.system_events
WHERE source = 'wokwi_serial'
ORDER BY occurred_at DESC;
```
