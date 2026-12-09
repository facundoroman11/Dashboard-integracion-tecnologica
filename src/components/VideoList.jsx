import {
  CalendarDays,
  Eye,
  Heart,
  MessageCircle,
  Play,
  Video,
} from 'lucide-react';

function formatNumber(value) {
  return Number(value || 0).toLocaleString('es-AR');
}

function formatDate(value) {
  if (!value) return 'Fecha no disponible';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';

  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function VideoMetric({ icon: Icon, label, value }) {
  return (
    <span className="video-metric" title={label}>
      <Icon size={15} aria-hidden="true" />
      <span className="video-metric-value">{formatNumber(value)}</span>
      <span className="video-metric-label">{label}</span>
    </span>
  );
}

function VideoCard({ video }) {
  const snippet = video.snippet || {};
  const statistics = video.statistics || {};
  const thumbnail =
    snippet.thumbnails?.maxres?.url ||
    snippet.thumbnails?.high?.url ||
    snippet.thumbnails?.medium?.url ||
    snippet.thumbnails?.default?.url;
  const videoUrl = `https://www.youtube.com/watch?v=${video.id}`;
  const title = snippet.title || 'Video sin título';

  return (
    <article className="video-card">
      <a
        className="video-thumb"
        href={videoUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`Ver video: ${title}`}
      >
        {thumbnail ? (
          <img src={thumbnail} alt="" loading="lazy" />
        ) : (
          <span className="video-thumb-placeholder" aria-hidden="true">
            <Video size={30} />
          </span>
        )}
        <span className="play-mark" aria-hidden="true">
          <Play size={15} fill="currentColor" />
        </span>
      </a>

      <div className="video-info">
        <h3 title={title}>{title}</h3>

        <div className="video-date">
          <CalendarDays size={14} aria-hidden="true" />
          <time dateTime={snippet.publishedAt || undefined}>
            {formatDate(snippet.publishedAt)}
          </time>
        </div>

        <div className="video-stats" aria-label="Estadísticas del video">
          <VideoMetric
            icon={Eye}
            label="Vistas"
            value={statistics.viewCount}
          />
          <VideoMetric
            icon={Heart}
            label="Me gusta"
            value={statistics.likeCount}
          />
          <VideoMetric
            icon={MessageCircle}
            label="Comentarios"
            value={statistics.commentCount}
          />
        </div>
      </div>
    </article>
  );
}

export default function VideoList({ videos = [] }) {
  if (videos.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon">
          <Video size={21} />
        </span>
        <strong>Aún no hay videos públicos</strong>
        <span>Cuando publiques uno, sus estadísticas aparecerán aquí.</span>
      </div>
    );
  }

  return (
    <div className="video-list">
      {videos.map((video) => (
        <VideoCard key={video.id} video={video} />
      ))}
    </div>
  );
}
