const API_ROOT = 'https://www.googleapis.com/youtube/v3';

function createHttpError(message, status, reason = '') {
  const error = new Error(message);
  error.status = status;
  error.reason = reason;
  return error;
}

async function request(resource, params) {
  const apiKey = process.env.YOUTUBE_API_KEY || process.env.VITE_YOUTUBE_API_KEY;
  const url = new URL(API_ROOT + '/' + resource);
  Object.entries({ ...params, key: apiKey }).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  let response;
  try {
    response = await fetch(url);
  } catch {
    throw createHttpError('No se pudo conectar con YouTube. Revisa la conexión a Internet.', 502);
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const reason = body?.error?.errors?.[0]?.reason || '';
    if (response.status === 403) {
      const message = reason === 'quotaExceeded'
        ? 'Se agotó la cuota diaria de YouTube Data API v3.'
        : 'YouTube rechazó la solicitud. Revisa la API key y sus restricciones.';
      throw createHttpError(message, 403, reason);
    }
    if (response.status === 404 && resource === 'channels') {
      throw createHttpError('No se encontró el canal configurado.', 404, reason);
    }
    if (response.status === 404 && resource === 'playlistItems' && reason === 'playlistNotFound') {
      throw createHttpError('YouTube no tiene disponible la playlist de subidas.', 404, reason);
    }
    throw createHttpError(body?.error?.message || 'La API de YouTube devolvió un error.', response.status, reason);
  }

  return body;
}

export async function fetchDashboardFromYouTube() {
  const channelId = process.env.YOUTUBE_CHANNEL_ID || process.env.VITE_YOUTUBE_CHANNEL_ID;
  const apiKey = process.env.YOUTUBE_API_KEY || process.env.VITE_YOUTUBE_API_KEY;
  if (!apiKey || !channelId) {
    throw createHttpError(
      'Configura YOUTUBE_API_KEY y YOUTUBE_CHANNEL_ID en el archivo .env.',
      500,
      'missingConfiguration',
    );
  }

  const channelResult = await request('channels', {
    part: 'snippet,statistics,contentDetails',
    id: channelId,
  });
  const channel = channelResult.items?.[0];
  if (!channel) throw createHttpError('No se encontró el canal configurado.', 404, 'channelNotFound');

  const uploadsId = channel.contentDetails?.relatedPlaylists?.uploads;
  let playlistItems = [];
  let notice = '';
  if (uploadsId) {
    try {
      const playlistResult = await request('playlistItems', {
        part: 'snippet',
        playlistId: uploadsId,
        maxResults: '6',
      });
      playlistItems = playlistResult.items || [];
    } catch (error) {
      if (error.reason !== 'playlistNotFound') throw error;
      notice = 'YouTube no tiene disponible la playlist de subidas; se guardarán las métricas generales del canal.';
    }
  }

  const videoIds = [...new Set(
    playlistItems.map((item) => item.snippet?.resourceId?.videoId).filter(Boolean),
  )];
  const videoResult = videoIds.length
    ? await request('videos', { part: 'snippet,statistics', id: videoIds.join(',') })
    : { items: [] };
  const videosById = new Map((videoResult.items || []).map((video) => [video.id, video]));
  const videos = videoIds.map((id) => videosById.get(id)).filter(Boolean);

  if (Number(channel.statistics?.videoCount || 0) === 0) {
    notice = 'El canal todavía no tiene videos públicos; se guardó una lectura con las métricas disponibles.';
  }

  return { channel, videos, notice };
}
