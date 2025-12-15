/**
 * Audio Recorder Service
 * 
 * Wrapper around expo-av for recording audio.
 * Handles permissions, recording state, and audio buffer extraction.
 */

import { Audio } from 'expo-av';
import { RecordingState } from '../../types/speech';

// Recording options optimized for speech
const RECORDING_OPTIONS: Audio.RecordingOptions = {
  isMeteringEnabled: true,
  android: {
    extension: '.wav',
    outputFormat: Audio.AndroidOutputFormat.DEFAULT,
    audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
    sampleRate: 44100,
    numberOfChannels: 1,
    bitRate: 128000,
  },
  ios: {
    extension: '.wav',
    outputFormat: Audio.IOSOutputFormat.LINEARPCM,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: 44100,
    numberOfChannels: 1,
    bitRate: 128000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 128000,
  },
};

let currentRecording: Audio.Recording | null = null;

/**
 * Request microphone permissions.
 */
export async function requestPermissions(): Promise<boolean> {
  try {
    const { status } = await Audio.requestPermissionsAsync();
    return status === 'granted';
  } catch (error) {
    console.error('Error requesting audio permissions:', error);
    return false;
  }
}

/**
 * Check if we have microphone permissions.
 */
export async function hasPermissions(): Promise<boolean> {
  try {
    const { status } = await Audio.getPermissionsAsync();
    return status === 'granted';
  } catch (error) {
    return false;
  }
}

/**
 * Start recording audio.
 */
export async function startRecording(): Promise<{ success: boolean; error?: string }> {
  try {
    // Check permissions
    const hasPerms = await hasPermissions();
    if (!hasPerms) {
      const granted = await requestPermissions();
      if (!granted) {
        return { success: false, error: 'Microphone permission denied' };
      }
    }
    
    // Configure audio mode
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });
    
    // Stop any existing recording
    if (currentRecording) {
      try {
        await currentRecording.stopAndUnloadAsync();
      } catch (e) {
        // Ignore errors from stopping old recording
      }
      currentRecording = null;
    }
    
    // Start new recording
    const { recording } = await Audio.Recording.createAsync(RECORDING_OPTIONS);
    currentRecording = recording;
    
    return { success: true };
  } catch (error) {
    console.error('Error starting recording:', error);
    return { success: false, error: 'Failed to start recording' };
  }
}

/**
 * Stop recording and get the audio file URI.
 */
export async function stopRecording(): Promise<{ uri: string | null; duration: number; error?: string }> {
  if (!currentRecording) {
    return { uri: null, duration: 0, error: 'No active recording' };
  }
  
  try {
    // Get status BEFORE stopping (duration is lost after unload)
    const statusBeforeStop = await currentRecording.getStatusAsync();
    const duration = statusBeforeStop.isRecording ? statusBeforeStop.durationMillis || 0 : 0;
    
    await currentRecording.stopAndUnloadAsync();
    
    const uri = currentRecording.getURI();
    
    console.log('[AudioRecorder] Recording stopped', { uri, duration });
    
    // Reset audio mode
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    });
    
    currentRecording = null;
    
    return { uri, duration };
  } catch (error) {
    console.error('Error stopping recording:', error);
    currentRecording = null;
    return { uri: null, duration: 0, error: 'Failed to stop recording' };
  }
}

/**
 * Cancel the current recording without saving.
 */
export async function cancelRecording(): Promise<void> {
  if (currentRecording) {
    try {
      await currentRecording.stopAndUnloadAsync();
    } catch (e) {
      // Ignore errors
    }
    currentRecording = null;
  }
  
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
  });
}

/**
 * Get current recording status.
 */
export async function getRecordingStatus(): Promise<RecordingState> {
  if (!currentRecording) {
    return { isRecording: false, duration: 0, uri: null };
  }
  
  try {
    const status = await currentRecording.getStatusAsync();
    return {
      isRecording: status.isRecording,
      duration: status.durationMillis || 0,
      uri: currentRecording.getURI(),
    };
  } catch (error) {
    return { isRecording: false, duration: 0, uri: null };
  }
}

/**
 * Play audio from URI.
 */
export async function playAudio(uri: string): Promise<Audio.Sound> {
  const { sound } = await Audio.Sound.createAsync({ uri });
  await sound.playAsync();
  return sound;
}

/**
 * Play audio and wait for completion.
 */
export async function playAudioAndWait(uri: string): Promise<void> {
  const sound = await playAudio(uri);
  
  return new Promise((resolve) => {
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) {
        sound.unloadAsync();
        resolve();
      }
    });
  });
}

/**
 * Get duration of an audio file.
 */
export async function getAudioDuration(uri: string): Promise<number> {
  try {
    const { sound, status } = await Audio.Sound.createAsync({ uri });
    const duration = status.isLoaded ? status.durationMillis || 0 : 0;
    await sound.unloadAsync();
    return duration;
  } catch (error) {
    console.error('Error getting audio duration:', error);
    return 0;
  }
}

import { decodeWavFile } from './wav-decoder';

/**
 * Extract audio samples from a recorded WAV file.
 * Uses pure JS WAV decoding - no native modules needed.
 * 
 * @param uri - File URI from expo-av recording
 * @returns Float32Array of normalized audio samples (-1 to 1)
 */
export async function extractAudioBuffer(uri: string): Promise<Float32Array> {
  try {
    const { samples } = await decodeWavFile(uri);
    return samples;
  } catch (error) {
    console.error('Error extracting audio buffer:', error);
    return new Float32Array(0);
  }
}

/**
 * Extract audio with metadata from a recorded WAV file.
 */
export async function extractAudioWithMetadata(uri: string): Promise<{
  samples: Float32Array;
  sampleRate: number;
  duration: number;
}> {
  return decodeWavFile(uri);
}

