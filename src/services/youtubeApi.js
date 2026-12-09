async function requestDashboard() {
  let response;
  try {
    response = await fetch('/api/dashboard/refresh', { method: 'POST' });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Inicia el backend con npm run server.');
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.message || 'No se pudieron guardar las métricas en MySQL.');
    error.status = response.status;
    throw error;
  }

  return result;
}

export async function getChannelDashboard() {
  return requestDashboard();
}
