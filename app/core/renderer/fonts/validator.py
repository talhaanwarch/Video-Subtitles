"""
Font validation and selection logic for different languages.
"""

import subprocess
from typing import Optional, List, NamedTuple
from dataclasses import dataclass
from .config import get_language_fonts, get_default_font, UNIVERSAL_FALLBACK_FONTS
from core.utils import logger


class FontValidationResult(NamedTuple):
    """Result of font validation process."""
    font_name: str
    is_requested_font: bool
    is_language_specific: bool
    warning_message: Optional[str] = None


def is_font_available(font_name: str) -> bool:
    """
    Check if a font is available on the system using fc-list.
    
    Args:
        font_name: Name of the font to check
        
    Returns:
        True if font is available, False otherwise
    """
    if not font_name or not font_name.strip():
        return False
        
    try:
        # Use fc-list to check available fonts
        result = subprocess.run(
            ['fc-list', ':family'], 
            capture_output=True, 
            text=True, 
            timeout=10
        )
        
        if result.returncode == 0:
            available_fonts = result.stdout.lower()
            font_name_lower = font_name.lower().strip()
            
            # Check for exact match or partial match in font family names
            font_families = [line.strip() for line in available_fonts.split('\n') if line.strip()]
            
            for family in font_families:
                # Split by comma as fc-list may return multiple names per family
                family_names = [name.strip() for name in family.split(',')]
                
                for name in family_names:
                    if font_name_lower == name.lower() or font_name_lower in name.lower():
                        return True
                        
    except (subprocess.TimeoutExpired, FileNotFoundError, OSError) as e:
        logger.warning(f"Failed to check font availability: {e}")
        
    return False


def get_best_available_font(language: str, preferred_font: Optional[str] = None) -> FontValidationResult:
    """
    Get the best available font for a language with fallback logic.
    
    Args:
        language: Target language code or name
        preferred_font: User's preferred font (optional)
        
    Returns:
        FontValidationResult with selected font and metadata
    """
    # Get recommended fonts for the language
    language_fonts = get_language_fonts(language)
    default_font = get_default_font(language)
    
    # If user specified a preferred font, check it first
    if preferred_font and preferred_font.strip():
        preferred_font = preferred_font.strip()
        
        if is_font_available(preferred_font):
            # Check if the preferred font is appropriate for the language
            if preferred_font in language_fonts:
                return FontValidationResult(
                    font_name=preferred_font,
                    is_requested_font=True,
                    is_language_specific=True
                )
            else:
                return FontValidationResult(
                    font_name=preferred_font,
                    is_requested_font=True,
                    is_language_specific=False,
                    warning_message=f"Font '{preferred_font}' is available but may not be optimal for {language} text. Consider using: {', '.join(language_fonts[:3])}"
                )
        else:
            # Preferred font not available, will fall back
            pass
    
    # Try language-specific fonts in order of preference
    for font in language_fonts:
        if is_font_available(font):
            warning = None
            
            # If user requested a different font but it's not available
            if preferred_font and preferred_font.strip() and preferred_font.strip() != font:
                warning = f"Requested font '{preferred_font}' not available. Using '{font}' which is recommended for {language}."
            
            return FontValidationResult(
                font_name=font,
                is_requested_font=(preferred_font and preferred_font.strip() == font),
                is_language_specific=True,
                warning_message=warning
            )
    
    # Try universal fallback fonts
    for font in UNIVERSAL_FALLBACK_FONTS:
        if is_font_available(font):
            warning_parts = []
            
            if preferred_font and preferred_font.strip():
                warning_parts.append(f"Requested font '{preferred_font}' not available.")
            
            warning_parts.append(f"Language-specific fonts for {language} not found: {', '.join(language_fonts)}")
            warning_parts.append(f"Using universal fallback font '{font}'.")
            
            return FontValidationResult(
                font_name=font,
                is_requested_font=False,
                is_language_specific=False,
                warning_message=" ".join(warning_parts)
            )
    
    # Last resort: use system default
    warning_msg = f"No recommended fonts available for {language}. Using system default 'Arial'."
    if preferred_font and preferred_font.strip():
        warning_msg = f"Requested font '{preferred_font}' not available. " + warning_msg
        
    return FontValidationResult(
        font_name="Arial",
        is_requested_font=False,
        is_language_specific=False,
        warning_message=warning_msg
    )


def validate_font_for_language(font_name: str, language: str) -> FontValidationResult:
    """
    Validate a specific font for a given language.
    
    Args:
        font_name: Name of the font to validate
        language: Target language code or name
        
    Returns:
        FontValidationResult with validation details
    """
    if not font_name or not font_name.strip():
        return get_best_available_font(language)
    
    return get_best_available_font(language, font_name.strip())


def get_font_installation_command(font_names: List[str]) -> str:
    """
    Generate installation commands for missing fonts on Linux.
    
    Args:
        font_names: List of font names that need to be installed
        
    Returns:
        Installation command string
    """
    # Map common fonts to their package names
    font_packages = {
        'arial': 'ttf-liberation fonts-liberation',
        'helvetica': 'ttf-liberation fonts-liberation', 
        'times new roman': 'ttf-liberation fonts-liberation',
        'calibri': 'ttf-mscorefonts-installer fonts-crosextra-caladea',
        'tahoma': 'ttf-mscorefonts-installer',
        'georgia': 'ttf-mscorefonts-installer',
        'dejavu sans': 'fonts-dejavu fonts-dejavu-core',
        'liberation sans': 'fonts-liberation',
        'noto sans arabic': 'fonts-noto fonts-noto-cjk',
        'noto sans devanagari': 'fonts-noto fonts-noto-cjk',
        'noto sans tamil': 'fonts-noto fonts-noto-cjk',
        'noto sans thai': 'fonts-noto fonts-noto-cjk',
        'noto sans cjk': 'fonts-noto-cjk fonts-noto-cjk-extra',
        'pt sans': 'fonts-paratype',
    }
    
    packages = set()
    
    for font in font_names:
        font_lower = font.lower()
        for font_key, package in font_packages.items():
            if font_key in font_lower or font_lower in font_key:
                packages.update(package.split())
                break
        else:
            # Add generic font packages for unknown fonts
            packages.update(['fonts-liberation', 'fonts-dejavu', 'fonts-noto'])
    
    if packages:
        package_list = ' '.join(sorted(packages))
        return f"sudo apt update && sudo apt install -y {package_list}"
    
    return "Download font .ttf, copy it to /usr/share/fonts/folder_name/ and run sudo fc-cache -fv, run fc-list to check if the font is installed."


