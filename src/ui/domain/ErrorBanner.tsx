import { errorDetail, isNetworkError, isSessionError } from '../../utils/errors';
import { Banner } from '../Feedback';

/** Banner error standar untuk kegagalan memuat data (MX-2): pesan ramah per `error.code` + ID permintaan + "Coba lagi". */
export function ErrorBanner({
  title,
  error,
  onRetry,
  retryLabel = 'Coba lagi',
  fallback,
}: {
  title: string;
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
  fallback?: string;
}) {
  // Kegagalan sesi sudah ditangani sheet "Sesi berakhir"; jangan menumpuk pesan.
  if (isSessionError(error)) return null;
  return (
    <Banner
      tone="danger"
      title={isNetworkError(error) ? 'Koneksi bermasalah' : title}
      message={errorDetail(error, fallback)}
      actionLabel={onRetry ? retryLabel : undefined}
      onAction={onRetry}
    />
  );
}
