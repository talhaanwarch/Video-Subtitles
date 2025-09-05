# Font Installation Guide for Linux

This guide explains how to install fonts for different languages on Linux systems to ensure proper subtitle rendering in the Video Subtitles application.

## Overview

The Video Subtitles application automatically selects appropriate fonts based on the target translation language. However, some fonts may not be available on your system by default. This guide will help you install the necessary fonts.

## Quick Installation Commands

### Universal Font Package (Recommended)
Install the most commonly used font packages that support multiple languages:

```bash
sudo apt update
sudo apt install -y fonts-liberation fonts-dejavu fonts-noto fonts-noto-cjk fonts-noto-cjk-extra
```

This will install:
- Liberation fonts (Arial, Times New Roman, Helvetica alternatives)
- DejaVu fonts (good Unicode support)
- Noto fonts (comprehensive language support including CJK)

## Language-Specific Font Installation

### Western European Languages
For languages like English, French, German, Spanish, Italian, Portuguese, Dutch, etc.:

```bash
sudo apt update
sudo apt install -y fonts-liberation fonts-dejavu
```

### Eastern European Languages
For languages like Polish, Czech, Hungarian, Romanian, Bulgarian, etc.:

```bash
sudo apt update
sudo apt install -y fonts-liberation fonts-dejavu fonts-liberation2
```

### Cyrillic Script Languages (Russian, Ukrainian, Belarusian)
```bash
sudo apt update
sudo apt install -y fonts-liberation fonts-dejavu fonts-paratype
```

### Arabic Script Languages (Arabic, Persian, Urdu)
```bash
sudo apt update
sudo apt install -y fonts-noto fonts-noto-unhinted fonts-amiri fonts-scheherazade
```

### East Asian Languages

#### Chinese (Simplified & Traditional)
```bash
sudo apt update
sudo apt install -y fonts-noto-cjk fonts-wqy-microhei fonts-wqy-zenhei
```

#### Japanese
```bash
sudo apt update
sudo apt install -y fonts-noto-cjk fonts-takao fonts-ipafont
```

#### Korean
```bash
sudo apt update
sudo apt install -y fonts-noto-cjk fonts-nanum fonts-baekmuk
```

### Indic Languages (Hindi, Tamil, Kannada, etc.)
```bash
sudo apt update
sudo apt install -y fonts-noto fonts-indic fonts-lohit-deva fonts-lohit-taml
```

### Other Script Systems

#### Thai
```bash
sudo apt update
sudo apt install -y fonts-noto fonts-thai-tlwg
```

#### Hebrew
```bash
sudo apt update
sudo apt install -y fonts-noto fonts-culmus
```

#### Greek
```bash
sudo apt update
sudo apt install -y fonts-liberation fonts-dejavu fonts-gfs-complutum
```

## Microsoft Core Fonts (Optional)
If you need exact Microsoft font compatibility (Arial, Times New Roman, etc.):

```bash
sudo apt update
sudo apt install -y ttf-mscorefonts-installer
```

**Note**: This requires accepting a license agreement during installation.

## Verifying Font Installation

After installing fonts, you can verify they are available:

```bash
# List all installed fonts
fc-list

# Check for a specific font family
fc-list | grep -i "arial"
fc-list | grep -i "noto"

# Refresh font cache (usually automatic)
sudo fc-cache -fv
```

## Troubleshooting

### Font Not Found Issues
1. **Refresh font cache**: `sudo fc-cache -fv`
2. **Restart applications**: Close and reopen the Video Subtitles application
3. **Check font names**: Use `fc-list` to see exact font family names
4. **System reboot**: In rare cases, a reboot may be needed for fonts to be fully recognized

### Permission Issues
If you encounter permission errors:
```bash
sudo chmod 644 /usr/share/fonts/truetype/*/*
sudo fc-cache -fv
```

### Alternative Font Sources

#### Flatpak Font Access
If using Flatpak applications, you might need to grant font access:
```bash
flatpak override --user --filesystem=~/.local/share/fonts
flatpak override --user --filesystem=/usr/share/fonts:ro
```

#### Manual Font Installation
To install fonts manually:
1. Download font files (.ttf, .otf)
2. Create user font directory: `mkdir -p ~/.local/share/fonts`
3. Copy fonts: `cp *.ttf ~/.local/share/fonts/`
4. Refresh cache: `fc-cache -fv`

## Font Quality and Rendering

### For Better Font Rendering
Install additional rendering packages:
```bash
sudo apt install -y fontconfig-config fonts-dejavu-core fonts-freefont-ttf
```

### Configure Font Rendering
Edit `/etc/fonts/local.conf` or `~/.config/fontconfig/fonts.conf` for advanced font configuration.

## Language-Specific Recommendations

| Language | Recommended Fonts | Package Names |
|----------|-------------------|---------------|
| English | Arial, Liberation Sans | `fonts-liberation` |
| Spanish | Arial, Liberation Sans | `fonts-liberation` |
| French | Arial, Liberation Sans | `fonts-liberation` |
| German | Arial, Liberation Sans | `fonts-liberation` |
| Russian | Arial, PT Sans | `fonts-liberation fonts-paratype` |
| Arabic | Noto Sans Arabic, Amiri | `fonts-noto fonts-amiri` |
| Chinese | Noto Sans CJK, WenQuanYi | `fonts-noto-cjk fonts-wqy-microhei` |
| Japanese | Noto Sans CJK JP, Takao | `fonts-noto-cjk fonts-takao` |
| Korean | Noto Sans CJK KR, Nanum | `fonts-noto-cjk fonts-nanum` |
| Hindi | Noto Sans Devanagari, Lohit | `fonts-noto fonts-lohit-deva` |
| Thai | Noto Sans Thai, TlwgTypewriter | `fonts-noto fonts-thai-tlwg` |
| Hebrew | Noto Sans Hebrew, Culmus | `fonts-noto fonts-culmus` |
| Urdu | Noto Sans Urdu, Jameel | `fonts-noto fonts-urdu-web` |

## Automatic Font Selection

The Video Subtitles application will automatically:
1. **Use specified font** if available and valid for the language
2. **Select language-appropriate font** if no font is specified
3. **Fallback gracefully** to universal fonts if language-specific fonts are missing
4. **Provide installation instructions** in logs when fonts are missing

## System Requirements

- **Operating System**: Ubuntu 18.04+, Debian 9+, or compatible Linux distributions
- **Package Manager**: apt (for Debian/Ubuntu-based systems)
- **Dependencies**: fontconfig package (usually pre-installed)

For other Linux distributions:
- **Fedora/RHEL**: Use `dnf install` instead of `apt install`
- **Arch Linux**: Use `pacman -S` instead of `apt install`
- **OpenSUSE**: Use `zypper install` instead of `apt install`

## Support

If you encounter font-related issues:
1. Check the application logs for font warnings
2. Verify font installation with `fc-list`
3. Try the universal font installation command
4. Report persistent issues with system details

The application will always provide fallback fonts, so subtitle generation will work even with missing fonts, though display quality may vary.