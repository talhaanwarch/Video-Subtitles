import sys
import subprocess
import json

def main():
    """
    Main function to calculate SubER and WER by wrapping the 'suber' 
    command-line tool from the 'subtitle-edit-rate' package.
    """
    # --- File Paths ---
    # The script is hardcoded to use these file names for simplicity.
    # You can change these values to point to your actual files.
    reference_path = 'reference.srt'
    hypothesis_path = 'hypothesis.srt'
    
    # --- Command Construction ---
    # We will first try to request both the main SubER score and the standard WER.
    # If WER fails due to segment count mismatch, we'll fall back to just SubER.
    command_with_wer = [
        'suber',
        '-R', reference_path,
        '-H', hypothesis_path,
        '--metrics', 'SubER', 'WER'
    ]
    
    command_suber_only = [
        'suber',
        '-R', reference_path,
        '-H', hypothesis_path,
        '--metrics', 'SubER'
    ]
    
    print("Running the 'suber' tool...")
    print(f"Command: {' '.join(command_with_wer)}")

    # --- Execute the SubER tool as a subprocess ---
    # First try with both metrics
    try:
        result = subprocess.run(
            command_with_wer,
            capture_output=True, # Capture stdout and stderr
            text=True,           # Decode stdout/stderr as text using default encoding
            check=True,          # Raise CalledProcessError if return code is non-zero
            encoding='utf-8'     # Explicitly set encoding for cross-platform compatibility
        )
        
        # --- Parse and Print the JSON Results ---
        try:
            # The output of the suber tool is a JSON formatted string
            scores = json.loads(result.stdout)
            
            print("\n--- Subtitle Quality Results ---")
            
            if "SubER" in scores:
                # SubER is an edit rate, so a lower score is better.
                print(f"SubER Score: {scores['SubER']:.3f}")
            
            if "WER" in scores:
                # WER is the Word Error Rate. suber provides it as a float,
                # so we can format it as a percentage. Lower is better.
                print(f"WER:         {scores['WER']:.1f}%")

            print("----------------------------------\n")
            print("Note: For both metrics, lower scores indicate higher quality.")

        except json.JSONDecodeError:
            print("\n--- ERROR ---", file=sys.stderr)
            print("Failed to parse the JSON output from the 'suber' tool.", file=sys.stderr)
            print("Raw output received:", file=sys.stderr)
            print(result.stdout, file=sys.stderr)
            sys.exit(1)
            
    except FileNotFoundError:
        print("\n--- ERROR: 'suber' command not found ---", file=sys.stderr)
        print("The 'subtitle-edit-rate' package does not seem to be installed or is not in your system's PATH.", file=sys.stderr)
        print("Please install it by running: pip install subtitle-edit-rate", file=sys.stderr)
        sys.exit(1)
    except subprocess.CalledProcessError as e:
        # Check if the error is due to segment count mismatch for WER
        if e.stderr and "assumes same number of segments" in e.stderr:
            print("\n--- WER requires same number of segments, falling back to SubER only ---")
            print(f"Fallback Command: {' '.join(command_suber_only)}")
            
            try:
                # Try again with just SubER
                result = subprocess.run(
                    command_suber_only,
                    capture_output=True,
                    text=True,
                    check=True,
                    encoding='utf-8'
                )
                
                # Parse and print results for SubER only
                try:
                    scores = json.loads(result.stdout)
                    
                    print("\n--- Subtitle Quality Results ---")
                    
                    if "SubER" in scores:
                        print(f"SubER Score: {scores['SubER']:.3f}")
                    
                    print("WER:         N/A (segment count mismatch)")
                    print("----------------------------------\n")
                    print("Note: SubER score - lower indicates higher quality.")
                    print("WER could not be calculated due to different number of segments")
                    print("between hypothesis and reference files.")
                    
                except json.JSONDecodeError:
                    print("\n--- ERROR ---", file=sys.stderr)
                    print("Failed to parse the JSON output from the 'suber' tool.", file=sys.stderr)
                    print("Raw output received:", file=sys.stderr)
                    print(result.stdout, file=sys.stderr)
                    sys.exit(1)
                    
            except subprocess.CalledProcessError as fallback_error:
                print("\n--- ERROR: Even SubER-only command failed ---", file=sys.stderr)
                print(f"Return Code: {fallback_error.returncode}", file=sys.stderr)
                print("\n--- Tool's Error Output (stderr) ---", file=sys.stderr)
                print(fallback_error.stderr if fallback_error.stderr else "No error output captured.", file=sys.stderr)
                print("--------------------------------------", file=sys.stderr)
                sys.exit(1)
        else:
            # Original error handling for other types of errors
            print("\n--- ERROR: The 'suber' tool returned an error ---", file=sys.stderr)
            print(f"Return Code: {e.returncode}", file=sys.stderr)
            print("\n--- Tool's Error Output (stderr) ---", file=sys.stderr)
            print(e.stderr if e.stderr else "No error output captured.", file=sys.stderr)
            print("--------------------------------------", file=sys.stderr)
            print("\nPlease check that your SRT files exist, are properly formatted, and are not empty.", file=sys.stderr)
            sys.exit(1)
    except Exception as e:
        print(f"\nAn unexpected error occurred: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()

