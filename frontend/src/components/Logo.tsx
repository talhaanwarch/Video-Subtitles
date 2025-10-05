import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
}

const Logo = ({ className, size = 'md', showText = true }: LogoProps) => {
  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-14 w-14',
    xl: 'h-16 w-16'
  };

  const textSizeClasses = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
    xl: 'text-4xl'
  };

  const spacingClasses = {
    sm: 'space-x-1.5',
    md: 'space-x-2',
    lg: 'space-x-2.5',
    xl: 'space-x-3'
  };

  return (
    <Link to="/" className={cn("flex items-center hover:opacity-80 transition-opacity", spacingClasses[size], className)}>
      <div className="relative flex-shrink-0">
        <img
          src="/logo.png"
          alt="autovidify logo"
          className={cn("object-contain drop-shadow-sm", sizeClasses[size])}
        />
      </div>

      {showText && (
        <span className={cn("font-bold text-foreground leading-none", textSizeClasses[size])}>
          autovidify
        </span>
      )}
    </Link>
  );
};

export default Logo;
