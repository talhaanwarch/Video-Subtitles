import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StarRatingProps {
  value: number;
  onChange: (value: number) => void;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
}

const StarRating = ({ 
  value, 
  onChange, 
  size = 'md', 
  disabled = false,
  className 
}: StarRatingProps) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };

  const handleStarClick = (rating: number) => {
    if (!disabled) {
      onChange(rating);
    }
  };

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          onClick={() => handleStarClick(rating)}
          disabled={disabled}
          className={cn(
            'transition-all duration-200',
            disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:scale-110',
            sizeClasses[size]
          )}
          aria-label={`Rate ${rating} star${rating !== 1 ? 's' : ''}`}
        >
          <Star
            className={cn(
              'transition-colors duration-200',
              rating <= value
                ? 'fill-yellow-400 text-yellow-400'
                : 'fill-transparent text-gray-400',
              !disabled && 'hover:text-yellow-300'
            )}
          />
        </button>
      ))}
    </div>
  );
};

export default StarRating;