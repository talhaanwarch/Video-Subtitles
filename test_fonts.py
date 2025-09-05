#!/usr/bin/env python3

import sys
sys.path.append('./app')

try:
    from core.renderer.fonts import get_language_fonts, get_default_font, validate_font_for_language
    print('✓ Font module imports successfully')
    
    # Test language font mapping
    fonts = get_language_fonts('urdu')
    print(f'✓ Urdu fonts: {fonts}')
    
    default_font = get_default_font('chinese_simplified')
    print(f'✓ Chinese default font: {default_font}')
    
    # Test validation (will use system fonts)
    result = validate_font_for_language('Arial', 'english')
    print(f'✓ Font validation result: {result.font_name}, warnings: {result.warning_message}')
    
    # Test models import
    from models import TranslatorConfig
    config = TranslatorConfig(enabled=True, target_language='urdu', font_name='Tahoma')
    print(f'✓ TranslatorConfig with font: {config.font_name}')
    
    print('✓ All font functionality working correctly!')
    
except Exception as e:
    print(f'✗ Error: {e}')
    import traceback
    traceback.print_exc()