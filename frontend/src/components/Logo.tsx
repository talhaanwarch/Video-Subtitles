import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

const Logo = ({ className, size = 'md', showText = true }: LogoProps) => {
  const sizeClasses = {
    sm: 'h-6 w-6',
    md: 'h-8 w-8',
    lg: 'h-12 w-12'
  };

  const textSizeClasses = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl'
  };

  return (
    <Link to="/" className={cn("flex items-center space-x-2 hover:opacity-80 transition-opacity", className)}>
      <div className="relative">
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={sizeClasses[size]}
        >
          {/* Main circle background */}
          <circle
            cx="20"
            cy="20"
            r="18"
            fill="currentColor"
            className="text-primary"
          />

          {/* Video play icon */}
          <path
            d="M16 12L28 20L16 28V12Z"
            fill="white"
          />

          {/* AI/tech accent elements */}
          <circle
            cx="32"
            cy="8"
            r="3"
            fill="white"
            className="opacity-80"
          />
          <circle
            cx="8"
            cy="32"
            r="2"
            fill="white"
            className="opacity-60"
          />

          {/* Subtle tech grid pattern */}
          <defs>
            <pattern
              id="tech-pattern"
              x="0"
              y="0"
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M8 0L0 8"
                stroke="white"
                strokeWidth="0.5"
                opacity="0.3"
              />
            </pattern>
          </defs>
          <rect
            x="0"
            y="0"
            width="40"
            height="40"
            fill="url(#tech-pattern)"
          />
        </svg>
      </div>

      {showText && (
        <span className={cn("font-bold text-foreground", textSizeClasses[size])}>
          autovidify
        </span>
      )}
    </Link>
  );
};

export default Logo;
