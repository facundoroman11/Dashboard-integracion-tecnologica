const API_ROOT = 'https://www.googleapis.com/youtube/v3';

async function request(resource, params) {
  const url = new URL(API_ROOT + '/' + resource);
  Object.entries({ ...params, key: import.meta.env.VITE_YOUTUBE_API_KEY }).forEach(
    ([key, value]) => {
      if (value) url.searchParams.set(key, value);
    },
  );
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error('No se pudo conectar con YouTube. Revisa tu conexión e inténtalo de nuevo.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 403) {
      const reason = body?.error?.errors?.[0]?.reason;
      throw new Error(
        reason === 'quotaExceeded'
          ? 'Se agotó la cuota diaria de la API de YouTube. Inténtalo más tarde.'
          : 'YouTube rechazó la solicitud. Verifica que tu API Key sea válida y tenga YouTube Data API v3 habilitada.',
      );
    }
    if (response.status === 404) {
      const reason = body?.error?.errors?.[0]?.reason;
      if (resource === 'channels')
        throw new Error('No se encontró el canal solicitado. Verifica el Channel ID.');
      if (resource === 'playlistItems' && reason === 'playlistNotFound') {
        const error = new Error(
          'YouTube no encontró la playlist de subidas (' + params.playlistId + ').',
        );
        error.reason = reason;
        throw error;
      }
    }
    throw new Error(
      body?.error?.message || 'YouTube respondió con un error HTTP ' + response.status + '.',
    );
  }
  return body;
}

export async function getChannelDashboard() {
  const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY;
  const channelId = import.meta.env.VITE_YOUTUBE_CHANNEL_ID;
  if (!apiKey || !channelId)
    throw new Error(
      'Faltan credenciales. Copia .env.example a .env y completa VITE_YOUTUBE_API_KEY y VITE_YOUTUBE_CHANNEL_ID.',
    );
  const result = await request('channels', {
    part: 'snippet,statistics,contentDetails',
    id: channelId,
  });
  const channel = result.items?.[0];
  if (!channel)
    throw new Error('No se encontró el canal. Revisa VITE_YOUTUBE_CHANNEL_ID en tu archivo .env.');
  const uploadsId = channel.contentDetails?.relatedPlaylists?.uploads;
  let playlist = { items: [] };
  let notice = '';
  if (uploadsId) {
    try {
      playlist = await request('playlistItems', {
        part: 'snippet',
        playlistId: uploadsId,
        maxResults: '6',
      });
    } catch (error) {
      if (error.reason !== 'playlistNotFound') throw error;
      notice =
        'YouTube no tiene disponible la playlist de subidas de este canal. Las métricas generales siguen disponibles, pero no se pueden cargar los videos recientes.';
    }
  }
  const ids = [
    ...new Set(
      (playlist.items || []).map((item) => item.snippet?.resourceId?.videoId).filter(Boolean),
    ),
  ];
  const videoResult = ids.length
    ? await request('videos', { part: 'snippet,statistics', id: ids.join(',') })
    : { items: [] };
  const byId = new Map((videoResult.items || []).map((video) => [video.id, video]));
  return { channel, videos: ids.map((id) => byId.get(id)).filter(Boolean), notice };
}
