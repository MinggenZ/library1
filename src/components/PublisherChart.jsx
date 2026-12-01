import { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp } from 'lucide-react';

/**
 * Biểu đồ cột ngang thống kê số lượng sách và tổng giá trị theo từng nhà phát hành.
 * Cho phép bấm trực tiếp vào một nhà phát hành để lọc nhanh danh sách sách bên dưới.
 */
export default function PublisherChart({ books, activePublisher, onSelectPublisher }) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const publisherRows = useMemo(() => {
    const map = new Map();

    for (const book of books) {
      const rawName = (book.publisher || '').trim();
      const key = rawName ? rawName.toLowerCase() : '__none__';
      const label = rawName || 'Chưa cập nhật';

      if (!map.has(key)) {
        map.set(key, {
          key,
          label,
          value: rawName ? rawName : '__none__',
          count: 0,
          totalPrice: 0,
        });
      }

      const entry = map.get(key);
      entry.count += 1;
      entry.totalPrice += Number(book.price) || 0;
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (b.totalPrice !== a.totalPrice) return b.totalPrice - a.totalPrice;
      return a.label.localeCompare(b.label, 'vi');
    });
  }, [books]);

  if (!books.length) return null;

  const maxCount = Math.max(...publisherRows.map((row) => row.count), 1);

  return (
    <section className="publisher-chart-card" aria-label="Biểu đồ nhà phát hành">
      <div className="publisher-chart-header">
        <div className="publisher-chart-heading">
          <span className="publisher-chart-icon" aria-hidden="true">
            <BarChart3 size={17} />
          </span>
          <div>
            <h2 className="publisher-chart-title">Nhà phát hành trong thư viện</h2>
            <p className="publisher-chart-sub tabular-nums">
              {publisherRows.length} nhóm nhà phát hành · Nhấn vào từng dòng để lọc sách
            </p>
          </div>
        </div>

        <div className="publisher-chart-actions">
          {activePublisher && (
            <button
              type="button"
              className="reset-filter-link"
              onClick={() => onSelectPublisher('')}
            >
              Bỏ lọc NPH
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? (
              <>
                <ChevronDown size={15} aria-hidden="true" />
                <span>Mở biểu đồ</span>
              </>
            ) : (
              <>
                <ChevronUp size={15} aria-hidden="true" />
                <span>Thu gọn</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="publisher-chart-list" role="list">
          {publisherRows.map((row) => {
            const widthPercent = Math.max(8, Math.round((row.count / maxCount) * 100));
            const isSelected =
              activePublisher &&
              activePublisher.toLowerCase() === row.value.toLowerCase();
            const priceLabel =
              new Intl.NumberFormat('vi-VN').format(row.totalPrice) + ' ₫';

            return (
              <button
                key={row.key}
                type="button"
                role="listitem"
                className={`publisher-bar-row ${isSelected ? 'publisher-bar-row--active' : ''}`}
                onClick={() => onSelectPublisher(isSelected ? '' : row.value)}
                aria-pressed={Boolean(isSelected)}
              >
                <span className="publisher-bar-name" title={row.label}>
                  {row.label}
                </span>

                <span className="publisher-bar-track" aria-hidden="true">
                  <span
                    className="publisher-bar-fill"
                    style={{ width: `${widthPercent}%` }}
                  />
                </span>

                <span className="publisher-bar-metrics tabular-nums">
                  <strong>{row.count}</strong> quyển · {priceLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
