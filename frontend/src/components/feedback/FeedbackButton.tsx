import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface FeedbackButtonProps {
  onClick: () => void;
  hasFeedback?: boolean;
  disabled?: boolean;
}

const FeedbackButton = ({ onClick, hasFeedback = false, disabled = false }: FeedbackButtonProps) => {
  const handleClick = () => {
    console.log('FeedbackButton clicked');
    onClick();
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleClick}
      disabled={disabled}
      className={`${
        hasFeedback
          ? 'bg-green-500/20 text-green-400 border-green-500/30 hover:bg-green-500/30'
          : 'bg-electric-amethyst/20 text-electric-amethyst border-electric-amethyst/30 hover:bg-electric-amethyst/30'
      } whitespace-nowrap`}
    >
      <MessageSquare className="h-4 w-4 md:mr-2" />
      <span className="hidden md:inline">
        {hasFeedback ? 'Feedback Given' : 'Feedback'}
      </span>
    </Button>
  );
};

export default FeedbackButton;