import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Clock3, Youtube } from 'lucide-react';

import ChannelHeader from './components/ChannelHeader';
import KpiGrid from './components/KpiGrid';
import MetricsChart from './components/MetricsChart';
import VideoList from './components/VideoList';
import { getChannelDashboard } from './services/youtubeApi';

function formatUpdateTime(date) {
  return new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function TopBar() {
  return (
    <nav className="topbar">
      <a className="brand" href="#top" aria-label="Pulse Analytics, inicio">
        <span className="brand-icon">
          <Youtube size={21} fill="currentColor" />
        </span>
        <span>
          Pulse<span className="brand-accent">Analytics</span>
        </span>
      </a>

      <span className="topbar-label">YOUTUBE STUDIO · RESUMEN</span>

      <span className="topbar-date">
        <Clock3 size={14} />
        Panel en tiempo real
      </span>
    </nav>
  );
}

function PageHeading() {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">VISTA GENERAL</div>
        <h2>Rendimiento del canal</h2>
        <p>Un resumen claro de tu audiencia y contenido reciente.</p>
      </div>

      <span className="period-pill">
        <span className="live-dot" />
        Datos actuales
      </span>
    </div>
  );
}

function ErrorBanner({ message, onRetry }) {
  if (!message) return null;

  return (
    <div className="error-banner" role="alert">
      <div>
        <strong>No se pudieron cargar los datos</strong>
        <p>{message}</p>
      </div>
      <button onClick={onRetry}>Reintentar</button>
    </div>
  );
}

function LoadingCard() {
  return (
    <div className="loading-card card">
      <span className="loader" />
      <span>Conectando con YouTube…</span>
    </div>
  );
}

function AnalysisSection({ videos }) {
  return (
    <>
      <div className="section-heading">
        <div>
          <div className="eyebrow">ANÁLISIS</div>
          <h2>
            <BarChart3 size={19} />
            Actividad de videos
          </h2>
        </div>
        <span className="section-caption">
          Vistas, likes y comentarios · últimos 6 videos
        </span>
      </div>

      <section className="chart-card card">
        <MetricsChart videos={videos} />
      </section>
    </>
  );
}

function RecentVideosSection({ videos }) {
  return (
    <>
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
    </>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <span>
        <Youtube size={14} />
        Datos proporcionados por YouTube Data API v3
      </span>
      <span>Pulse Analytics</span>
    </footer>
  );
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [channelData, setChannelData] = useState(null);
  const [videos, setVideos] = useState([]);
  const [lastUpdated, setLastUpdated] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result = await getChannelDashboard();

      setChannelData(result.channel);
      setVideos(result.videos);
      setNotice(result.notice || '');

      const recordedAt = result.recordedAt
        ? new Date(result.recordedAt)
        : new Date();

      setLastUpdated(`${formatUpdateTime(recordedAt)} · guardado en MySQL`);
    } catch (requestError) {
      setError(
        requestError.message || 'No fue posible cargar los datos del canal.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <div className="app-shell">
      <TopBar />

      <main id="top" className="dashboard">
        <PageHeading />

        <ErrorBanner message={error} onRetry={refresh} />

        {loading && !channelData && <LoadingCard />}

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

        <AnalysisSection videos={videos} />
        <RecentVideosSection videos={videos} />
        <Footer />
      </main>
    </div>
  );
}
