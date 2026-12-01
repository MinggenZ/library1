import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Link2, Star, Trash2, Upload, X } from 'lucide-react';
import { compressCoverImageFile, validateBookForm } from '../utils/bookHelpers.js';
import BookCover from './BookCover.jsx';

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
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  const fileInputRef = useRef(null);
  const isEditing = Boolean(initialBook);

  // Nạp dữ liệu sách khi mở modal ở chế độ sửa, hoặc làm mới khi thêm mới
  useEffect(() => {
    if (!isOpen) return;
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
    setIsProcessingImage(false);
    setShowUrlInput(false);
  }, [isOpen, initialBook]);

  // Đóng modal khi nhấn phím Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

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

  // Xử lý nén ảnh người dùng chọn hoặc kéo thả vào
  const handleImageFile = async (file) => {
    if (!file) return;
    setIsProcessingImage(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.coverUrl;
      return next;
    });

    try {
      const compressedDataUrl = await compressCoverImageFile(file);
      updateField('coverUrl', compressedDataUrl);
      setShowUrlInput(false);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        coverUrl: err instanceof Error ? err.message : 'Không thể xử lý tệp ảnh này.',
      }));
    } finally {
      setIsProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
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
                <label htmlFor="book-genres" className="form-label">
                  Thể loại (nhập tự do nhiều thể loại)
                </label>
                <div className="genre-input-box">
                  {form.genres.map((genre) => (
                    <span key={genre} className="genre-chip">
                      <span>{genre}</span>
                      <button
                        type="button"
                        className="genre-chip-remove"
                        onClick={() => removeGenre(genre)}
                        aria-label={`Bỏ thể loại ${genre}`}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}

                  <input
                    id="book-genres"
                    type="text"
                    className="genre-inline-input"
                    placeholder="Gõ thể loại rồi nhấn Enter hoặc dấu phẩy..."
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
                  Có thể thêm nhiều thể loại (ví dụ: Tiểu thuyết, Trinh thám, Tâm lý).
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
                      <div className="cover-preview-title">
                        {isProcessingImage ? 'Đang xử lý ảnh...' : 'Đã chọn ảnh bìa'}
                      </div>
                      <p className="cover-preview-hint">
                        Bạn có thể kéo thả ảnh mới vào khung này hoặc chọn ảnh khác từ thiết bị.
                      </p>
                      <div className="cover-preview-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isProcessingImage}
                        >
                          <Upload size={14} aria-hidden="true" />
                          <span>Đổi ảnh</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => updateField('coverUrl', '')}
                          disabled={isProcessingImage}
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
                    disabled={isProcessingImage}
                  >
                    <span className="cover-dropzone-icon" aria-hidden="true">
                      <ImagePlus size={22} />
                    </span>
                    <span className="cover-dropzone-text">
                      {isProcessingImage
                        ? 'Đang tối ưu kích thước ảnh...'
                        : 'Kéo thả ảnh bìa vào đây hoặc bấm để chọn ảnh'}
                    </span>
                    <span className="cover-dropzone-sub">
                      Hỗ trợ JPG, PNG, WebP (tự động thu gọn nhẹ để đồng bộ nhanh)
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
              disabled={isSaving || isProcessingImage}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSaving || isProcessingImage}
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
    </div>
  );
}
