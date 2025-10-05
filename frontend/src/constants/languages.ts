/**
 * Language Configuration for Video Subtitles Application
 * 
 * This file provides language options for both input language detection
 * and translation target languages, based on the backend Python lang.py configuration.
 * 
 * Supports ISO 639-1 language codes with full language names and native names.
 */

export interface LanguageOption {
  value: string;
  label: string;
}

// Complete list of supported languages matching backend/app/core/utils/lang.py
export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { value: 'af', label: 'Afrikaans' },
  { value: 'ar', label: 'Arabic (العربية)' },
  { value: 'az', label: 'Azerbaijani (Azərbaycan dili)' },
  { value: 'be', label: 'Belarusian (Беларуская)' },
  { value: 'bg', label: 'Bulgarian (Български)' },
  { value: 'bs', label: 'Bosnian (Bosanski)' },
  { value: 'ca', label: 'Catalan (Català)' },
  { value: 'cs', label: 'Czech (Čeština)' },
  { value: 'cy', label: 'Welsh (Cymraeg)' },
  { value: 'da', label: 'Danish (Dansk)' },
  { value: 'de', label: 'German (Deutsch)' },
  { value: 'el', label: 'Greek (Ελληνικά)' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish (Español)' },
  { value: 'et', label: 'Estonian (Eesti)' },
  { value: 'fa', label: 'Persian (فارسی)' },
  { value: 'fi', label: 'Finnish (Suomi)' },
  { value: 'fr', label: 'French (Français)' },
  { value: 'gl', label: 'Galician (Galego)' },
  { value: 'he', label: 'Hebrew (עברית)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'hr', label: 'Croatian (Hrvatski)' },
  { value: 'hu', label: 'Hungarian (Magyar)' },
  { value: 'hy', label: 'Armenian (Հայերեն)' },
  { value: 'id', label: 'Indonesian (Bahasa Indonesia)' },
  { value: 'is', label: 'Icelandic (Íslenska)' },
  { value: 'it', label: 'Italian (Italiano)' },
  { value: 'ja', label: 'Japanese (日本語)' },
  { value: 'ka', label: 'Georgian (ქართული)' },
  { value: 'kk', label: 'Kazakh (Қазақша)' },
  { value: 'kn', label: 'Kannada (ಕನ್ನಡ)' },
  { value: 'ko', label: 'Korean (한국어)' },
  { value: 'lt', label: 'Lithuanian (Lietuvių)' },
  { value: 'lv', label: 'Latvian (Latviešu)' },
  { value: 'mk', label: 'Macedonian (Македонски)' },
  { value: 'mr', label: 'Marathi (मराठी)' },
  { value: 'ms', label: 'Malay (Bahasa Melayu)' },
  { value: 'ne', label: 'Nepali (नेपाली)' },
  { value: 'nl', label: 'Dutch (Nederlands)' },
  { value: 'no', label: 'Norwegian (Norsk)' },
  { value: 'pl', label: 'Polish (Polski)' },
  { value: 'pt', label: 'Portuguese (Português)' },
  { value: 'ro', label: 'Romanian (Română)' },
  { value: 'ru', label: 'Russian (Русский)' },
  { value: 'sk', label: 'Slovak (Slovenčina)' },
  { value: 'sl', label: 'Slovenian (Slovenščina)' },
  { value: 'sr', label: 'Serbian (Српски)' },
  { value: 'sv', label: 'Swedish (Svenska)' },
  { value: 'sw', label: 'Swahili (Kiswahili)' },
  { value: 'ta', label: 'Tamil (தமிழ்)' },
  { value: 'th', label: 'Thai (ไทย)' },
  { value: 'tl', label: 'Tagalog (Filipino)' },
  { value: 'tr', label: 'Turkish (Türkçe)' },
  { value: 'uk', label: 'Ukrainian (Українська)' },
  { value: 'ur', label: 'Urdu (اردو)' },
  { value: 'vi', label: 'Vietnamese (Tiếng Việt)' },
  { value: 'zh', label: 'Chinese (中文)' },
];

// Helper functions
export const getLanguageByCode = (code: string): LanguageOption | undefined => {
  return SUPPORTED_LANGUAGES.find(lang => lang.value === code);
};

export const getLanguageCodes = (): string[] => {
  return SUPPORTED_LANGUAGES.map(lang => lang.value);
};

export const isLanguageSupported = (code: string): boolean => {
  return SUPPORTED_LANGUAGES.some(lang => lang.value === code);
};
