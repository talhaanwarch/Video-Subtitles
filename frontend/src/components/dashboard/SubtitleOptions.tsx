import React, { useState } from 'react';
import {
  FileText,
  Layers,
  Zap,
  Clock,
  Info
} from 'lucide-react';
import TooltipModal from '@/components/ui/tooltip-modal';

interface SubtitleOption {
  id: 'export' | 'soft' | 'burn';
  title: string;
  description: string;
  speed: 'Fastest' | 'Fast' | 'Slow';
  speedColor: string;
  icon: React.ReactNode;
  tooltip: string;
}

interface SubtitleOptionsProps {
  value: 'export' | 'soft' | 'burn';
  onChange: (value: 'export' | 'soft' | 'burn') => void;
}

const SubtitleOptions = ({ value, onChange }: SubtitleOptionsProps) => {
  const selectedMode = value || 'burn';
  const [tooltipModal, setTooltipModal] = useState<{
    isOpen: boolean;
    title: string;
    content: string;
  }>({
    isOpen: false,
    title: '',
    content: ''
  });

  const subtitleOptions: SubtitleOption[] = [
    {
      id: 'export',
      title: 'Export Subtitle File',
      description: 'Generate separate subtitle file',
      speed: 'Fastest',
      speedColor: 'text-green-400',
      icon: <FileText className="h-4 w-4" />,
      tooltip: 'Generates a separate subtitle file that you must manually load in your media player. Fastest processing time with smallest file size.'
    },
    {
      id: 'soft',
      title: 'Embed Subtitles (Soft)',
      description: 'Add toggleable subtitle tracks',
      speed: 'Fast',
      speedColor: 'text-blue-400',
      icon: <Layers className="h-4 w-4" />,
      tooltip: 'Embeds subtitle tracks directly into the video file. Subtitles can be toggled on/off in compatible players like VLC. Fast processing with medium file size.'
    },
    {
      id: 'burn',
      title: 'Burn Subtitles (Hard)',
      description: 'Permanently render subtitles into video',
      speed: 'Slow',
      speedColor: 'text-orange-400',
      icon: <Zap className="h-4 w-4" />,
      tooltip: 'Permanently renders subtitles into video frames. Subtitles cannot be turned off. Slowest processing but works with all players.'
    }
  ];

  const openTooltipModal = (title: string, content: string) => {
    setTooltipModal({
      isOpen: true,
      title,
      content
    });
  };

  const closeTooltipModal = () => {
    setTooltipModal({
      isOpen: false,
      title: '',
      content: ''
    });
  };

  return (
    <div>
      <div className="flex items-center space-x-2 mb-2">
        <label className="block text-sm font-medium text-off-white">Subtitle Rendering Mode</label>
        <button
          onClick={() => openTooltipModal(
            'Subtitle Rendering Mode',
            'Choose how subtitles should be rendered in your video. Each option has different trade-offs in processing time, file size, and compatibility.'
          )}
          className="text-off-white/50 hover:text-off-white/70 transition-colors"
        >
          <Info className="h-3 w-3 cursor-pointer" />
        </button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
        {subtitleOptions.map((option) => (
          <div
            key={option.id}
            className={`relative cursor-pointer transition-all duration-200 rounded-lg border ${
              selectedMode === option.id
                ? 'border-electric-amethyst bg-electric-amethyst/8'
                : 'border-electric-amethyst/20 hover:border-electric-amethyst/40 hover:bg-electric-amethyst/5'
            }`}
            onClick={() => onChange(option.id)}
          >
            <input
              type="radio"
              id={`subtitle-${option.id}`}
              value={option.id}
              checked={selectedMode === option.id}
              onChange={() => onChange(option.id)}
              className="sr-only"
            />
            
            <div className="p-3">
              <div className="flex items-center space-x-2 mb-2">
                <div className={`w-6 h-6 rounded-md bg-gradient-to-br from-electric-amethyst to-cyber-teal flex items-center justify-center flex-shrink-0`}>
                  {option.icon}
                </div>
                <div className="flex items-center space-x-1">
                  <Clock className="h-3 w-3 text-off-white/50" />
                  <span className={`text-xs font-medium ${option.speedColor}`}>
                    {option.speed}
                  </span>
                </div>
                {selectedMode === option.id && (
                  <div className="ml-auto w-3 h-3 bg-electric-amethyst rounded-full flex items-center justify-center">
                    <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                  </div>
                )}
              </div>
              
              <div>
                <h5 className="text-sm font-medium text-off-white mb-1">{option.title}</h5>
                <p className="text-xs text-off-white/60 leading-relaxed">{option.description}</p>
              </div>
              
              <div className="flex justify-end mt-2">
                <button
                  onClick={() => openTooltipModal(option.title, option.tooltip)}
                  className="text-off-white/50 hover:text-off-white/70 transition-colors"
                >
                  <Info className="h-3 w-3 cursor-pointer" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <TooltipModal
        isOpen={tooltipModal.isOpen}
        onClose={closeTooltipModal}
        title={tooltipModal.title}
        content={tooltipModal.content}
      />
    </div>
  );
};

export default SubtitleOptions;