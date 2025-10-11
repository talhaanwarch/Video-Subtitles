import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from './button';

interface TooltipModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  content: string;
}

const TooltipModal = ({ isOpen, onClose, title, content }: TooltipModalProps) => {
  if (!isOpen) return null;

  const modalContent = (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
      <div className="bg-gray-900/95 backdrop-blur-md border border-electric-amethyst/20 rounded-xl w-full max-w-md z-[10000] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-electric-amethyst/20">
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-300 hover:text-white hover:bg-electric-amethyst/10"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-4">
          <p className="text-sm text-off-white leading-relaxed whitespace-pre-wrap">
            {content}
          </p>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default TooltipModal;
