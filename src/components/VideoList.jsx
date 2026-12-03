import { CalendarDays, Eye, Heart, MessageCircle } from 'lucide-react';
const number = (value) => Number(value || 0).toLocaleString('es-ES');
const date = (value) =>
  value
    ? new Date(value).toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Fecha no disponible';
export default function VideoList({ videos }) {
  if (!videos.length)
    return <div className="empty-state">Todavía no hay videos disponibles para mostrar.</div>;
  return (
    <div className="video-list">
      {videos.map((video) => {
        const snippet = video.snippet || {},
          stats = video.statistics || {};
        const thumb =
          snippet.thumbnails?.medium?.url ||
          snippet.thumbnails?.high?.url ||
          snippet.thumbnails?.default?.url;
        return (
          <article className="video-card" key={video.id}>
            <a
              className="video-thumb"
              href={'https://www.youtube.com/watch?v=' + video.id}
              target="_blank"
              rel="noreferrer"
              aria-label={'Ver ' + snippet.title}
            >
              {thumb && <img src={thumb} alt="" loading="lazy" />}
              <span className="play-mark">▶</span>
            </a>
            <div className="video-info">
              <h3 title={snippet.title}>{snippet.title}</h3>
              <span className="video-date">
                <CalendarDays size={13} /> {date(snippet.publishedAt)}
              </span>
              <div className="video-stats">
                <span>
                  <Eye size={14} /> {number(stats.viewCount)}
                </span>
                <span>
                  <Heart size={14} /> {number(stats.likeCount)}
                </span>
                <span>
                  <MessageCircle size={14} /> {number(stats.commentCount)}
                </span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
