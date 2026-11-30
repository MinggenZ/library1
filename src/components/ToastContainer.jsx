import { AlertCircle, CheckCircle2, X } from 'lucide-react';

/**
 * Hiển thị danh sách thông báo nhanh (toast) ở góc màn hình khi thao tác thành công hoặc thất bại.
 */
export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            className={`toast ${isError ? 'toast--error' : 'toast--success'}`}
            role={isError ? 'alert' : 'status'}
          >
            {isError ? (
              <AlertCircle size={18} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} aria-hidden="true" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              className="toast-close"
              onClick={() => onDismiss(toast.id)}
              aria-label="Đóng thông báo"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
