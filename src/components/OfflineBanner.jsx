import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';

/**
 * Thông báo nhẹ khi thiết bị mất kết nối mạng.
 */
export default function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="offline-banner" role="status" aria-live="polite">
      <WifiOff size={15} aria-hidden="true" />
      <span>Đang ngoại tuyến — Dữ liệu mới sẽ tự đồng bộ khi có mạng lại.</span>
    </div>
  );
}
