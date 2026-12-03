import { Activity, RefreshCw, Youtube } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function ChannelHeader({ channel, lastUpdated, onRefresh, loading }) {
  const snippet = channel?.snippet || {};
  const avatarOptions = [
    snippet.thumbnails?.high?.url,
    snippet.thumbnails?.medium?.url,
    snippet.thumbnails?.default?.url,
  ].filter(Boolean);
  const avatarKey = avatarOptions.join('|');
  const [avatarIndex, setAvatarIndex] = useState(0);
  useEffect(() => setAvatarIndex(0), [avatarKey]);
  const avatar = avatarOptions[avatarIndex];

  return (
    <header className="channel-header card">
      <div className="channel-identity">
        <div className="avatar-wrap">
          {avatar ? (
            <img
              className="avatar"
              src={avatar}
              alt={snippet.title ? 'Foto del canal ' + snippet.title : 'Foto del canal'}
              onError={() => setAvatarIndex((index) => index + 1)}
            />
          ) : (
            <div
              className="avatar avatar-placeholder"
              aria-label="El canal no tiene una foto disponible"
            >
              <Youtube />
            </div>
          )}
        </div>
        <div className="channel-copy">
          <div className="eyebrow">
            <span className="live-dot" /> ANALÍTICAS DEL CANAL
          </div>
          <h1>{snippet.title || 'Tu canal de YouTube'}</h1>
          <p>{snippet.description || 'Resumen de rendimiento y actividad reciente de tu canal.'}</p>
          <div className="channel-meta">
            <span className="status">
              <Activity size={14} /> Conectado
            </span>
            <span>Actualizado {lastUpdated || '—'}</span>
          </div>
        </div>
      </div>
      <button className="refresh-button" onClick={onRefresh} disabled={loading}>
        <RefreshCw size={16} className={loading ? 'spin' : ''} />
        {loading ? 'Actualizando…' : 'Refrescar datos'}
      </button>
    </header>
  );
}
