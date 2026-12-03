import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
const short = (value) =>
  Number(value || 0).toLocaleString('es-ES', { notation: 'compact', maximumFractionDigits: 1 });
export default function MetricsChart({ videos }) {
  const data = videos
    .map((video, i) => ({
      name:
        video.snippet?.title?.length > 19
          ? video.snippet.title.slice(0, 19) + '…'
          : video.snippet?.title || 'Video ' + (i + 1),
      Vistas: Number(video.statistics?.viewCount || 0),
      Likes: Number(video.statistics?.likeCount || 0),
      Comentarios: Number(video.statistics?.commentCount || 0),
    }))
    .reverse();
  if (!data.length)
    return (
      <div className="empty-state chart-empty">
        Las métricas aparecerán cuando la API devuelva videos.
      </div>
    );
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 46 }} barGap={5}>
          <CartesianGrid stroke="#EEF0F3" vertical={false} />
          <XAxis
            dataKey="name"
            angle={-24}
            textAnchor="end"
            interval={0}
            tick={{ fill: '#7B8491', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={short}
            tick={{ fill: '#7B8491', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={42}
          />
          <Tooltip
            formatter={(value) => Number(value).toLocaleString('es-ES')}
            contentStyle={{ borderRadius: 12, border: '1px solid #E5E7EB' }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            wrapperStyle={{ fontSize: 12, color: '#6B7280', paddingBottom: 16 }}
          />
          <Bar dataKey="Vistas" fill="#E60000" radius={[5, 5, 0, 0]} maxBarSize={34} />
          <Bar dataKey="Likes" fill="#F46A6A" radius={[5, 5, 0, 0]} maxBarSize={34} />
          <Bar dataKey="Comentarios" fill="#F9A8A8" radius={[5, 5, 0, 0]} maxBarSize={34} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
