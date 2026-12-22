import type { BackendHealthStatus } from '../../../api/client';
import { errorMessage } from '../../../utils/errors';
import { Banner } from '../../molecules/Banner';
import type { QueryLike } from '../QueryContent';

export interface ServerStatusBannerProps {
  /** Hasil query `GET /health` (dijalankan oleh layar). */
  health: QueryLike<BackendHealthStatus>;
  /** Base URL yang dipakai app, ditampilkan agar salah alamat langsung terlihat. */
  baseUrl: string;
}

/** Organism · I-01 status server di build development mode API: terhubung / bermasalah / tidak terjangkau. */
export function ServerStatusBanner({ health, baseUrl }: ServerStatusBannerProps) {
  if (health.isLoading) return null;
  if (health.isError) {
    return <Banner tone="danger" title="Server tidak terjangkau" message={`${baseUrl} · ${errorMessage(health.error)}`} actionLabel="Cek lagi" onAction={() => void health.refetch()} />;
  }
  const ok = health.data?.status === 'ok' && health.data?.database === 'connected';
  return <Banner tone={ok ? 'info' : 'warning'} title={ok ? 'Server terhubung' : 'Server bermasalah'} message={`${baseUrl} · database ${health.data?.database ?? '?'}`} />;
}
