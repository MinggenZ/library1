import { BookOpen, Heart, LayoutGrid, Library, List } from 'lucide-react';
import { SORT_OPTIONS, STATUS_OPTIONS } from '../utils/bookHelpers.js';

/**
 * Thanh lọc theo trạng thái đọc, sách yêu thích, thể loại, nhà phát hành, sắp xếp và chuyển đổi chế độ xem Lưới / Danh sách.
 */
export default function FilterToolbar({
  statusFilter,
  onStatusChange,
  favoritesOnly = false,
  onFavoritesOnlyChange,
  favoriteCount = 0,
  genreFilter,
  onGenreChange,
  availableGenres,
  publisherFilter,
  onPublisherChange,
  availablePublishers,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
}) {
  return (
    <section className="toolbar" aria-label="Công cụ lọc và sắp xếp sách">
      <div className="toolbar-left-group">
        <div className="status-tabs" role="tablist" aria-label="Lọc theo trạng thái đọc">
          {STATUS_OPTIONS.map((option) => {
            const isActive = statusFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`status-tab ${isActive ? 'status-tab--active' : ''}`}
                onClick={() => onStatusChange(option.value)}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {onFavoritesOnlyChange && (
          <button
            type="button"
            className={`favorite-filter-btn ${favoritesOnly ? 'favorite-filter-btn--active' : ''}`}
            onClick={() => onFavoritesOnlyChange(!favoritesOnly)}
            aria-pressed={favoritesOnly}
            title="Chỉ hiển thị các quyển sách yêu thích"
          >
            <Heart
              size={15}
              fill={favoritesOnly ? 'currentColor' : 'none'}
              strokeWidth={2}
              aria-hidden="true"
            />
            <span className="tabular-nums">Yêu thích ({favoriteCount})</span>
          </button>
        )}
      </div>

      <div className="toolbar-controls">
        <div className="select-group">
          <label htmlFor="genre-filter" className="select-label">
            Thể loại
          </label>
          <select
            id="genre-filter"
            className="select-input"
            value={genreFilter}
            onChange={(e) => onGenreChange(e.target.value)}
          >
            <option value="">Tất cả thể loại</option>
            {availableGenres.map((genre) => (
              <option key={genre} value={genre}>
                {genre}
              </option>
            ))}
          </select>
        </div>

        <div className="select-group">
          <label htmlFor="publisher-filter" className="select-label">
            Nhà phát hành
          </label>
          <select
            id="publisher-filter"
            className="select-input"
            value={publisherFilter}
            onChange={(e) => onPublisherChange(e.target.value)}
          >
            <option value="">Tất cả NPH</option>
            {availablePublishers.map((publisher) => (
              <option key={publisher} value={publisher}>
                {publisher}
              </option>
            ))}
            <option value="__none__">Chưa cập nhật NPH</option>
          </select>
        </div>

        <div className="select-group">
          <label htmlFor="sort-select" className="select-label">
            Sắp xếp
          </label>
          <select
            id="sort-select"
            className="select-input"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="view-toggle" role="group" aria-label="Chế độ hiển thị">
          <button
            type="button"
            className={`view-toggle-btn ${viewMode === 'shelf' ? 'view-toggle-btn--active' : ''}`}
            onClick={() => onViewModeChange('shelf')}
            aria-pressed={viewMode === 'shelf'}
            title="Bày trí sách trên kệ gỗ"
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Kệ sách</span>
          </button>
          <button
            type="button"
            className={`view-toggle-btn ${viewMode === 'spine' ? 'view-toggle-btn--active' : ''}`}
            onClick={() => onViewModeChange('spine')}
            aria-pressed={viewMode === 'spine'}
            title="Xếp sát theo gáy sách trên kệ"
          >
            <Library size={15} aria-hidden="true" />
            <span>Gáy sách</span>
          </button>
          <button
            type="button"
            className={`view-toggle-btn ${viewMode === 'grid' ? 'view-toggle-btn--active' : ''}`}
            onClick={() => onViewModeChange('grid')}
            aria-pressed={viewMode === 'grid'}
            title="Xem dạng lưới"
          >
            <LayoutGrid size={15} aria-hidden="true" />
            <span>Lưới</span>
          </button>
          <button
            type="button"
            className={`view-toggle-btn ${viewMode === 'list' ? 'view-toggle-btn--active' : ''}`}
            onClick={() => onViewModeChange('list')}
            aria-pressed={viewMode === 'list'}
            title="Xem dạng danh sách"
          >
            <List size={15} aria-hidden="true" />
            <span>Danh sách</span>
          </button>
        </div>
      </div>
    </section>
  );
}
