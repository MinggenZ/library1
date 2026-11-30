import { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import { validateBookForm } from '../utils/bookHelpers.js';

const EMPTY_FORM = {
  title: '',
  author: '',
  genres: [],
  coverUrl: '',
  status: 'chua_doc',
  rating: null,
  price: '',
  notes: '',
};

/**
 * Hộp thoại biểu mẫu Thêm sách mới hoặc Chỉnh sửa thông tin sách.
 * Hỗ trợ nhập nhiều thể loại tự do và kiểm tra dữ liệu đầu vào trước khi gửi.
 */
export default function BookFormModal({ isOpen, initialBook, isSaving, onClose, onSubmit }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [genreInput, setGenreInput] = useState('');
  const [errors, setErrors] = useState({});

  const isEditing = Boolean(initialBook);

  // Nạp dữ liệu sách khi mở modal ở chế độ sửa, hoặc làm mới khi thêm mới
  useEffect(() => {
    if (!isOpen) return;
    if (initialBook) {
      setForm({
        title: initialBook.title || '',
        author: initialBook.author || '',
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

    // Nếu người dùng đang gõ dở thể loại trong ô nhập mà bấm Lưu ngay thì tự động thêm vào
    let finalGenres = form.genres;
    if (genreInput.trim()) {
      finalGenres = addGenreFromText(genreInput);
    }

    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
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

              <div className="form-field form-field--full">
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

              <div className="form-field">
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

              <div className="form-field">
                <label htmlFor="book-cover" className="form-label">
                  Link ảnh bìa
                </label>
                <input
                  id="book-cover"
                  type="url"
                  className={`form-input ${errors.coverUrl ? 'form-input--error' : ''}`}
                  placeholder="https://example.com/bia-sach.jpg"
                  value={form.coverUrl}
                  onChange={(e) => updateField('coverUrl', e.target.value)}
                />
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
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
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
