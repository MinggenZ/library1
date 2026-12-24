import { Bookmark, BookOpenCheck, Clock, Library, Wallet } from 'lucide-react';

/**
 * Thanh chỉ số thống kê hợp nhất bằng vạch chia mảnh:
 * Tổng số sách, Đã đọc, Đang đọc, Chưa đọc và Tổng giá trị kệ sách (VNĐ).
 */
export default function StatsBar({ stats, activeStatus, onSelectStatus }) {
  const readingItems = [
    { key: 'all', label: 'Tất cả sách', value: stats.total ?? 0, Icon: Library },
    { key: 'da_doc', label: 'Đã đọc', value: stats.da_doc ?? 0, Icon: BookOpenCheck },
    { key: 'dang_doc', label: 'Đang đọc', value: stats.dang_doc ?? 0, Icon: Clock },
    { key: 'chua_doc', label: 'Chưa đọc', value: stats.chua_doc ?? 0, Icon: Bookmark },
  ];

  const formattedTotalPrice =
    new Intl.NumberFormat('vi-VN').format(Number(stats.totalPrice) || 0) + ' ₫';

  return (
    <section className="stats-rail" aria-label="Thống kê tủ sách và tổng giá trị">
      {readingItems.map((item) => {
        const isActive = activeStatus === item.key;
        const ItemIcon = item.Icon;
        return (
          <button
            key={item.key}
            type="button"
            className={`stat-card stat-card--${item.key} ${isActive ? 'stat-card--active' : ''}`}
            onClick={() => onSelectStatus(item.key)}
            aria-pressed={isActive}
          >
            <span className="stat-label-row">
              <span className="stat-label">{item.label}</span>
              <span className="stat-icon" aria-hidden="true">
                <ItemIcon size={16} strokeWidth={1.85} />
              </span>
            </span>
            <span className="stat-value tabular-nums">{item.value}</span>
          </button>
        );
      })}

      <div className="stat-card stat-card--money" aria-label="Tổng giá trị theo giá bìa">
        <span className="stat-label-row">
          <span className="stat-label">Tổng giá trị</span>
          <span className="stat-icon" aria-hidden="true">
            <Wallet size={16} strokeWidth={1.85} />
          </span>
        </span>
        <span className="stat-value stat-value--money tabular-nums">{formattedTotalPrice}</span>
      </div>
    </section>
  );
}
