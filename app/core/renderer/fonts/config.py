# Language to Standard Font Mapping Configuration
# Based on unicode script support and regional font preferences

from typing import Dict, List

# Language code to font mapping
LANGUAGE_FONT_MAPPING: Dict[str, List[str]] = {
    # Latin Script Languages
    
    # Western European Languages  
    "afrikaans": ["Arial", "Helvetica", "Times New Roman"],
    "catalan": ["Arial", "Helvetica", "Times New Roman"],
    "danish": ["Arial", "Helvetica", "Times New Roman"],
    "dutch": ["Arial", "Helvetica", "Times New Roman"],
    "english": ["Arial", "Helvetica", "Times New Roman", "Georgia"],
    "finnish": ["Arial", "Helvetica", "Times New Roman"],
    "french": ["Arial", "Helvetica", "Times New Roman"],
    "galician": ["Arial", "Helvetica", "Times New Roman"],
    "german": ["Arial", "Helvetica", "Times New Roman"],
    "icelandic": ["Arial", "Helvetica", "Times New Roman"],
    "indonesian": ["Arial", "Helvetica", "Times New Roman"],
    "italian": ["Arial", "Helvetica", "Times New Roman"],
    "malay": ["Arial", "Helvetica", "Times New Roman"],
    "norwegian": ["Arial", "Helvetica", "Times New Roman"],
    "portuguese": ["Arial", "Helvetica", "Times New Roman"],
    "spanish": ["Arial", "Helvetica", "Times New Roman"],
    "swahili": ["Arial", "Helvetica", "Times New Roman"],
    "swedish": ["Arial", "Helvetica", "Times New Roman"],
    "tagalog": ["Arial", "Helvetica", "Times New Roman"],
    "welsh": ["Arial", "Helvetica", "Times New Roman"],

    # Eastern European Languages
    "bosnian": ["Arial", "Helvetica", "Times New Roman"],
    "bulgarian": ["Arial", "Times New Roman", "Calibri"],
    "croatian": ["Arial", "Helvetica", "Times New Roman"],
    "czech": ["Arial", "Helvetica", "Times New Roman"],
    "estonian": ["Arial", "Helvetica", "Times New Roman"],
    "hungarian": ["Arial", "Helvetica", "Times New Roman"],
    "latvian": ["Arial", "Helvetica", "Times New Roman"],
    "lithuanian": ["Arial", "Helvetica", "Times New Roman"],
    "macedonian": ["Arial", "Times New Roman", "Calibri"],
    "polish": ["Arial", "Helvetica", "Times New Roman"],
    "romanian": ["Arial", "Helvetica", "Times New Roman"],
    "serbian": ["Arial", "Times New Roman", "Calibri"],
    "slovak": ["Arial", "Helvetica", "Times New Roman"],
    "slovenian": ["Arial", "Helvetica", "Times New Roman"],

    # Cyrillic Script Languages
    "belarusian": ["Arial", "Times New Roman", "Calibri", "PT Sans"],
    "russian": ["Arial", "Times New Roman", "Calibri", "PT Sans"],
    "ukrainian": ["Arial", "Times New Roman", "Calibri", "PT Sans"],

    # Non-Latin Script Languages
    
    # Arabic Script
    "arabic": ["Arial Unicode MS", "Tahoma", "Traditional Arabic", "Noto Sans Arabic"],
    "persian": ["Arial Unicode MS", "Tahoma", "Iranian Sans", "Noto Sans Arabic"],
    "urdu": ["Arial Unicode MS", "Tahoma", "Jameel Noori Nastaleeq", "Noto Sans Urdu"],

    # East Asian Languages
    "chinese_simplified": ["SimSun", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC"],
    "chinese_traditional": ["MingLiU", "Microsoft JhengHei", "PingFang TC", "Noto Sans CJK TC"],
    "japanese": ["MS Gothic", "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP"],
    "korean": ["Malgun Gothic", "Dotum", "Apple Gothic", "Noto Sans CJK KR"],

    # Indic Languages
    "hindi": ["Mangal", "Noto Sans Devanagari", "Arial Unicode MS"],
    "kannada": ["Tunga", "Noto Sans Kannada", "Arial Unicode MS"],
    "marathi": ["Mangal", "Noto Sans Devanagari", "Arial Unicode MS"],
    "nepali": ["Mangal", "Noto Sans Devanagari", "Arial Unicode MS"],
    "tamil": ["Latha", "Noto Sans Tamil", "Arial Unicode MS"],

    # Other Script Systems
    "armenian": ["Arial Armenian", "Noto Sans Armenian", "Arial Unicode MS"],
    "azerbaijani": ["Arial", "Times New Roman", "Arial Unicode MS"],  # Latin/Cyrillic mixed
    "greek": ["Arial", "Times New Roman", "Calibri", "Noto Sans Greek"],
    "hebrew": ["Arial", "Tahoma", "David", "Noto Sans Hebrew"],
    "kazakh": ["Arial", "Times New Roman", "Calibri"],  # Latin/Cyrillic mixed
    "maori": ["Arial", "Helvetica", "Times New Roman"],
    "thai": ["Tahoma", "Arial Unicode MS", "Noto Sans Thai"],
    "turkish": ["Arial", "Helvetica", "Times New Roman"],
    "vietnamese": ["Arial", "Times New Roman", "Tahoma"],
}

# Common language codes and their standardized names
LANGUAGE_ALIASES = {
    "en": "english",
    "es": "spanish", 
    "fr": "french",
    "de": "german",
    "it": "italian",
    "pt": "portuguese",
    "ru": "russian",
    "ar": "arabic",
    "ur": "urdu",
    "hi": "hindi",
    "zh": "chinese_simplified",
    "zh-cn": "chinese_simplified",
    "zh-tw": "chinese_traditional",
    "ja": "japanese",
    "ko": "korean",
    "th": "thai",
    "tr": "turkish",
    "vi": "vietnamese",
    "he": "hebrew",
    "fa": "persian",
    "uk": "ukrainian",
    "pl": "polish",
    "nl": "dutch",
    "sv": "swedish",
    "da": "danish",
    "no": "norwegian",
    "fi": "finnish",
    "cs": "czech",
    "hu": "hungarian",
    "ro": "romanian",
    "bg": "bulgarian",
    "hr": "croatian",
    "sr": "serbian",
    "sk": "slovak",
    "sl": "slovenian",
    "et": "estonian",
    "lv": "latvian",
    "lt": "lithuanian",
    "el": "greek",
}

# Universal fallback fonts that work across most systems
UNIVERSAL_FALLBACK_FONTS = [
    "Arial",
    "Helvetica", 
    "Times New Roman",
    "DejaVu Sans",
    "Liberation Sans",
    "Arial Unicode MS"
]

def get_language_fonts(language: str) -> List[str]:
    """
    Get the list of recommended fonts for a language.
    
    Args:
        language: Language code or name (case-insensitive)
        
    Returns:
        List of recommended fonts for the language, or universal fallback if not found
    """
    # Normalize language input
    lang_key = language.lower().strip()
    
    # Check if it's an alias first
    if lang_key in LANGUAGE_ALIASES:
        lang_key = LANGUAGE_ALIASES[lang_key]
    
    # Get fonts for the language
    if lang_key in LANGUAGE_FONT_MAPPING:
        return LANGUAGE_FONT_MAPPING[lang_key].copy()
    
    # Return universal fallback if language not found
    return UNIVERSAL_FALLBACK_FONTS.copy()

def get_default_font(language: str) -> str:
    """
    Get the default (first preference) font for a language.
    
    Args:
        language: Language code or name (case-insensitive)
        
    Returns:
        Default font name for the language
    """
    fonts = get_language_fonts(language)
    return fonts[0] if fonts else "Arial"

def is_language_supported(language: str) -> bool:
    """
    Check if a language is supported in the font mapping.
    
    Args:
        language: Language code or name (case-insensitive)
        
    Returns:
        True if language is supported, False otherwise
    """
    lang_key = language.lower().strip()
    
    # Check if it's an alias first
    if lang_key in LANGUAGE_ALIASES:
        lang_key = LANGUAGE_ALIASES[lang_key]
    
    return lang_key in LANGUAGE_FONT_MAPPING

def get_all_supported_languages() -> List[str]:
    """
    Get list of all supported language names.
    
    Returns:
        List of supported language names
    """
    return list(LANGUAGE_FONT_MAPPING.keys())


