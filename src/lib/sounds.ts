/**
 * Sound effects manager with toggle support
 * Uses Web Audio API for better performance than HTML5 Audio
 */

type SoundEffect = 
  | 'guess'
  | 'correct'
  | 'reveal'
  | 'countdown'
  | 'gameStart'
  | 'gameEnd'
  | 'buttonClick'
  | 'notification'
  | 'error';

class SoundManager {
  private audioContext: AudioContext | null = null;
  private sounds: Map<SoundEffect, AudioBuffer> = new Map();
  private enabled = true;
  private volume = 0.5;

  constructor() {
    if (typeof window !== 'undefined') {
      // Load saved preference
      const saved = localStorage.getItem('soundEnabled');
      this.enabled = saved !== 'false'; // Default to true
      
      const savedVolume = localStorage.getItem('soundVolume');
      this.volume = savedVolume ? parseFloat(savedVolume) : 0.5;
    }
  }

  private async getAudioContext(): Promise<AudioContext> {
    if (!this.audioContext) {
      const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      this.audioContext = audioContext;
    }
    
    // Resume context if suspended (browsers require user interaction)
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
    
    return this.audioContext;
  }

  /**
   * Generate simple beep/tone sounds programmatically
   * This avoids needing to host audio files
   */
  private async generateTone(
    frequency: number,
    duration: number,
    type: OscillatorType = 'sine'
  ): Promise<AudioBuffer> {
    const context = await this.getAudioContext();
    const sampleRate = context.sampleRate;
    const buffer = context.createBuffer(1, duration * sampleRate, sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < buffer.length; i++) {
      const t = i / sampleRate;
      let value = 0;
      
      switch (type) {
        case 'sine':
          value = Math.sin(2 * Math.PI * frequency * t);
          break;
        case 'square':
          value = Math.sin(2 * Math.PI * frequency * t) > 0 ? 1 : -1;
          break;
        case 'triangle':
          value = Math.asin(Math.sin(2 * Math.PI * frequency * t)) / (Math.PI / 2);
          break;
      }
      
      // Apply envelope (fade in/out)
      const fadeLength = 0.01; // 10ms fade
      const fadeInSamples = fadeLength * sampleRate;
      const fadeOutSamples = fadeLength * sampleRate;
      
      if (i < fadeInSamples) {
        value *= i / fadeInSamples;
      } else if (i > buffer.length - fadeOutSamples) {
        value *= (buffer.length - i) / fadeOutSamples;
      }
      
      data[i] = value;
    }

    return buffer;
  }

  async initialize() {
    if (this.sounds.size > 0) return; // Already initialized

    try {
      // Generate sound effects programmatically
      this.sounds.set('guess', await this.generateTone(440, 0.1, 'sine')); // A4 note
      this.sounds.set('correct', await this.generateTone(523, 0.15, 'sine')); // C5 note (success)
      this.sounds.set('reveal', await this.generateTone(392, 0.2, 'sine')); // G4 note
      this.sounds.set('countdown', await this.generateTone(880, 0.1, 'square')); // A5 (urgent)
      this.sounds.set('gameStart', await this.generateTone(659, 0.2, 'sine')); // E5 (start)
      this.sounds.set('gameEnd', await this.generateTone(330, 0.3, 'sine')); // E4 (end)
      this.sounds.set('buttonClick', await this.generateTone(600, 0.05, 'sine')); // Short click
      this.sounds.set('notification', await this.generateTone(700, 0.1, 'sine')); // Alert
      this.sounds.set('error', await this.generateTone(200, 0.2, 'square')); // Low buzz
    } catch (error) {
      console.error('Failed to initialize sounds:', error);
    }
  }

  async play(effect: SoundEffect) {
    if (!this.enabled) return;

    try {
      await this.initialize();
      
      const buffer = this.sounds.get(effect);
      if (!buffer) return;

      const context = await this.getAudioContext();
      const source = context.createBufferSource();
      const gainNode = context.createGain();
      
      source.buffer = buffer;
      gainNode.gain.value = this.volume;
      
      source.connect(gainNode);
      gainNode.connect(context.destination);
      
      source.start(0);
    } catch (error) {
      console.error(`Failed to play sound ${effect}:`, error);
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (typeof window !== 'undefined') {
      localStorage.setItem('soundEnabled', String(enabled));
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (typeof window !== 'undefined') {
      localStorage.setItem('soundVolume', String(this.volume));
    }
  }

  getVolume(): number {
    return this.volume;
  }
}

// Singleton instance
export const soundManager = new SoundManager();

// Convenience functions
export const playSound = (effect: SoundEffect) => soundManager.play(effect);
export const toggleSound = () => soundManager.setEnabled(!soundManager.isEnabled());
export const isSoundEnabled = () => soundManager.isEnabled();
