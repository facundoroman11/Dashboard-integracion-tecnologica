#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <U8g2lib.h>
#include "config.h"

// Pantalla OLED SSD1306 de Wokwi
U8G2_SSD1306_128X64_NONAME_F_HW_I2C u8g2(U8G2_R0, /* reset=*/ U8X8_PIN_NONE);

// Temporizadores no bloqueantes independientes
unsigned long ultimoTiempoConsulta = 0;
const unsigned long INTERVALO_CONSULTA = 30000; 

unsigned long ultimoTiempoRotacion = 0;
const unsigned long INTERVALO_ROTACION = 4000; 
int pantallaActual = 0; 

// Variables globales para mantener los datos en memoria entre rotaciones
String nombreCanal = "FacundoRoman";
long totalSubs = 0;
long totalViews = 0;
long totalVideos = 0;

void mostrarMensaje(const char* linea1, const char* linea2 = "") {
  u8g2.clearBuffer();
  u8g2.setFont(u8g2_font_ncenB08_tr);
  u8g2.drawStr(0, 15, linea1);
  if (linea2[0] != '\0') {
    u8g2.drawStr(0, 32, linea2);
  }
  u8g2.sendBuffer();
}

String formatearNumero(long numero) {
  if (numero >= 1000000) {
    return String(numero / 1000000.0, 1) + "M";
  } else if (numero >= 10000) {
    return String(numero / 1000.0, 1) + "K";
  }
  return String(numero);
}

void dibujarTarjetaActual() {
  u8g2.clearBuffer();

  u8g2.setFont(u8g2_font_ncenB08_tr);
  u8g2.drawStr(0, 10, nombreCanal.c_str());
  
  String indicador = String(pantallaActual + 1) + "/3";
  u8g2.drawStr(108, 10, indicador.c_str());
  u8g2.drawHLine(0, 13, 128);

  if (pantallaActual == 0) {
    // TARJETA 1: SUSCRIPTORES
    String subsTexto = formatearNumero(totalSubs);
    u8g2.setFont(u8g2_font_ncenB18_tr);
    u8g2.drawStr(0, 40, subsTexto.c_str());

    u8g2.setFont(u8g2_font_ncenB08_tr);
    u8g2.drawStr(0, 58, "SUSCRIPTORES");

  } else if (pantallaActual == 1) {
    // TARJETA 2: REPRODUCCIONES TOTALES
    String viewsTexto = formatearNumero(totalViews);
    u8g2.setFont(u8g2_font_ncenB18_tr);
    u8g2.drawStr(0, 40, viewsTexto.c_str());

    u8g2.setFont(u8g2_font_ncenB08_tr);
    u8g2.drawStr(0, 58, "VISTAS TOTALES");

  } else if (pantallaActual == 2) {
    // TARJETA 3: VIDEOS PUBLICADOS + PROMEDIO DE VISTAS POR VIDEO
    String videosTexto = String(totalVideos) + " vids";
    u8g2.setFont(u8g2_font_ncenB18_tr);
    u8g2.drawStr(0, 40, videosTexto.c_str());

    long promedio = (totalVideos > 0) ? (totalViews / totalVideos) : 0;
    String promTexto = "Promedio: " + formatearNumero(promedio) + " v/vid";
    u8g2.setFont(u8g2_font_ncenB08_tr);
    u8g2.drawStr(0, 58, promTexto.c_str());
  }

  u8g2.sendBuffer();
}

void conectarWiFi() {
  mostrarMensaje("Conectando a WiFi...", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD, 6);
  
  unsigned long inicio = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - inicio < 6000) {
    delay(250);
  }

  if (WiFi.status() == WL_CONNECTED) {
    mostrarMensaje("WiFi Conectado!");
  } else {
    mostrarMensaje("Modo Simulado", "Sin WiFi externo");
  }
  delay(1000);
}

void obtenerEstadisticasCanal() {
  String url = "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=" + String(YOUTUBE_CHANNEL_ID) + "&key=" + String(YOUTUBE_API_KEY);
  
  HTTPClient http;
  http.setTimeout(10000);
  String payload = "";
  String origenDatos = "";

  if (WiFi.status() == WL_CONNECTED && http.begin(url)) {
    int httpCode = http.GET();
    if (httpCode == HTTP_CODE_OK) {
      payload = http.getString();
    }
    http.end();
  }

  // Si no hubo Wi-Fi en Wokwi o bloqueó HTTPS, carga métricas de respaldo
  if (payload == "") {
    origenDatos = "SIMULACION_WOKWI";
    static long subsSim = 6;
    static long viewsSim = 2208;
    int videosSim = 2;
    
    payload = "{\"items\":[{\"snippet\":{\"title\":\"FacundoRoman\"},\"statistics\":{\"subscriberCount\":\"" + String(subsSim) + "\",\"viewCount\":\"" + String(viewsSim) + "\",\"videoCount\":\"" + String(videosSim) + "\"}}]}";

    subsSim += 1;
    viewsSim += 2;
  }

  DynamicJsonDocument doc(2048);
  DeserializationError error = deserializeJson(doc, payload);

  if (!error) {
    nombreCanal = doc["items"][0]["snippet"]["title"] | "MI CANAL YT";
    const char* subsStr = doc["items"][0]["statistics"]["subscriberCount"] | "0";
    const char* viewsStr = doc["items"][0]["statistics"]["viewCount"] | "0";
    const char* videosStr = doc["items"][0]["statistics"]["videoCount"] | "0";

    totalSubs = atol(subsStr);
    totalViews = atol(viewsStr);
    totalVideos = atol(videosStr);

    dibujarTarjetaActual();

    // --- PERSISTENCIA UART: Emisión de trama JSON limpia hacia PC Puente ---
    StaticJsonDocument<256> tramaUART;
    tramaUART["canal"] = nombreCanal;
    tramaUART["suscriptores"] = totalSubs;
    tramaUART["vistas"] = totalViews;
    tramaUART["videos"] = totalVideos;
    tramaUART["origen"] = origenDatos;

    serializeJson(tramaUART, Serial);
    Serial.println();
  } else {
    Serial.println(F("{\"error\":\"JSON_PARSE_FAILED\"}"));
  }
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22); 
  u8g2.begin();

  mostrarMensaje("Pantalla OK!");
  delay(1000);

  conectarWiFi();
  mostrarMensaje("Consultando YouTube...");
  obtenerEstadisticasCanal();
  
  ultimoTiempoConsulta = millis();
  ultimoTiempoRotacion = millis();
}

void loop() {
  unsigned long tiempoActual = millis();

  // 1. Temporizador de rotación visual (cada 4 segundos)
  if (tiempoActual - ultimoTiempoRotacion >= INTERVALO_ROTACION) {
    ultimoTiempoRotacion = tiempoActual;
    pantallaActual = (pantallaActual + 1) % 3; 
    dibujarTarjetaActual();
  }

  // 2. Temporizador de consulta a la API (cada 30 segundos)
  if (tiempoActual - ultimoTiempoConsulta >= INTERVALO_CONSULTA) {
    ultimoTiempoConsulta = tiempoActual;
    obtenerEstadisticasCanal();
  }
}