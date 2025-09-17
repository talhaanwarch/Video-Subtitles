"""
Unified Language Configuration for Video Subtitles Application

This module provides a centralized configuration for language support across the application,
including both input/output language selection for video/audio processing and font selection
for subtitle rendering.

Supports ISO 639-1 language codes with full language names for UI display.
"""

from typing import Dict, List, Optional
from dataclasses import dataclass


@dataclass
class LanguageInfo:
    """Language information with code, name, and native name."""
    code: str
    name: str
    native_name: Optional[str] = None


# Comprehensive list of supported languages
# ISO 639-1 codes with full names, sorted alphabetically by full name
SUPPORTED_LANGUAGES = [
    LanguageInfo("af", "Afrikaans"),
    LanguageInfo("ar", "Arabic", "العربية"),
    LanguageInfo("az", "Azerbaijani", "Azərbaycan dili"),
    LanguageInfo("be", "Belarusian", "Беларуская"),
    LanguageInfo("bg", "Bulgarian", "Български"),
    LanguageInfo("bs", "Bosnian", "Bosanski"),
    LanguageInfo("ca", "Catalan", "Català"),
    LanguageInfo("cs", "Czech", "Čeština"),
    LanguageInfo("cy", "Welsh", "Cymraeg"),
    LanguageInfo("da", "Danish", "Dansk"),
    LanguageInfo("de", "German", "Deutsch"),
    LanguageInfo("el", "Greek", "Ελληνικά"),
    LanguageInfo("en", "English"),
    LanguageInfo("es", "Spanish", "Español"),
    LanguageInfo("et", "Estonian", "Eesti"),
    LanguageInfo("fa", "Persian", "فارسی"),
    LanguageInfo("fi", "Finnish", "Suomi"),
    LanguageInfo("fr", "French", "Français"),
    LanguageInfo("gl", "Galician", "Galego"),
    LanguageInfo("he", "Hebrew", "עברית"),
    LanguageInfo("hi", "Hindi", "हिन्दी"),
    LanguageInfo("hr", "Croatian", "Hrvatski"),
    LanguageInfo("hu", "Hungarian", "Magyar"),
    LanguageInfo("hy", "Armenian", "Հայերեն"),
    LanguageInfo("id", "Indonesian", "Bahasa Indonesia"),
    LanguageInfo("is", "Icelandic", "Íslenska"),
    LanguageInfo("it", "Italian", "Italiano"),
    LanguageInfo("ja", "Japanese", "日本語"),
    LanguageInfo("ka", "Georgian", "ქართული"),
    LanguageInfo("kk", "Kazakh", "Қазақша"),
    LanguageInfo("kn", "Kannada", "ಕನ್ನಡ"),
    LanguageInfo("ko", "Korean", "한국어"),
    LanguageInfo("lt", "Lithuanian", "Lietuvių"),
    LanguageInfo("lv", "Latvian", "Latviešu"),
    LanguageInfo("mk", "Macedonian", "Македонски"),
    LanguageInfo("mr", "Marathi", "मराठी"),
    LanguageInfo("ms", "Malay", "Bahasa Melayu"),
    LanguageInfo("ne", "Nepali", "नेपाली"),
    LanguageInfo("nl", "Dutch", "Nederlands"),
    LanguageInfo("no", "Norwegian", "Norsk"),
    LanguageInfo("pl", "Polish", "Polski"),
    LanguageInfo("pt", "Portuguese", "Português"),
    LanguageInfo("ro", "Romanian", "Română"),
    LanguageInfo("ru", "Russian", "Русский"),
    LanguageInfo("sk", "Slovak", "Slovenčina"),
    LanguageInfo("sl", "Slovenian", "Slovenščina"),
    LanguageInfo("sr", "Serbian", "Српски"),
    LanguageInfo("sv", "Swedish", "Svenska"),
    LanguageInfo("sw", "Swahili", "Kiswahili"),
    LanguageInfo("ta", "Tamil", "தமிழ்"),
    LanguageInfo("th", "Thai", "ไทย"),
    LanguageInfo("tl", "Tagalog", "Filipino"),
    LanguageInfo("tr", "Turkish", "Türkçe"),
    LanguageInfo("uk", "Ukrainian", "Українська"),
    LanguageInfo("ur", "Urdu", "اردو"),
    LanguageInfo("vi", "Vietnamese", "Tiếng Việt"),
    LanguageInfo("zh", "Chinese", "中文"),
]

# Language code to LanguageInfo mapping for fast lookup
LANGUAGE_CODE_MAP = {lang.code: lang for lang in SUPPORTED_LANGUAGES}

# Language name to LanguageInfo mapping (lowercase for case-insensitive lookup)
LANGUAGE_NAME_MAP = {lang.name.lower(): lang for lang in SUPPORTED_LANGUAGES}


def get_supported_languages() -> List[LanguageInfo]:
    """Get list of all supported languages."""
    return SUPPORTED_LANGUAGES.copy()


def get_language_by_code(code: str) -> Optional[LanguageInfo]:
    """Get language info by ISO 639-1 code."""
    return LANGUAGE_CODE_MAP.get(code.lower())


def get_language_by_name(name: str) -> Optional[LanguageInfo]:
    """Get language info by full name (case-insensitive)."""
    return LANGUAGE_NAME_MAP.get(name.lower())


def is_language_supported(code: str) -> bool:
    """Check if a language code is supported."""
    return code.lower() in LANGUAGE_CODE_MAP


def get_language_codes() -> List[str]:
    """Get list of all supported language codes."""
    return list(LANGUAGE_CODE_MAP.keys())


def get_language_names() -> List[str]:
    """Get list of all supported language names."""
    return [lang.name for lang in SUPPORTED_LANGUAGES]


def normalize_language_code(code: str) -> str:
    """Normalize language code to lowercase ISO 639-1 format."""
    return code.lower().strip()


def validate_language_code(code: str) -> str:
    """Validate and normalize language code, defaulting to 'en' if invalid."""
    normalized = normalize_language_code(code)
    if is_language_supported(normalized):
        return normalized
    return 'en'


def get_display_name(code: str) -> str:
    """Get display name for a language code (full name with native name if available)."""
    lang = get_language_by_code(code)
    if lang:
        if lang.native_name:
            return f"{lang.name} ({lang.native_name})"
        return lang.name
    return code.upper()  # Fallback to uppercase code


def get_language_options() -> List[Dict[str, str]]:
    """Get language options suitable for frontend dropdowns."""
    return [
        {
            "value": lang.code,
            "label": get_display_name(lang.code)
        }
        for lang in SUPPORTED_LANGUAGES
    ]


# Default language settings
DEFAULT_INPUT_LANGUAGE = "en"
DEFAULT_OUTPUT_LANGUAGE = "en"