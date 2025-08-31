import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export async function getVideoDuration(filePath: string): Promise<number> {
  try {
    const { stdout } = await execAsync(`ffprobe -v quiet -show_entries format=duration -of csv=p=0 "${filePath}"`);
    const duration = parseFloat(stdout.trim());
    
    if (isNaN(duration)) {
      throw new Error('Could not parse video duration');
    }
    
    return Math.round(duration);
  } catch (error) {
    console.error('Error getting video duration:', error);
    throw new Error('Failed to get video duration');
  }
}