#!/bin/bash

# Script to download Noto Fonts for subtitle rendering
# This script downloads the complete Noto fonts collection and handles nested directory structure

# Note: Removed 'set -e' to allow graceful handling of font processing errors

FONT_DIR="/usr/share/fonts/truetype/custom"
TEMP_DIR="/tmp/font_downloads"
NOTO_URL="https://github.com/notofonts/notofonts.github.io/archive/refs/tags/noto-monthly-release-2025.10.01.zip"
# Check if we're in a Docker environment or local environment
if [ -d "/app/fonts" ]; then
    LOCAL_FONTS_DIR="/app/fonts"
else
    LOCAL_FONTS_DIR="$(dirname "$(dirname "$0")")/fonts"
fi
NOTO_ZIP_NAME="notofonts.github.io-noto-monthly-release-2025.10.01.zip"

echo "Setting up font download environment..."

# Create directories
mkdir -p "$FONT_DIR"
mkdir -p "$TEMP_DIR"

# Install required tools
apt-get update
apt-get install -y wget unzip

echo "Preparing Noto Fonts collection..."

# Check if zip file exists locally first
if [ -f "$LOCAL_FONTS_DIR/$NOTO_ZIP_NAME" ]; then
    echo "✓ Found local copy of Noto fonts: $LOCAL_FONTS_DIR/$NOTO_ZIP_NAME"
    echo "Using local copy instead of downloading..."
    cp "$LOCAL_FONTS_DIR/$NOTO_ZIP_NAME" "$TEMP_DIR/noto-fonts.zip" || {
        echo "Failed to copy local Noto fonts"
        exit 1
    }
else
    echo "Local copy not found, downloading Noto fonts from: $NOTO_URL"
    wget -q -O "$TEMP_DIR/noto-fonts.zip" "$NOTO_URL" || {
        echo "Failed to download Noto fonts"
        exit 1
    }
fi

# Extract the archive
echo "Extracting Noto fonts..."
if ! unzip -q "$TEMP_DIR/noto-fonts.zip" -d "$TEMP_DIR"; then
    echo "❌ Failed to extract Noto fonts"
    exit 1
fi

# Find the extracted directory
EXTRACTED_DIR=$(find "$TEMP_DIR" -maxdepth 1 -type d -name "notofonts.github.io-*" | head -1)

if [ -z "$EXTRACTED_DIR" ]; then
    echo "Could not find extracted Noto fonts directory"
    exit 1
fi

echo "Found extracted directory: $EXTRACTED_DIR"

# Function to copy fonts with preference system to avoid duplicates
copy_fonts_with_preference() {
    local source_dir="$1"
    local dest_dir="$2"
    local max_fonts=2000  # Increased limit to preserve language coverage
    
    echo "Copying fonts with smart selection for language coverage..."
    
    # Priority order for font selection (prefer googlefonts > hinted > full > unhinted)
    # Include variable fonts with lower priority since they're larger but more flexible
    local priorities=("googlefonts/ttf" "hinted/ttf" "full/ttf" "googlefonts/otf" "hinted/otf" "full/otf" "unhinted/ttf" "unhinted/otf" "googlefonts/variable-ttf" "full/variable-ttf" "full/slim-variable-ttf" "unhinted/variable-ttf" "unhinted/slim-variable-ttf")
    
    # Define essential fonts that should always be included (major languages and scripts)
    # This ensures coverage for: Latin, Arabic, Chinese/Japanese/Korean, Hindi/Devanagari,
    # Cyrillic/Russian, Greek, Hebrew, Thai, Emojis, Math, and Music symbols
    local essential_fonts=(
        "NotoSans" "NotoSerif" "NotoMono" "NotoMusic" "NotoMath" "NotoColorEmoji" "NotoEmoji"
        "NotoSansArabic" "NotoSerifArabic" "NotoNaskhArabic" "NotoKufi"
        "NotoSansCJK" "NotoSerifCJK" "NotoSansTC" "NotoSansSC" "NotoSansJP" "NotoSansKR"
        "NotoSansDevanagari" "NotoSerifDevanagari" "NotoSansHindi" 
        "NotoSansCyrillic" "NotoSerifCyrillic" "NotoSansRussian"
        "NotoSansLatin" "NotoSerifLatin" "NotoSansGreek" "NotoSerifGreek"
        "NotoSansHebrew" "NotoSerifHebrew" "NotoSansThai" "NotoSerifThai"
    )
    
    # First, collect all unique font families
    echo "  Collecting font families with priority-based selection..."
    local all_families
    all_families=$(find "$source_dir" -name "*.ttf" -o -name "*.otf" 2>/dev/null | sed 's/.*\///' | sed 's/\[.*\]\.\(ttf\|otf\)$//' | sed 's/-[^-]*\.\(ttf\|otf\)$//' | sort | uniq)
    
    if [ -z "$all_families" ]; then
        echo "  ⚠ No font families found in $source_dir"
        return 0
    fi
    
    # Create prioritized list: essential fonts first, then others
    local families=""
    
    # Add essential fonts first
    echo "  Prioritizing essential language fonts..."
    for essential in "${essential_fonts[@]}"; do
        local matching=$(echo "$all_families" | grep -i "^$essential" || true)
        if [ -n "$matching" ]; then
            families="$families $matching"
        fi
    done
    
    # Add remaining fonts (excluding those already added)
    echo "  Adding additional language coverage..."
    local remaining=$(echo "$all_families" | grep -v -E "$(echo "${essential_fonts[@]}" | tr ' ' '|' | sed 's/|/\\|/g')" || echo "$all_families")
    families="$families $remaining"
    
    # Remove duplicates and limit if necessary
    families=$(echo $families | tr ' ' '\n' | sort | uniq)
    
    local copied_count=0
    local skipped_count=0
    
    for family in $families; do
        local found_font=false
        
        # Try each priority directory in order
        for priority in "${priorities[@]}"; do
            # Find fonts matching this family in this priority directory (including variable fonts)
            local font_files=$(find "$source_dir" -path "*/$priority/$family*.ttf" -o -path "*/$priority/$family*.otf" -o -path "*/$priority/$family*[*].ttf" 2>/dev/null)
            
            if [ -n "$font_files" ]; then
                echo "  Found $family fonts in $priority directory"
                while IFS= read -r font_file; do
                    if [ -f "$font_file" ]; then
                        local font_name=$(basename "$font_file")
                        if [ ! -f "$dest_dir/$font_name" ]; then
                            # Check if this is an essential font (no limits for essential fonts)
                            local is_essential=false
                            for essential in "${essential_fonts[@]}"; do
                                if echo "$family" | grep -qi "$essential"; then
                                    is_essential=true
                                    break
                                fi
                            done
                            
                            # Apply limit only to non-essential fonts
                            if [ "$is_essential" = false ] && [ "$copied_count" -ge "$max_fonts" ]; then
                                echo "    ⚠ Reached font limit ($max_fonts) for non-essential fonts, prioritizing language coverage..."
                                break 3  # Break out of all loops
                            fi
                            
                            if cp "$font_file" "$dest_dir/" 2>/dev/null; then
                                echo "    ✓ Copied: $font_name $([ "$is_essential" = true ] && echo '[ESSENTIAL]' || echo '')"
                                copied_count=$((copied_count + 1))
                            else
                                echo "    ⚠ Failed to copy: $font_name"
                            fi
                        else
                            echo "    - Skipped (already exists): $font_name"
                            skipped_count=$((skipped_count + 1))
                        fi
                    fi
                done <<< "$font_files"
                found_font=true
                break  # Found fonts for this family in this priority, move to next family
            fi
        done
        
        # If no font found in priority directories, copy from any available location
        if [ "$found_font" = false ]; then
            local any_fonts=$(find "$source_dir" -name "$family*.ttf" -o -name "$family*.otf" -o -name "$family*[*].ttf" | head -3)
            if [ -n "$any_fonts" ]; then
                echo "  Found $family fonts in fallback location"
                while IFS= read -r font_file; do
                    if [ -f "$font_file" ]; then
                        local font_name=$(basename "$font_file")
                        if [ ! -f "$dest_dir/$font_name" ]; then
                            # Check if this is an essential font (no limits for essential fonts)
                            local is_essential=false
                            for essential in "${essential_fonts[@]}"; do
                                if echo "$family" | grep -qi "$essential"; then
                                    is_essential=true
                                    break
                                fi
                            done
                            
                            # Apply limit only to non-essential fonts
                            if [ "$is_essential" = false ] && [ "$copied_count" -ge "$max_fonts" ]; then
                                echo "    ⚠ Reached font limit ($max_fonts) for non-essential fonts..."
                                break 2  # Break out of nested loops
                            fi
                            
                            if cp "$font_file" "$dest_dir/" 2>/dev/null; then
                                echo "    ✓ Copied (fallback): $font_name $([ "$is_essential" = true ] && echo '[ESSENTIAL]' || echo '')"
                                copied_count=$((copied_count + 1))
                            else
                                echo "    ⚠ Failed to copy (fallback): $font_name"
                            fi
                        fi
                    fi
                done <<< "$any_fonts"
            fi
        fi
    done
    
    echo "  Summary: Copied $copied_count fonts (including essential language fonts), skipped $skipped_count duplicates"
}

# Copy fonts using the preference system
copy_fonts_with_preference "$EXTRACTED_DIR" "$FONT_DIR"

# Count the number of fonts copied
TTF_COUNT=$(find "$FONT_DIR" -name "*.ttf" | wc -l)
OTF_COUNT=$(find "$FONT_DIR" -name "*.otf" | wc -l)
VARIABLE_COUNT=$(find "$FONT_DIR" -name "*[wght]*" | wc -l)
TOTAL_COUNT=$((TTF_COUNT + OTF_COUNT))

echo "✓ Font installation summary:"
echo "  - TTF fonts: $TTF_COUNT"
echo "  - OTF fonts: $OTF_COUNT"
echo "  - Variable fonts: $VARIABLE_COUNT"
echo "  - Total fonts: $TOTAL_COUNT"

# Verify minimum font count (Noto collection should have hundreds of fonts)
if [ "$TOTAL_COUNT" -lt 50 ]; then
    echo "⚠️  Warning: Expected more fonts in the Noto collection (found: $TOTAL_COUNT)"
    echo "   This might indicate an issue with the download or extraction process."
else
    echo "✅ Font count looks good ($TOTAL_COUNT fonts installed)"
fi

# Clean up
echo "Cleaning up temporary files..."
rm -rf "$TEMP_DIR"

# Update font cache
echo "Updating font cache..."
fc-cache -fv > /dev/null 2>&1 || {
    echo "⚠️  Warning: Failed to update font cache, fonts might not be immediately available"
}

# Verify fonts are accessible via fontconfig
echo "Verifying font accessibility..."
AVAILABLE_NOTO=$(fc-list | grep -i "noto" | wc -l)
if [ "$AVAILABLE_NOTO" -gt 0 ]; then
    echo "✅ Successfully installed $AVAILABLE_NOTO Noto fonts (accessible via fc-list)"
    
    # Show sample of installed fonts
    echo ""
    echo "Sample of installed Noto fonts:"
    fc-list | grep -i "noto" | head -10 | while read line; do
        echo "  $line"
    done
else
    echo "❌ Warning: No Noto fonts found in system font cache"
    echo "   Fonts were copied but may not be properly registered"
fi

# Check for common font families that should be available
echo ""
echo "Checking for essential Noto font families:"
for family in "Noto Sans" "Noto Serif" "Noto Color Emoji" "Noto Music" "Noto Math"; do
    if fc-list | grep -q "$family"; then
        echo "  ✓ $family: Available"
    else
        echo "  - $family: Not found"
    fi
done

echo ""
if [ "$TOTAL_COUNT" -gt 0 ]; then
    echo "🎉 Font download and installation completed successfully!"
    echo "   Fonts are installed in: $FONT_DIR"
    exit 0
else
    echo "⚠️  No fonts were installed, but continuing anyway..."
    echo "   Check the font source or network connectivity"
    exit 0  # Don't fail the build for font issues
fi


