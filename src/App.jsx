import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Clock3, Youtube } from 'lucide-react';
import { getChannelDashboard } from './services/youtubeApi';
import ChannelHeader from './components/ChannelHeader';
import KpiGrid from './components/KpiGrid';
import VideoList from './components/VideoList';
import MetricsChart from './components/MetricsChart';

export default function App() {
  const [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const [channelData, setChannelData] = useState(null),
    [videos, setVideos] = useState([]),
    [lastUpdated, setLastUpdated] = useState(''),
    [notice, setNotice] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getChannelDashboard();
      setChannelData(result.channel);
      setVideos(result.videos);
      setNotice(result.notice || '');
      setLastUpdated(
        new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
      );
    } catch (err) {
      setError(err.message || 'No fue posible cargar los datos del canal.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return (
    <div className="app-shell">
      <nav className="topbar">
        <a className="brand" href="#top">
          <span className="brand-icon">
            <Youtube size={21} fill="currentColor" />
          </span>
          <span>
            Facundo<span className="brand-accent">/ Nacho</span>
          </span>
        </a>
        <span className="topbar-label">YOUTUBE STUDIO · RESUMEN</span>
        <span className="topbar-date">
          <Clock3 size={14} /> Panel en tiempo real
        </span>
      </nav>
      <main id="top" className="dashboard">
        <div className="page-heading">
          <div>
            <div className="eyebrow">VISTA GENERAL</div>
            <h2>Rendimiento del canal</h2>
            <p>Un resumen claro de tu audiencia y contenido reciente.</p>
          </div>
          <span className="period-pill">
            <span className="live-dot" /> Datos actuales
          </span>
        </div>
        {error && (
          <div className="error-banner" role="alert">
            <div>
              <strong>No se pudieron cargar los datos</strong>
              <p>{error}</p>
            </div>
            <button onClick={refresh}>Reintentar</button>
          </div>
        )}
        {loading && !channelData && (
          <div className="loading-card card">
            <span className="loader" />
            <span>Conectando con YouTube…</span>
          </div>
        )}
        {channelData && (
          <ChannelHeader
            channel={channelData}
            lastUpdated={lastUpdated}
            onRefresh={refresh}
            loading={loading}
          />
        )}
        {notice && (
          <div className="notice-banner" role="status">
            {notice}
          </div>
        )}
        {channelData && <KpiGrid channel={channelData} videos={videos} />}
        <div className="section-heading">
          <div>
            <div className="eyebrow">ANÁLISIS</div>
            <h2>
              <BarChart3 size={19} /> Actividad de videos
            </h2>
          </div>
          <span className="section-caption">Vistas, likes y comentarios · últimos 6 videos</span>
        </div>
        <section className="chart-card card">
          <MetricsChart videos={videos} />
        </section>
        <div className="section-heading videos-heading">
          <div>
            <div className="eyebrow">CONTENIDO RECIENTE</div>
            <h2>Últimos videos</h2>
          </div>
          <span className="section-caption">{videos.length} videos</span>
        </div>
        <section className="videos-panel card">
          <VideoList videos={videos} />
        </section>
        <footer className="footer">
          <span>
            <Youtube size={14} /> Datos proporcionados por YouTube Data API v3
          </span>
          <span>Pulse Analytics</span>
        </footer>
      </main>
    </div>
  );
}
