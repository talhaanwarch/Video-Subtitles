import React, { useState } from 'react';
import {
  Mic2,
  Sparkles,
  Globe,
  Info,
  Crown
} from 'lucide-react';
import TooltipModal from '@/components/ui/tooltip-modal';

interface EnhancementOption {
  id: 'vocalSeparation' | 'llmEnhancement' | 'translation';
  title: string;
  description: string;
  icon: React.ReactNode;
  tooltip: string;
  isPremium?: boolean;
}

interface EnhancementOptionsProps {
  vocalSeparation: boolean;
  llmEnhancement: boolean;
  translation: boolean;
  onVocalSeparationChange: (value: boolean) => void;
  onLlmEnhancementChange: (value: boolean) => void;
  onTranslationChange: (value: boolean) => void;
  isFeatureEnabled: (feature: string) => boolean;
  tierFeatures?: any;
}

const EnhancementOptions = ({
  vocalSeparation,
  llmEnhancement,
  translation,
  onVocalSeparationChange,
  onLlmEnhancementChange,
  onTranslationChange,
  isFeatureEnabled,
  tierFeatures
}: EnhancementOptionsProps) => {
  const [tooltipModal, setTooltipModal] = useState<{
    isOpen: boolean;
    title: string;
    content: string;
  }>({
    isOpen: false,
    title: '',
    content: ''
  });

  const enhancementOptions: EnhancementOption[] = [
    {
      id: 'vocalSeparation',
      title: 'Vocal Separation',
      description: 'Isolate vocals from background audio for clearer transcription',
      icon: <Mic2 className="h-4 w-4" />,
      tooltip: 'Uses AI to separate vocals from background music and noise, improving transcription accuracy for music videos or noisy audio.',
      isPremium: !isFeatureEnabled('audio.separation.enabled')
    },
    {
      id: 'llmEnhancement',
      title: 'Enhancement',
      description: 'AI-powered grammar correction and text refinement',
      icon: <Sparkles className="h-4 w-4" />,
      tooltip: 'Uses large language models to improve grammar, punctuation, and readability of transcribed text while maintaining original meaning.',
      isPremium: tierFeatures && !isFeatureEnabled('llm.enhancer.enabled')
    },
    {
      id: 'translation',
      title: 'Translation',
      description: 'Translate subtitles to different languages',
      icon: <Globe className="h-4 w-4" />,
      tooltip: 'Automatically translates the transcribed text into your target language using advanced AI translation models.',
      isPremium: tierFeatures && !isFeatureEnabled('llm.translator.enabled')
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

  const handleOptionChange = (optionId: string, currentValue: boolean) => {
    switch (optionId) {
      case 'vocalSeparation':
        onVocalSeparationChange(!currentValue);
        break;
      case 'llmEnhancement':
        // Radio button behavior: selecting one deselects the other
        onTranslationChange(false);
        onLlmEnhancementChange(true);
        break;
      case 'translation':
        // Radio button behavior: selecting one deselects the other
        onLlmEnhancementChange(false);
        onTranslationChange(true);
        break;
    }
  };

  const getOptionValue = (optionId: string): boolean => {
    switch (optionId) {
      case 'vocalSeparation':
        return vocalSeparation;
      case 'llmEnhancement':
        return llmEnhancement;
      case 'translation':
        return translation;
      default:
        return false;
    }
  };

  const isOptionDisabled = (option: EnhancementOption): boolean => {
    return option.isPremium || false;
  };

  return (
    <div>
      <div className="flex items-center space-x-2 mb-2">
        <label className="block text-sm font-medium text-off-white">Processing Enhancements</label>
        <button
          onClick={() => openTooltipModal(
            'Processing Enhancements',
            'Choose additional AI-powered enhancements to improve your audio and subtitle quality.'
          )}
          className="text-off-white/50 hover:text-off-white/70 transition-colors"
        >
          <Info className="h-3 w-3 cursor-pointer" />
        </button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
        {enhancementOptions.map((option) => {
          const isSelected = getOptionValue(option.id);
          const isDisabled = isOptionDisabled(option);
          
          return (
            <div
              key={option.id}
              className={`relative cursor-pointer transition-all duration-200 rounded-lg border ${
                isSelected
                  ? 'border-electric-amethyst bg-electric-amethyst/8'
                  : 'border-electric-amethyst/20 hover:border-electric-amethyst/40 hover:bg-electric-amethyst/5'
              } ${isDisabled ? 'opacity-60 cursor-not-allowed' : ''}`}
              onClick={() => !isDisabled && handleOptionChange(option.id, isSelected)}
            >
              <input
                type={option.id === 'vocalSeparation' ? 'checkbox' : 'radio'}
                name={option.id === 'vocalSeparation' ? undefined : 'enhancement-radio'}
                id={`enhancement-${option.id}`}
                checked={isSelected}
                onChange={() => handleOptionChange(option.id, isSelected)}
                disabled={isDisabled}
                className="sr-only"
              />
              
              <div className="p-3">
                <div className="flex items-center space-x-2 mb-2">
                  <div className={`w-6 h-6 rounded-md bg-gradient-to-br from-electric-amethyst to-cyber-teal flex items-center justify-center flex-shrink-0 ${
                    isDisabled ? 'opacity-60' : ''
                  }`}>
                    {option.icon}
                  </div>
                  
                  {option.isPremium && (
                    <Crown className="h-3 w-3 text-yellow-400" />
                  )}
                  
                  {isSelected && !isDisabled && (
                    <div className="ml-auto w-3 h-3 bg-electric-amethyst rounded-full flex items-center justify-center">
                      <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                    </div>
                  )}
                </div>
                
                <div>
                  <h5 className={`text-sm font-medium mb-1 ${
                    isDisabled ? 'text-off-white/50' : 'text-off-white'
                  }`}>
                    {option.title}
                  </h5>
                  <p className={`text-xs leading-relaxed ${
                    isDisabled ? 'text-off-white/40' : 'text-off-white/60'
                  }`}>
                    {option.description}
                  </p>
                  
                  {option.isPremium && (
                    <p className="text-xs text-yellow-400/80 mt-1">Premium Feature</p>
                  )}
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
          );
        })}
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

export default EnhancementOptions;
