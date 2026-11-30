import { Star } from 'lucide-react';

/**
 * Hiển thị đánh giá 1-5 sao ở chế độ chỉ đọc.
 */
export default function StarRating({ rating, size = 14 }) {
  if (!rating) {
    return <span className="rating-unrated">Chưa đánh giá</span>;
  }

  return (
    <div className="star-row" aria-label={`Đánh giá ${rating} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((starValue) => {
        const isFilled = starValue <= rating;
        return (
          <Star
            key={starValue}
            size={size}
            className={isFilled ? 'star-filled' : 'star-empty'}
            fill={isFilled ? 'currentColor' : 'none'}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        );
      })}
    </div>
  );
}
