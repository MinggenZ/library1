import { useEffect, useState } from 'react';
import { Check, Copy, Share2, Trash2, UserPlus, Users, X } from 'lucide-react';
import {
  isValidShareEmail,
  normalizeShareEmail,
  removeLibraryShare,
  updateLibraryShareRole,
  upsertLibraryShare,
} from '../api/firestoreBooks.js';

/**
 * Hộp thoại chia sẻ thư viện cho các tài khoản Google tin cậy (giống Google Drive).
 */
export default function ShareLibraryModal({
  isOpen,
  user,
  shares,
  onClose,
  onNotify,
}) {
  const [emailInput, setEmailInput] = useState('');
  const [roleInput, setRoleInput] = useState('viewer');
  const [errorText, setErrorText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyShareId, setBusyShareId] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setEmailInput('');
    setRoleInput('viewer');
    setErrorText('');
    setIsSubmitting(false);
    setBusyShareId('');
    setCopiedLink(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const handleAddShare = async (event) => {
    event.preventDefault();
    setErrorText('');

    const cleaned = normalizeShareEmail(emailInput);
    if (!cleaned) {
      setErrorText('Vui lòng nhập địa chỉ email Google của người nhận.');
      return;
    }
    if (!isValidShareEmail(cleaned)) {
      setErrorText('Địa chỉ email không hợp lệ (ví dụ: banbe@gmail.com).');
      return;
    }
    if (cleaned === normalizeShareEmail(user.email)) {
      setErrorText('Bạn đã là chủ sở hữu của thư viện này rồi.');
      return;
    }

    setIsSubmitting(true);
    try {
      const outcome = await upsertLibraryShare({
        ownerId: user.uid,
        ownerEmail: user.email,
        ownerName: user.displayName || user.email,
        memberEmail: cleaned,
        role: roleInput,
      });
      setEmailInput('');
      if (onNotify) {
        onNotify(
          outcome === 'updated'
            ? `Đã cập nhật quyền truy cập cho ${cleaned}.`
            : `Đã chia sẻ thư viện cho ${cleaned}.`
        );
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (rawMsg.startsWith('{')) {
        setErrorText(
          rawMsg.includes('Quota exceeded')
            ? 'Đã chạm hạn mức ghi miễn phí trong ngày của Firestore.'
            : 'Không đủ quyền thực hiện chia sẻ hoặc phiên đăng nhập cần làm mới. Vui lòng thử lại.'
        );
      } else {
        setErrorText(rawMsg || 'Không thể chia sẻ lúc này. Vui lòng thử lại.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRoleChange = async (share, nextRole) => {
    setBusyShareId(share.id);
    try {
      await updateLibraryShareRole(share.id, nextRole);
      if (onNotify) {
        onNotify(
          `Đã đổi quyền của ${share.memberEmail} sang "${
            nextRole === 'editor' ? 'Chỉnh sửa' : 'Chỉ xem'
          }".`
        );
      }
    } catch {
      if (onNotify) onNotify('Không thể đổi quyền truy cập lúc này.', 'error');
    } finally {
      setBusyShareId('');
    }
  };

  const handleRevoke = async (share) => {
    setBusyShareId(share.id);
    try {
      await removeLibraryShare(share.id);
      if (onNotify) {
        onNotify(`Đã thu hồi quyền truy cập của ${share.memberEmail}.`);
      }
    } catch {
      if (onNotify) onNotify('Không thể thu hồi quyền truy cập.', 'error');
    } finally {
      setBusyShareId('');
    }
  };

  const handleCopyAppLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      if (onNotify) onNotify('Không thể sao chép liên kết tự động.', 'error');
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div className="random-modal-heading">
            <span className="random-modal-icon" aria-hidden="true">
              <Share2 size={18} />
            </span>
            <h2 id="share-modal-title" className="modal-title">
              Chia sẻ thư viện sách
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Đóng hộp thoại chia sẻ"
          >
            <X size={19} />
          </button>
        </div>

        <div className="modal-body">
          <p className="share-intro">
            Thêm email Google của những người bạn tin tưởng. Khi họ đăng nhập bằng đúng tài khoản
            Google đó, thư viện của bạn sẽ tự động xuất hiện trong mục chọn thư viện của họ.
          </p>

          <form className="share-invite-form" onSubmit={handleAddShare} noValidate>
            <div className="share-invite-row">
              <input
                type="email"
                className={`form-input ${errorText ? 'form-input--error' : ''}`}
                placeholder="Nhập email Google (ví dụ: banbe@gmail.com)..."
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (errorText) setErrorText('');
                }}
                aria-label="Email Google của người được chia sẻ"
                disabled={isSubmitting}
              />

              <select
                className="form-select share-role-select"
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                aria-label="Quyền truy cập"
                disabled={isSubmitting}
              >
                <option value="viewer">Chỉ xem</option>
                <option value="editor">Chỉnh sửa</option>
              </select>

              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                <UserPlus size={16} aria-hidden="true" />
                <span>{isSubmitting ? 'Đang gửi...' : 'Chia sẻ'}</span>
              </button>
            </div>
            {errorText && <span className="form-error">{errorText}</span>}
          </form>

          <div className="share-section-title">
            <Users size={15} aria-hidden="true" />
            <span>Những người có quyền truy cập ({shares.length + 1})</span>
          </div>

          <div className="share-member-list" role="list">
            {/* Hàng chủ sở hữu */}
            <div className="share-member-row" role="listitem">
              <div className="share-member-info">
                <div className="share-member-name">
                  {user.displayName || 'Bạn'} <span className="share-you-tag">(Bạn)</span>
                </div>
                <div className="share-member-email">{user.email}</div>
              </div>
              <span className="share-owner-badge">Chủ sở hữu</span>
            </div>

            {shares.length === 0 ? (
              <div className="share-empty-hint">
                Chưa chia sẻ cho ai. Nhập email Google ở trên để mời người bạn tin tưởng.
              </div>
            ) : (
              shares.map((share) => {
                const isBusy = busyShareId === share.id;
                return (
                  <div key={share.id} className="share-member-row" role="listitem">
                    <div className="share-member-info">
                      <div className="share-member-name">{share.memberEmail}</div>
                      <div className="share-member-email">
                        {share.role === 'editor'
                          ? 'Có thể xem, thêm, sửa và xóa sách'
                          : 'Chỉ được xem danh sách và chi tiết sách'}
                      </div>
                    </div>

                    <div className="share-member-actions">
                      <select
                        className="select-input share-member-select"
                        value={share.role}
                        onChange={(e) => handleRoleChange(share, e.target.value)}
                        disabled={isBusy}
                        aria-label={`Đổi quyền cho ${share.memberEmail}`}
                      >
                        <option value="viewer">Chỉ xem</option>
                        <option value="editor">Chỉnh sửa</option>
                      </select>

                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        onClick={() => handleRevoke(share)}
                        disabled={isBusy}
                        title="Thu hồi quyền truy cập"
                        aria-label={`Thu hồi quyền của ${share.memberEmail}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="modal-footer share-modal-footer">
          <button type="button" className="btn btn-secondary" onClick={handleCopyAppLink}>
            {copiedLink ? (
              <>
                <Check size={16} aria-hidden="true" />
                <span>Đã sao chép link</span>
              </>
            ) : (
              <>
                <Copy size={16} aria-hidden="true" />
                <span>Sao chép link ứng dụng</span>
              </>
            )}
          </button>

          <button type="button" className="btn btn-primary" onClick={onClose}>
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}
