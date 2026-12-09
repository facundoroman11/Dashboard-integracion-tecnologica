"""Receive Wokwi JSON lines over local RFC2217 and insert them into MySQL."""

from __future__ import annotations

import json
import os
import signal
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit

import mysql.connector
import serial
from dotenv import load_dotenv


PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

SERIAL_URL = os.getenv("WOKWI_SERIAL_URL", "rfc2217://localhost:4000")
BAUD_RATE = int(os.getenv("WOKWI_BAUD_RATE", "115200"))
EXPECTED_ORIGIN = "SIMULACION_WOKWI"
CHANNEL_ID = "WOKWI_SIMULATION"
running = True


def stop(_signal_number: int, _frame: object) -> None:
    global running
    running = False


def validate_local_serial_url(url: str) -> None:
    parsed = urlsplit(url)
    if (
        parsed.scheme != "rfc2217"
        or parsed.hostname not in {"localhost", "127.0.0.1", "::1"}
        or parsed.port != 4000
    ):
        raise ValueError(
            "WOKWI_SERIAL_URL debe apuntar al RFC2217 local de Wokwi "
            "(rfc2217://localhost:4000)."
        )


def database_config() -> dict[str, str | int]:
    host = os.getenv("WOKWI_DB_HOST", "127.0.0.1")
    if host not in {"localhost", "127.0.0.1", "::1"}:
        raise ValueError("El puente solo permite conectarse a MySQL en esta PC.")

    user = os.getenv("WOKWI_DB_USER", "").strip()
    password = os.getenv("WOKWI_DB_PASSWORD", "")
    if not user or not password:
        raise ValueError(
            "Completa WOKWI_DB_USER y WOKWI_DB_PASSWORD en .env "
            "con el usuario local limitado del puente."
        )

    return {
        "host": host,
        "port": int(os.getenv("DB_PORT", "3306")),
        "database": os.getenv("DB_NAME", "youtube_analytics"),
        "user": user,
        "password": password,
        "connection_timeout": 5,
    }


def parse_reading(line: str) -> dict[str, str | int]:
    data = json.loads(line)
    if not isinstance(data, dict):
        raise ValueError("La trama JSON debe ser un objeto.")

    channel = data.get("canal")
    if not isinstance(channel, str) or not channel.strip() or len(channel) > 255:
        raise ValueError("'canal' debe ser texto de 1 a 255 caracteres.")

    if data.get("origen") != EXPECTED_ORIGIN:
        raise ValueError(f"'origen' debe ser {EXPECTED_ORIGIN}.")

    reading: dict[str, str | int] = {"channel": channel.strip()}
    for source_key, target_key in (
        ("suscriptores", "subscribers"),
        ("vistas", "views"),
        ("videos", "videos"),
    ):
        value = data.get(source_key)
        if isinstance(value, bool) or not isinstance(value, int) or value < 0:
            raise ValueError(f"'{source_key}' debe ser un entero no negativo.")
        reading[target_key] = value

    if reading["subscribers"] > 18_446_744_073_709_551_615:
        raise ValueError("'suscriptores' excede el máximo admitido por MySQL.")
    if reading["views"] > 18_446_744_073_709_551_615:
        raise ValueError("'vistas' excede el máximo admitido por MySQL.")
    if reading["videos"] > 4_294_967_295:
        raise ValueError("'videos' excede el máximo admitido por MySQL.")

    return reading


def save_reading(reading: dict[str, str | int]) -> None:
    connection = mysql.connector.connect(**database_config())
    try:
        cursor = connection.cursor()
        try:
            cursor.execute("SET time_zone = '+00:00'")
            video_count = int(reading["videos"])
            average_views = (
                int(reading["views"]) / video_count if video_count else None
            )

            cursor.execute(
                """
                INSERT INTO channel_readings (
                    channel_id, channel_title, subscriber_count, youtube_view_count,
                    view_count, view_count_source, video_count,
                    average_views_per_video, source
                ) VALUES (
                    %s, %s, %s, 0, %s, 'wokwi_simulation', %s, %s, 'wokwi_serial'
                )
                """,
                (
                    CHANNEL_ID,
                    reading["channel"],
                    reading["subscribers"],
                    reading["views"],
                    video_count,
                    average_views,
                ),
            )

            event_message = (
                f"Lectura Wokwi guardada: canal={reading['channel']}; "
                f"suscriptores={reading['subscribers']}; vistas={reading['views']}; "
                f"videos={video_count}; origen={EXPECTED_ORIGIN}."
            )
            cursor.execute(
                """
                INSERT INTO system_events (event_type, source, status, message)
                VALUES ('wokwi_serial_reading', 'wokwi_serial', 'success', %s)
                """,
                (event_message,),
            )
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            cursor.close()
    finally:
        connection.close()


def main() -> int:
    try:
        validate_local_serial_url(SERIAL_URL)
        database_config()
    except ValueError as error:
        print(error, file=sys.stderr)
        return 1

    print("Puente Wokwi → MySQL iniciado.")
    print(f"Serial local: {SERIAL_URL} ({BAUD_RATE} baudios)")
    print("Esperando tramas JSON válidas. Ctrl+C para detener.")

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)

    try:
        with serial.serial_for_url(
            SERIAL_URL,
            baudrate=BAUD_RATE,
            timeout=1,
        ) as serial_port:
            while running:
                raw_line = serial_port.readline()
                if not raw_line:
                    continue

                line = raw_line.decode("utf-8", errors="replace").strip()
                if not line.startswith("{"):
                    # Wokwi also prints ESP32 boot diagnostics; they are not readings.
                    continue

                try:
                    reading = parse_reading(line)
                    for attempt in range(3):
                        try:
                            save_reading(reading)
                            break
                        except mysql.connector.Error as error:
                            if attempt == 2:
                                raise error
                            time.sleep(1 + attempt)

                    print(
                        "Lectura guardada: "
                        f"{reading['channel']} · {reading['subscribers']} suscriptores · "
                        f"{reading['views']} vistas · {reading['videos']} videos."
                    )
                except (json.JSONDecodeError, ValueError) as error:
                    print(f"Trama ignorada: {error}", file=sys.stderr)
                except mysql.connector.Error as error:
                    print(
                        f"No se pudo guardar la lectura en MySQL: {error.msg}",
                        file=sys.stderr,
                    )
    except (serial.SerialException, OSError) as error:
        print(
            "No se pudo abrir el serial local de Wokwi. "
            "Inicia la simulación en Wokwi para VS Code y verifica el puerto 4000. "
            f"Detalle: {error}",
            file=sys.stderr,
        )
        return 1
    except ValueError as error:
        print(error, file=sys.stderr)
        return 1

    print("Puente detenido.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
