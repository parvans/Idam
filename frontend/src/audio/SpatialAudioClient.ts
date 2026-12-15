'use client';

interface PeerAudioNode {
  gainNode: GainNode;
  pannerNode: StereoPannerNode;
  oscillator?: OscillatorNode;
  subOscillator?: OscillatorNode;
  sourceNode?: MediaStreamAudioSourceNode;
  lfo?: OscillatorNode;
}

/**
 * Browser Web Audio API spatializer.
 * In UI-only phases (1-3), drives gentle procedural harmonic tones for demo teammates
 * and local soundscapes. In Phase 6, attaches live LiveKit MediaStreamAudioSourceNodes
 * to the exact same GainNode + StereoPannerNode spatial pipeline.
 */
export class SpatialAudioClient {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private peers = new Map<string, PeerAudioNode>();
  private ambientNodes: {
    gain: GainNode;
    oscA: OscillatorNode;
    oscB: OscillatorNode;
  } | null = null;
  private enabled = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      const ctx = this.ensureContext();
      if (ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.85, ctx.currentTime, 0.05);
      }
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Registers a gentle warm procedural synth voice for a simulated teammate
   * so visitors can hear distance falloff and stereo panning on / and /workspace.
   */
  public ensureSimulatedPeerVoice(peerId: string, baseFreq: number): void {
    if (!this.enabled || this.peers.has(peerId)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const gainNode = ctx.createGain();
    gainNode.gain.value = 0;

    const pannerNode = ctx.createStereoPanner();
    pannerNode.pan.value = 0;

    // Warm filtered dual-oscillator chord voice
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = baseFreq;

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = baseFreq * 1.5;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.05;

    // Gentle breathing LFO to simulate conversational cadence
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.65;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain);
    lfoGain.connect(subGain.gain);

    oscA.connect(subGain);
    oscB.connect(subGain);
    subGain.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(pannerNode);
    pannerNode.connect(this.masterGain);

    oscA.start();
    oscB.start();
    lfo.start();

    this.peers.set(peerId, {
      gainNode,
      pannerNode,
      oscillator: oscA,
      subOscillator: oscB,
      lfo,
    });
  }

  /**
   * Attaches a real WebRTC MediaStreamTrack (used in Phase 6 LiveKit integration).
   */
  public attachPeerStream(peerId: string, stream: MediaStream): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.removePeer(peerId);

    const sourceNode = ctx.createMediaStreamSource(stream);
    const gainNode = ctx.createGain();
    gainNode.gain.value = 0;
    const pannerNode = ctx.createStereoPanner();
    pannerNode.pan.value = 0;

    sourceNode.connect(gainNode);
    gainNode.connect(pannerNode);
    pannerNode.connect(this.masterGain);

    this.peers.set(peerId, { gainNode, pannerNode, sourceNode });
  }

  public updatePeerSpatial(peerId: string, gain: number, pan: number): void {
    const node = this.peers.get(peerId);
    if (!node || !this.ctx) return;
    const now = this.ctx.currentTime;
    node.gainNode.gain.setTargetAtTime(this.enabled ? gain : 0, now, 0.04);
    node.pannerNode.pan.setTargetAtTime(pan, now, 0.04);
  }

  public removePeer(peerId: string): void {
    const node = this.peers.get(peerId);
    if (!node) return;
    try {
      node.oscillator?.stop();
      node.subOscillator?.stop();
      node.lfo?.stop();
      node.sourceNode?.disconnect();
      node.gainNode.disconnect();
      node.pannerNode.disconnect();
    } catch {
      // Ignore already stopped oscillators
    }
    this.peers.delete(peerId);
  }

  public playGentleKnockChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25]; // C5 -> E5 soft chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.38);
    });
  }

  public playWalkieChirp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.07);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public startAmbientSoundscape(freqBase: number, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopAmbientSoundscape();

    const gain = ctx.createGain();
    gain.gain.value = volume * 0.06;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = freqBase;

    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = freqBase * 1.25;

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    oscA.start();
    oscB.start();
    this.ambientNodes = { gain, oscA, oscB };
  }

  public setAmbientVolume(volume: number): void {
    if (!this.ambientNodes || !this.ctx) return;
    this.ambientNodes.gain.gain.setTargetAtTime(volume * 0.06, this.ctx.currentTime, 0.08);
  }

  public stopAmbientSoundscape(): void {
    if (!this.ambientNodes) return;
    try {
      this.ambientNodes.oscA.stop();
      this.ambientNodes.oscB.stop();
      this.ambientNodes.gain.disconnect();
    } catch {
      // Ignore already stopped oscillators
    }
    this.ambientNodes = null;
  }

  public dispose(): void {
    for (const id of Array.from(this.peers.keys())) {
      this.removePeer(id);
    }
    this.stopAmbientSoundscape();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
