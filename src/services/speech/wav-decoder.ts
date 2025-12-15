/**
 * Pure JavaScript WAV File Decoder
 * 
 * Parses WAV files recorded by expo-av and extracts raw audio samples.
 * WAV format is simple: 44-byte header + raw PCM data.
 */

// Use legacy API for SDK 54 compatibility (readAsStringAsync deprecated in new API)
import * as FileSystem from 'expo-file-system/legacy';

/**
 * Pure JS base64 decoder (React Native compatible)
 */
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64(base64: string): Uint8Array {
  // Remove any whitespace/newlines
  const cleaned = base64.replace(/[\s\r\n]/g, '');
  
  // Calculate output length (accounting for padding)
  let outputLength = Math.floor(cleaned.length * 3 / 4);
  if (cleaned.endsWith('==')) outputLength -= 2;
  else if (cleaned.endsWith('=')) outputLength -= 1;
  
  const bytes = new Uint8Array(outputLength);
  let byteIndex = 0;
  
  for (let i = 0; i < cleaned.length; i += 4) {
    const a = BASE64_CHARS.indexOf(cleaned[i]);
    const b = BASE64_CHARS.indexOf(cleaned[i + 1]);
    const c = BASE64_CHARS.indexOf(cleaned[i + 2]);
    const d = BASE64_CHARS.indexOf(cleaned[i + 3]);
    
    // Combine 4 6-bit values into 3 bytes
    if (byteIndex < outputLength) bytes[byteIndex++] = (a << 2) | (b >> 4);
    if (byteIndex < outputLength) bytes[byteIndex++] = ((b & 15) << 4) | (c >> 2);
    if (byteIndex < outputLength) bytes[byteIndex++] = ((c & 3) << 6) | d;
  }
  
  return bytes;
}

interface WavHeader {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  dataSize: number;
  dataOffset: number;  // Byte offset where audio data starts
}

/**
 * Read 4-char chunk ID from buffer
 */
function readChunkId(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

/**
 * Parse WAV file header to get audio properties.
 * Properly walks through all chunks to handle variable-size fmt chunks.
 */
function parseWavHeader(buffer: ArrayBuffer): WavHeader {
  const view = new DataView(buffer);
  const chunksFound: string[] = [];
  
  console.log(`[WAV Decoder] Parsing buffer of ${buffer.byteLength} bytes`);
  
  // Verify RIFF header
  const riff = readChunkId(view, 0);
  if (riff !== 'RIFF') {
    // Check for CAF format (iOS sometimes uses this)
    if (riff === 'caff') {
      throw new Error('File is CAF format (not WAV) - iOS Core Audio Format not supported');
    }
    throw new Error(`Invalid WAV file: expected RIFF header, got "${riff}"`);
  }
  
  const fileSize = view.getUint32(4, true);
  console.log(`[WAV Decoder] RIFF file size: ${fileSize}`);
  
  // Verify WAVE format
  const wave = readChunkId(view, 8);
  if (wave !== 'WAVE') {
    throw new Error(`Invalid WAV file: expected WAVE format, got "${wave}"`);
  }
  
  // Walk through chunks starting at byte 12
  let offset = 12;
  let sampleRate = 0;
  let numChannels = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;
  
  while (offset < buffer.byteLength - 8) {
    const chunkId = readChunkId(view, offset);
    const chunkSize = view.getUint32(offset + 4, true);
    chunksFound.push(`${chunkId}(${chunkSize}@${offset})`);
    
    console.log(`[WAV Decoder] Chunk: "${chunkId}" size=${chunkSize} at offset=${offset}`);
    
    if (chunkId === 'fmt ') {
      // Parse fmt chunk - audio format info starts at offset + 8
      const audioFormat = view.getUint16(offset + 8, true);
      numChannels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      // byte rate at offset + 16 (4 bytes)
      // block align at offset + 20 (2 bytes)
      bitsPerSample = view.getUint16(offset + 22, true);
      console.log(`[WAV Decoder] fmt: format=${audioFormat}, channels=${numChannels}, rate=${sampleRate}, bits=${bitsPerSample}`);
    } else if (chunkId === 'data') {
      dataOffset = offset + 8;
      dataSize = chunkSize;
      console.log(`[WAV Decoder] Found data chunk at offset ${dataOffset}, size ${dataSize}`);
      break; // Found data, we're done
    }
    
    // Move to next chunk (chunk header is 8 bytes + chunk data)
    // Chunks are word-aligned, so if size is odd, skip an extra byte
    const paddedSize = chunkSize + (chunkSize % 2);
    offset += 8 + paddedSize;
    
    // Safety check for corrupt files
    if (chunkSize > buffer.byteLength || offset < 0) {
      console.log(`[WAV Decoder] Invalid chunk, stopping. Chunks so far: ${chunksFound.join(', ')}`);
      break;
    }
  }
  
  if (dataOffset < 0) {
    console.log(`[WAV Decoder] No data chunk found. Chunks: ${chunksFound.join(', ')}`);
    throw new Error(`Invalid WAV file: missing data chunk (found: ${chunksFound.join(', ')})`);
  }
  
  if (sampleRate === 0) {
    throw new Error(`Invalid WAV file: no fmt chunk found (found: ${chunksFound.join(', ')})`);
  }
  
  return {
    sampleRate,
    numChannels,
    bitsPerSample,
    dataSize,
    dataOffset,
  };
}

/**
 * Extract audio samples from WAV buffer.
 * Returns Float32Array with samples normalized to -1 to 1 range.
 */
function extractSamples(buffer: ArrayBuffer, header: WavHeader): Float32Array {
  const view = new DataView(buffer);
  
  // Use the data offset from the header (already parsed)
  const dataOffset = header.dataOffset;
  
  const bytesPerSample = header.bitsPerSample / 8;
  const numSamples = header.dataSize / bytesPerSample / header.numChannels;
  const samples = new Float32Array(numSamples);
  
  for (let i = 0; i < numSamples; i++) {
    const offset = dataOffset + (i * header.numChannels * bytesPerSample);
    
    let sample: number;
    
    if (header.bitsPerSample === 16) {
      // 16-bit signed integer
      sample = view.getInt16(offset, true) / 32768;
    } else if (header.bitsPerSample === 8) {
      // 8-bit unsigned integer
      sample = (view.getUint8(offset) - 128) / 128;
    } else if (header.bitsPerSample === 32) {
      // 32-bit float
      sample = view.getFloat32(offset, true);
    } else {
      throw new Error(`Unsupported bits per sample: ${header.bitsPerSample}`);
    }
    
    samples[i] = sample;
  }
  
  return samples;
}

/**
 * Decode a WAV file from URI and return audio samples.
 * 
 * @param uri - File URI from expo-av recording
 * @returns Object with samples (Float32Array) and sample rate
 */
export async function decodeWavFile(uri: string): Promise<{
  samples: Float32Array;
  sampleRate: number;
  duration: number;
}> {
  try {
    // Read file as base64 - use string literal for compatibility
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: 'base64' as FileSystem.EncodingType,
    });
    
    // Convert base64 to ArrayBuffer using pure JS decoder (React Native compatible)
    const bytes = decodeBase64(base64);
    const buffer = bytes.buffer;
    
    // Debug: log file format signature
    if (buffer.byteLength >= 12) {
      const view = new DataView(buffer);
      const sig1 = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
      const sig2 = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
      console.log(`[WAV Decoder] File size: ${buffer.byteLength}, Header: "${sig1}" / "${sig2}"`);
    }
    
    // Parse header
    const header = parseWavHeader(buffer);
    
    // Extract samples
    const samples = extractSamples(buffer, header);
    
    // Calculate duration
    const duration = samples.length / header.sampleRate * 1000; // ms
    
    return {
      samples,
      sampleRate: header.sampleRate,
      duration,
    };
  } catch (error) {
    console.error('Error decoding WAV file:', error);
    throw new Error(`Failed to decode WAV file: ${error}`);
  }
}

/**
 * Downsample audio to target sample rate.
 * Useful if recording is at higher rate than needed for pitch detection.
 */
export function downsample(
  samples: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate) {
    return samples;
  }
  
  const ratio = fromRate / toRate;
  const newLength = Math.floor(samples.length / ratio);
  const result = new Float32Array(newLength);
  
  for (let i = 0; i < newLength; i++) {
    const srcIndex = Math.floor(i * ratio);
    result[i] = samples[srcIndex];
  }
  
  return result;
}

/**
 * Convert stereo to mono by averaging channels.
 * Note: Our recording is already mono, but this is here if needed.
 */
export function stereoToMono(
  samples: Float32Array,
  numChannels: number
): Float32Array {
  if (numChannels === 1) {
    return samples;
  }
  
  const monoLength = Math.floor(samples.length / numChannels);
  const mono = new Float32Array(monoLength);
  
  for (let i = 0; i < monoLength; i++) {
    let sum = 0;
    for (let c = 0; c < numChannels; c++) {
      sum += samples[i * numChannels + c];
    }
    mono[i] = sum / numChannels;
  }
  
  return mono;
}

