import { Eye, Heart, PlaySquare, Users } from 'lucide-react';
const number = (value) => Number(value || 0).toLocaleString('es-ES');
const average = (value) => Number(value || 0).toLocaleString('es-ES', { maximumFractionDigits: 1 });

export default function KpiGrid({ channel, videos = [] }) {
  const stats = channel?.statistics || {};
  const channelViews = Number(stats.viewCount || 0),
    count = Number(stats.videoCount || 0);
  const videoViews = videos.reduce(
    (total, video) => total + Number(video.statistics?.viewCount || 0),
    0,
  );
  const allPublicVideosLoaded = videos.length >= count;
  const views = channelViews > 0 ? channelViews : allPublicVideosLoaded ? videoViews : null;
  const viewsNote =
    channelViews > 0
      ? 'Reproducciones acumuladas'
      : allPublicVideosLoaded
        ? 'Suma de tus videos públicos'
        : 'YouTube aún no informa el total';
  const averageNote =
    count === 0
      ? 'Sin videos publicados'
      : channelViews > 0
        ? 'Vistas totales ÷ videos'
        : allPublicVideosLoaded
          ? 'Promedio de tus videos públicos'
          : 'Esperando el total del canal';
  const kpis = [
    [
      'Suscriptores totales',
      stats.hiddenSubscriberCount ? 'Ocultos' : number(stats.subscriberCount),
      Users,
      'Audiencia del canal',
    ],
    ['Vistas totales', views === null ? '—' : number(views), Eye, viewsNote],
    ['Videos publicados', number(count), PlaySquare, 'Contenido en el canal'],
    [
      'Promedio por video',
      count && views !== null ? average(views / count) : '0',
      Heart,
      averageNote,
    ],
  ];
  return (
    <section className="kpi-grid" aria-label="Indicadores principales">
      {kpis.map(([title, value, Icon, note], i) => (
        <article className={'kpi-card card ' + (i === 0 ? 'kpi-featured' : '')} key={title}>
          <div className="kpi-top">
            <span className="kpi-label">{title}</span>
            <span className="kpi-icon">
              <Icon size={19} />
            </span>
          </div>
          <strong className="kpi-value">{value}</strong>
          <span className="kpi-note">{note}</span>
        </article>
      ))}
    </section>
  );
}
