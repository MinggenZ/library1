import { useEffect, useRef, useState } from 'react';
import { Award, Crop, ImagePlus, Link2, Star, Trash2, Upload, X } from 'lucide-react';
import { LIMITED_TAG, hasLimitedGenre, validateBookForm } from '../utils/bookHelpers.js';
import BookCover from './BookCover.jsx';
import CoverCropModal from './CoverCropModal.jsx';

const EMPTY_FORM = {
  title: '',
  author: '',
  publisher: '',
  genres: [],
  coverUrl: '',
  status: 'chua_doc',
  rating: null,
  price: '',
  notes: '',
};

/**
 * Hộp thoại biểu mẫu Thêm sách mới hoặc Chỉnh sửa thông tin sách.
 * Hỗ trợ nhập nhà phát hành, kéo thả / chọn ảnh bìa trực tiếp từ thiết bị,
 * nhập nhiều thể loại tự do và kiểm tra dữ liệu đầu vào trước khi lưu.
 */
export default function BookFormModal({
  isOpen,
  initialBook,
  availablePublishers = [],
  isSaving,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [genreInput, setGenreInput] = useState('');
  const [errors, setErrors] = useState({});
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [cropTarget, setCropTarget] = useState(null); // { url, revokeOnClose }

  const fileInputRef = useRef(null);
  const isEditing = Boolean(initialBook);

  // Giải phóng ObjectURL tạm nếu còn tồn tại khi đóng trình cắt
  const closeCropModal = () => {
    setCropTarget((prev) => {
      if (prev?.revokeOnClose && prev.url) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
  };

  // Nạp dữ liệu sách khi mở modal ở chế độ sửa, hoặc làm mới khi thêm mới
  useEffect(() => {
    if (!isOpen) {
      closeCropModal();
      return;
    }
    if (initialBook) {
      setForm({
        title: initialBook.title || '',
        author: initialBook.author || '',
        publisher: initialBook.publisher || '',
        genres: Array.isArray(initialBook.genres) ? initialBook.genres : [],
        coverUrl: initialBook.coverUrl || '',
        status: initialBook.status || 'chua_doc',
        rating: initialBook.rating ?? null,
        price: initialBook.price ? String(initialBook.price) : '',
        notes: initialBook.notes || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setGenreInput('');
    setErrors({});
    setIsDragging(false);
    setShowUrlInput(false);
    closeCropModal();
  }, [isOpen, initialBook]);

  // Đóng modal khi nhấn phím Escape (trừ khi đang mở trình cắt ảnh phía trên)
  useEffect(() => {
    if (!isOpen || cropTarget) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, cropTarget, onClose]);

  if (!isOpen) return null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Mở trình xoay và cắt ảnh khi người dùng chọn hoặc kéo thả tệp ảnh
  const handleImageFile = (file) => {
    if (!file) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next.coverUrl;
      return next;
    });

    if (!file.type || !file.type.startsWith('image/')) {
      setErrors((prev) => ({
        ...prev,
        coverUrl: 'Vui lòng chọn đúng tệp hình ảnh (JPG, PNG, WebP).',
      }));
      return;
    }

    if (file.type === 'image/svg+xml') {
      setErrors((prev) => ({
        ...prev,
        coverUrl: 'Vui lòng chọn ảnh chụp hoặc ảnh JPG, PNG, WebP thay cho tệp SVG.',
      }));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setCropTarget({ url: objectUrl, revokeOnClose: true });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      handleImageFile(file);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      handleImageFile(file);
    }
  };

  // Thêm một hoặc nhiều thể loại (phân tách bằng dấu phẩy) vào danh sách
  const addGenreFromText = (rawText) => {
    const parts = rawText
      .split(',')
      .map((item) => item.trim().replace(/\s+/g, ' '))
      .filter(Boolean);

    if (parts.length === 0) return form.genres;

    const existingKeys = new Set(form.genres.map((g) => g.toLowerCase()));
    const nextGenres = [...form.genres];

    for (const part of parts) {
      if (part.length > 50) {
        setErrors((prev) => ({ ...prev, genres: 'Mỗi tên thể loại tối đa 50 ký tự.' }));
        return form.genres;
      }
      if (!existingKeys.has(part.toLowerCase()) && nextGenres.length < 15) {
        existingKeys.add(part.toLowerCase());
        nextGenres.push(part);
      }
    }

    updateField('genres', nextGenres);
    setGenreInput('');
    return nextGenres;
  };

  const removeGenre = (genreToRemove) => {
    updateField(
      'genres',
      form.genres.filter((item) => item !== genreToRemove)
    );
  };

  const handleGenreKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addGenreFromText(genreInput);
    } else if (event.key === 'Backspace' && !genreInput && form.genres.length > 0) {
      removeGenre(form.genres[form.genres.length - 1]);
    }
  };

  const hasLimited = hasLimitedGenre(form.genres);

  const toggleLimitedTag = () => {
    if (hasLimited) {
      updateField(
        'genres',
        form.genres.filter((item) => {
          const normalized = item.trim().toLowerCase();
          return normalized !== 'limited' && normalized !== 'limited edition';
        })
      );
      return;
    }

    if (form.genres.length >= 15) {
      setErrors((prev) => ({
        ...prev,
        genres: 'Mỗi quyển sách chỉ nên có tối đa 15 thẻ/thể loại.',
      }));
      return;
    }

    updateField('genres', [...form.genres, LIMITED_TAG]);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    let finalGenres = form.genres;
    if (genreInput.trim()) {
      finalGenres = addGenreFromText(genreInput);
    }

    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      publisher: form.publisher.trim(),
      genres: finalGenres,
      coverUrl: form.coverUrl.trim(),
      status: form.status,
      rating: form.rating,
      price: form.price === '' ? 0 : Number(form.price),
      notes: form.notes.trim(),
    };

    const clientErrors = validateBookForm(payload);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    const serverFieldErrors = await onSubmit(payload);
    if (serverFieldErrors) {
      setErrors(serverFieldErrors);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-form-title"
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="book-form-title" className="modal-title">
            {isEditing ? 'Chỉnh sửa thông tin sách' : 'Thêm sách mới vào thư viện'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Đóng biểu mẫu"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            <div className="form-grid">
              <div className="form-field form-field--full">
                <label htmlFor="book-title" className="form-label">
                  Tiêu đề sách<span className="required-mark">*</span>
                </label>
                <input
                  id="book-title"
                  type="text"
                  className={`form-input ${errors.title ? 'form-input--error' : ''}`}
                  placeholder="Ví dụ: Dế Mèn Phiêu Lưu Ký"
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  maxLength={200}
                  required
                />
                {errors.title && <span className="form-error">{errors.title}</span>}
              </div>

              <div className="form-field">
                <label htmlFor="book-author" className="form-label">
                  Tác giả<span className="required-mark">*</span>
                </label>
                <input
                  id="book-author"
                  type="text"
                  className={`form-input ${errors.author ? 'form-input--error' : ''}`}
                  placeholder="Ví dụ: Tô Hoài"
                  value={form.author}
                  onChange={(e) => updateField('author', e.target.value)}
                  maxLength={150}
                  required
                />
                {errors.author && <span className="form-error">{errors.author}</span>}
              </div>

              <div className="form-field">
                <label htmlFor="book-publisher" className="form-label">
                  Nhà phát hành
                </label>
                <input
                  id="book-publisher"
                  type="text"
                  list="publisher-suggestions"
                  className={`form-input ${errors.publisher ? 'form-input--error' : ''}`}
                  placeholder="Ví dụ: Nhã Nam, NXB Trẻ, Kim Đồng..."
                  value={form.publisher}
                  onChange={(e) => updateField('publisher', e.target.value)}
                  maxLength={150}
                />
                <datalist id="publisher-suggestions">
                  {availablePublishers.map((pub) => (
                    <option key={pub} value={pub} />
                  ))}
                </datalist>
                {errors.publisher && <span className="form-error">{errors.publisher}</span>}
              </div>

              <div className="form-field form-field--full">
                <div className="cover-field-header">
                  <label htmlFor="book-genres" className="form-label">
                    Thể loại &amp; Tag (nhập tự do nhiều thẻ)
                  </label>
                  <button
                    type="button"
                    className={`limited-toggle-btn ${hasLimited ? 'limited-toggle-btn--active' : ''}`}
                    onClick={toggleLimitedTag}
                    aria-pressed={hasLimited}
                  >
                    <Award size={14} aria-hidden="true" />
                    <span>{hasLimited ? 'Đã gắn tag Limited' : 'Gắn tag Limited'}</span>
                  </button>
                </div>
                <div className="genre-input-box">
                  {form.genres.map((genre) => {
                    const normalized = genre.trim().toLowerCase();
                    const isLimitedTag =
                      normalized === 'limited' || normalized === 'limited edition';
                    return (
                      <span
                        key={genre}
                        className={`genre-chip ${isLimitedTag ? 'genre-chip--limited' : ''}`}
                      >
                        {isLimitedTag && <Award size={12} aria-hidden="true" />}
                        <span>{genre}</span>
                        <button
                          type="button"
                          className="genre-chip-remove"
                          onClick={() => removeGenre(genre)}
                          aria-label={`Bỏ thẻ ${genre}`}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    );
                  })}

                  <input
                    id="book-genres"
                    type="text"
                    className="genre-inline-input"
                    placeholder="Gõ thể loại hoặc tag (ví dụ: limited) rồi nhấn Enter..."
                    value={genreInput}
                    onChange={(e) => setGenreInput(e.target.value)}
                    onKeyDown={handleGenreKeyDown}
                  />

                  {genreInput.trim() && (
                    <button
                      type="button"
                      className="genre-add-btn"
                      onClick={() => addGenreFromText(genreInput)}
                    >
                      Thêm
                    </button>
                  )}
                </div>
                <span className="form-hint">
                  Có thể thêm nhiều thể loại hoặc tag (ví dụ: Tiểu thuyết, Limited) để làm nổi bật
                  sách phiên bản giới hạn.
                </span>
                {errors.genres && <span className="form-error">{errors.genres}</span>}
              </div>

              <div className="form-field">
                <label htmlFor="book-status" className="form-label">
                  Trạng thái đọc
                </label>
                <select
                  id="book-status"
                  className="form-select"
                  value={form.status}
                  onChange={(e) => updateField('status', e.target.value)}
                >
                  <option value="chua_doc">Chưa đọc</option>
                  <option value="dang_doc">Đang đọc</option>
                  <option value="da_doc">Đã đọc</option>
                </select>
                {errors.status && <span className="form-error">{errors.status}</span>}
              </div>

              <div className="form-field">
                <span className="form-label">Đánh giá (1 - 5 sao)</span>
                <div className="star-picker" role="group" aria-label="Chọn số sao đánh giá">
                  {[1, 2, 3, 4, 5].map((value) => {
                    const active = form.rating !== null && value <= form.rating;
                    return (
                      <button
                        key={value}
                        type="button"
                        className="star-picker-btn"
                        onClick={() => updateField('rating', value)}
                        aria-label={`Đánh giá ${value} sao`}
                        aria-pressed={form.rating === value}
                      >
                        <Star
                          size={22}
                          className={active ? 'star-filled' : 'star-empty'}
                          fill={active ? 'currentColor' : 'none'}
                          strokeWidth={1.8}
                        />
                      </button>
                    );
                  })}
                  {form.rating !== null && (
                    <button
                      type="button"
                      className="star-clear-btn"
                      onClick={() => updateField('rating', null)}
                    >
                      Xóa sao
                    </button>
                  )}
                </div>
                {errors.rating && <span className="form-error">{errors.rating}</span>}
              </div>

              <div className="form-field form-field--full">
                <label htmlFor="book-price" className="form-label">
                  Giá tiền theo bìa (VNĐ)
                </label>
                <input
                  id="book-price"
                  type="number"
                  min="0"
                  step="1000"
                  className={`form-input tabular-nums ${errors.price ? 'form-input--error' : ''}`}
                  placeholder="Ví dụ: 85000"
                  value={form.price}
                  onChange={(e) => updateField('price', e.target.value)}
                />
                {errors.price && <span className="form-error">{errors.price}</span>}
              </div>

              {/* Vùng kéo thả hoặc chọn ảnh bìa từ máy/điện thoại */}
              <div className="form-field form-field--full">
                <div className="cover-field-header">
                  <span className="form-label">Ảnh bìa sách</span>
                  <button
                    type="button"
                    className="cover-mode-link"
                    onClick={() => setShowUrlInput((prev) => !prev)}
                  >
                    <Link2 size={14} aria-hidden="true" />
                    <span>{showUrlInput ? 'Ẩn ô nhập link' : 'Hoặc dán link ảnh'}</span>
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  onChange={handleFileInputChange}
                  className="sr-only-input"
                  aria-label="Chọn tệp ảnh bìa sách"
                />

                {form.coverUrl ? (
                  <div
                    className={`cover-preview-card ${isDragging ? 'cover-dropzone--active' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                  >
                    <div className="cover-preview-thumb">
                      <BookCover
                        coverUrl={form.coverUrl}
                        title={form.title || 'Bìa sách'}
                        author={form.author || ''}
                      />
                    </div>
                    <div className="cover-preview-info">
                      <div className="cover-preview-title">Đã chọn ảnh bìa</div>
                      <p className="cover-preview-hint">
                        Bạn có thể xoay/cắt lại ảnh hiện tại, kéo thả ảnh mới hoặc chọn ảnh khác từ
                        thiết bị.
                      </p>
                      <div className="cover-preview-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setCropTarget({ url: form.coverUrl, revokeOnClose: false })
                          }
                        >
                          <Crop size={14} aria-hidden="true" />
                          <span>Xoay / Cắt</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload size={14} aria-hidden="true" />
                          <span>Đổi ảnh</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => updateField('coverUrl', '')}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>Xóa ảnh</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`cover-dropzone ${isDragging ? 'cover-dropzone--active' : ''} ${
                      errors.coverUrl ? 'form-input--error' : ''
                    }`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                  >
                    <span className="cover-dropzone-icon" aria-hidden="true">
                      <ImagePlus size={22} />
                    </span>
                    <span className="cover-dropzone-text">
                      Kéo thả ảnh bìa vào đây hoặc bấm để chọn ảnh
                    </span>
                    <span className="cover-dropzone-sub">
                      Hỗ trợ JPG, PNG, WebP · Có công cụ xoay và cắt khung bìa trực tiếp
                    </span>
                  </button>
                )}

                {showUrlInput && (
                  <input
                    id="book-cover"
                    type="url"
                    className={`form-input ${errors.coverUrl ? 'form-input--error' : ''}`}
                    placeholder="https://example.com/bia-sach.jpg"
                    value={form.coverUrl.startsWith('data:') ? '' : form.coverUrl}
                    onChange={(e) => updateField('coverUrl', e.target.value)}
                    style={{ marginTop: '8px' }}
                  />
                )}

                {errors.coverUrl && <span className="form-error">{errors.coverUrl}</span>}
              </div>

              <div className="form-field form-field--full">
                <label htmlFor="book-notes" className="form-label">
                  Ghi chú cá nhân
                </label>
                <textarea
                  id="book-notes"
                  className={`form-textarea ${errors.notes ? 'form-input--error' : ''}`}
                  placeholder="Cảm nhận về sách, trích dẫn yêu thích hoặc vị trí cất trên kệ..."
                  value={form.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  maxLength={2000}
                />
                {errors.notes && <span className="form-error">{errors.notes}</span>}
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSaving}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSaving}
            >
              {isSaving
                ? 'Đang lưu...'
                : isEditing
                  ? 'Lưu thay đổi'
                  : 'Thêm vào thư viện'}
            </button>
          </div>
        </form>
      </div>

      <CoverCropModal
        isOpen={Boolean(cropTarget)}
        sourceUrl={cropTarget?.url || ''}
        onCancel={closeCropModal}
        onApply={(croppedDataUrl) => {
          updateField('coverUrl', croppedDataUrl);
          setShowUrlInput(false);
          closeCropModal();
        }}
      />
    </div>
  );
}
