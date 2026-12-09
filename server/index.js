import 'dotenv/config';
import express from 'express';
import { getConnection, closeDatabase } from './db.js';
import { fetchDashboardFromYouTube } from './youtubeService.js';

const app = express();
const port = Number(process.env.API_PORT || 3001);
app.use(express.json({ limit: '32kb' }));

function numberOrNull(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function describeDatabaseError(error) {
  const code = error?.code || 'MYSQL_ERROR';
  const knownMessages = {
    ECONNREFUSED: 'No se pudo conectar con MySQL. Verifica que el servicio esté iniciado y que DB_HOST/DB_PORT sean correctos.',
    ETIMEDOUT: 'La conexión con MySQL agotó el tiempo de espera. Verifica el servicio y el puerto configurado.',
    ER_ACCESS_DENIED_ERROR: 'MySQL rechazó el usuario o la contraseña. Revisa DB_USER y DB_PASSWORD en .env.',
    ER_BAD_DB_ERROR: 'No existe la base youtube_analytics. Ejecuta server/schema.sql en MySQL Workbench.',
    ER_NO_SUCH_TABLE: 'Faltan tablas de la aplicación. Ejecuta server/schema.sql en MySQL Workbench.',
  };
  return { code, message: knownMessages[code] || `Error MySQL (${code}): ${error?.sqlMessage || error?.message || 'revisa la configuración y el esquema SQL.'}` };
}

async function writeEvent({ type, status, message }) {
  const connection = await getConnection();
  try {
    await connection.execute(
      `INSERT INTO system_events (event_type, source, status, message)
       VALUES (?, 'dashboard_web', ?, ?)`,
      [type, status, String(message || '').slice(0, 2000)],
    );
  } finally {
    connection.release();
  }
}

async function saveDashboardReading({ channel, videos, notice }) {
  const connection = await getConnection();
  const stats = channel.statistics || {};
  const channelViews = numberOrNull(stats.viewCount) ?? 0;
  const videoCount = Number(stats.videoCount || 0);
  const recentVideoViews = videos.reduce(
    (total, video) => total + Number(video.statistics?.viewCount || 0),
    0,
  );
  const allVideosLoaded = videos.length >= videoCount;
  const effectiveViews = channelViews > 0 ? channelViews : allVideosLoaded ? recentVideoViews : null;
  const viewSource = channelViews > 0
    ? 'youtube_channel'
    : allVideosLoaded ? 'all_public_videos' : 'incomplete_video_sample';
  const averageViews = videoCount > 0 && effectiveViews !== null
    ? effectiveViews / videoCount
    : null;

  try {
    await connection.beginTransaction();
    const [reading] = await connection.execute(
      `INSERT INTO channel_readings
        (channel_id, channel_title, subscriber_count, youtube_view_count, view_count,
         view_count_source, video_count, average_views_per_video, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'dashboard_web')`,
      [
        channel.id,
        channel.snippet?.title || '',
        stats.hiddenSubscriberCount ? null : numberOrNull(stats.subscriberCount),
        channelViews,
        effectiveViews,
        viewSource,
        videoCount,
        averageViews,
      ],
    );

    for (const video of videos) {
      const videoStats = video.statistics || {};
      const publishedAt = video.snippet?.publishedAt
        ? new Date(video.snippet.publishedAt)
        : null;
      await connection.execute(
        `INSERT INTO video_readings
          (channel_reading_id, video_id, title, view_count, like_count, comment_count, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          reading.insertId,
          video.id,
          video.snippet?.title || '',
          numberOrNull(videoStats.viewCount) ?? 0,
          numberOrNull(videoStats.likeCount) ?? 0,
          numberOrNull(videoStats.commentCount) ?? 0,
          publishedAt,
        ],
      );
    }

    await connection.execute(
      `INSERT INTO system_events (event_type, source, status, message, channel_reading_id)
       VALUES ('youtube_dashboard_refresh', 'dashboard_web', ?, ?, ?)`,
      [notice ? 'warning' : 'success', notice || `Lectura guardada; se registraron ${videos.length} videos.`, reading.insertId],
    );

    const [[timestamp]] = await connection.execute(
      `SELECT DATE_FORMAT(recorded_at, '%Y-%m-%dT%H:%i:%sZ') AS recordedAt
       FROM channel_readings WHERE id = ?`,
      [reading.insertId],
    );
    await connection.commit();
    return { readingId: reading.insertId, recordedAt: timestamp.recordedAt };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

app.get('/api/health', async (_request, response) => {
  try {
    const connection = await getConnection();
    try {
      await connection.query('SELECT 1');
    } finally {
      connection.release();
    }
    response.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch (error) {
    response.status(503).json({ status: 'error', database: 'unavailable', ...describeDatabaseError(error) });
  }
});

app.post('/api/dashboard/refresh', async (_request, response) => {
  let dashboard;
  try {
    dashboard = await fetchDashboardFromYouTube();
  } catch (error) {
    try {
      await writeEvent({ type: 'youtube_dashboard_refresh', status: 'error', message: error.message });
    } catch (databaseError) {
      console.error('No se pudo guardar el evento de error en MySQL:', databaseError.message);
    }
    return response.status(error.status || 502).json({ message: error.message });
  }

  try {
    const saved = await saveDashboardReading(dashboard);
    return response.json({ ...dashboard, ...saved, persisted: true });
  } catch (error) {
    const diagnostic = describeDatabaseError(error);
    console.error('No se pudo persistir la lectura:', diagnostic.code, diagnostic.message);
    return response.status(503).json({
      message: `YouTube respondió, pero no se pudo guardar la lectura. ${diagnostic.message}`,
    });
  }
});

app.get('/api/history', async (request, response) => {
  const limit = Math.min(Math.max(Number.parseInt(request.query.limit, 10) || 30, 1), 200);
  const connection = await getConnection();
  try {
    const [rows] = await connection.execute(
      `SELECT id, channel_id AS channelId, channel_title AS channelTitle,
              subscriber_count AS subscribers, youtube_view_count AS youtubeViews,
              view_count AS views, view_count_source AS viewSource,
              video_count AS videoCount, average_views_per_video AS averageViews,
              source, DATE_FORMAT(recorded_at, '%Y-%m-%dT%H:%i:%sZ') AS recordedAt
       FROM channel_readings ORDER BY recorded_at DESC LIMIT ?`,
      [limit],
    );
    response.json(rows);
  } catch (error) {
    response.status(503).json({ message: 'No se pudo leer el historial de MySQL.' });
  } finally {
    connection.release();
  }
});

app.get('/api/events', async (request, response) => {
  const limit = Math.min(Math.max(Number.parseInt(request.query.limit, 10) || 50, 1), 200);
  const connection = await getConnection();
  try {
    const [rows] = await connection.execute(
      `SELECT id, event_type AS eventType, source, status, message,
              DATE_FORMAT(occurred_at, '%Y-%m-%dT%H:%i:%sZ') AS occurredAt
       FROM system_events ORDER BY occurred_at DESC LIMIT ?`,
      [limit],
    );
    response.json(rows);
  } catch {
    response.status(503).json({ message: 'No se pudo leer el registro de eventos de MySQL.' });
  } finally {
    connection.release();
  }
});

const server = app.listen(port, '127.0.0.1', () => {
  console.log(`API local escuchando en http://127.0.0.1:${port}`);
});

async function shutdown() {
  server.close();
  await closeDatabase();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
