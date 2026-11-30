import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.js';

/**
 * Nút cài đặt PWA trực tiếp trong giao diện:
 * - Trên Android/Chrome/Edge: bật hộp thoại cài đặt nhanh khi trình duyệt sẵn sàng.
 * - Trên iOS Safari: mở hướng dẫn 2 bước Thêm vào màn hình chính.
 * - Tự ẩn khi ứng dụng đang mở ở chế độ standalone đã cài đặt.
 */
export default function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={install}
        title="Cài ứng dụng lên màn hình chính"
      >
        <Download size={15} aria-hidden="true" />
        <span>Cài app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setShowIOSGuide(true)}
          title="Hướng dẫn cài lên iPhone / iPad"
        >
          <Smartphone size={15} aria-hidden="true" />
          <span>Cài trên iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-pwa-title"
          >
            <div className="modal-panel modal-panel--sm">
              <div className="modal-header">
                <h2 id="ios-pwa-title" className="modal-title">
                  Cài lên iPhone / iPad
                </h2>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Đóng hướng dẫn"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="modal-body">
                <ol className="ios-guide-list">
                  <li>
                    Mở ứng dụng bằng trình duyệt <strong>Safari</strong> trên iPhone hoặc iPad.
                  </li>
                  <li>
                    Nhấn biểu tượng <Share size={15} style={{ verticalAlign: 'text-bottom' }} />{' '}
                    <strong>Chia sẻ (Share)</strong> trên thanh công cụ.
                  </li>
                  <li>
                    Cuộn xuống và chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong>, rồi
                    nhấn <strong>Thêm</strong>.
                  </li>
                </ol>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowIOSGuide(false)}
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
