import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";
import { getApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { extrairMensagemErroAura } from "./aura-engine";

export type PerfilVozAura = "tutoria" | "prova-oral" | "plano-aula" | "debate";
export type VozAuraNome = "Aoede" | "Kore" | "Puck" | "Charon" | "Fenrir";
export type EstadoVozAura = "idle" | "connecting" | "listening" | "speaking";

export interface TimerVozAura {
  elapsedSec: number;
  remainingSec: number;
  idleRemainingSec: number;
}

export interface AuraVozCallbacks {
  onStatus?: (state: EstadoVozAura, label: string) => void;
  onTranscript?: (role: "user" | "aura", chunk: string) => void;
  onLevel?: (source: "input" | "output" | "idle", level: number) => void;
  onTimer?: (timer: TimerVozAura) => void;
  onError?: (message: string) => void;
}

const WORKLET_SOURCE = `
class AuraPcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.ratio = sampleRate / this.targetRate;
    this.buffer = [];
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];

    let sumSq = 0;
    for (let i = 0; i < channel.length; i++) {
      sumSq += channel[i] * channel[i];
    }
    const rms = Math.sqrt(sumSq / channel.length);

    const outLength = Math.floor(channel.length / this.ratio);
    for (let i = 0; i < outLength; i++) {
      const idx = Math.floor(i * this.ratio);
      const s = Math.max(-1, Math.min(1, channel[idx]));
      this.buffer.push(s < 0 ? s * 0x8000 : s * 0x7fff);
    }

    if (this.buffer.length >= 1600) {
      const chunk = new Int16Array(this.buffer.splice(0, 1600));
      this.port.postMessage({ pcm: chunk.buffer, rms }, [chunk.buffer]);
    }
    return true;
  }
}
registerProcessor('aura-pcm-processor', AuraPcmProcessor);
`;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function base64ToInt16Array(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

async function obterTokenFirebaseAtual(): Promise<string> {
  if (typeof window === "undefined" || getApps().length === 0) {
    throw new Error("Sessão Firebase não inicializada.");
  }
  const auth = getAuth(getApp());
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Entre na sua conta EducaCube para usar a Aura por voz.");
  }
  return user.getIdToken();
}

export class AuraVozClient {
  private callbacks: AuraVozCallbacks;
  private session: Awaited<ReturnType<GoogleGenAI["live"]["connect"]>> | null = null;
  private mediaStream: MediaStream | null = null;
  private captureContext: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private playbackContext: AudioContext | null = null;
  private nextPlayTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private watchdogId: number | null = null;
  private lastActivityAt = 0;
  private sessionStartedAt = 0;
  private idleTimeoutSec = 45;
  private maxDurationSec = 300;
  public isMuted = false;
  public isConnected = false;

  constructor(callbacks: AuraVozCallbacks = {}) {
    this.callbacks = callbacks;
  }

  async connect(params: { voz: VozAuraNome; perfilVoz: PerfilVozAura }): Promise<void> {
    if (this.isConnected) return;
    this.callbacks.onStatus?.("connecting", "Preparando microfone e sessão...");

    // 1. Permissão de microfone no clique do usuário
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });

    // 2. Token efêmero autenticado no backend EducaCube (/api/falar)
    const idToken = await obterTokenFirebaseAtual();
    const res = await fetch("/api/falar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        modo: "live-token",
        voz: params.voz,
        perfilVoz: params.perfilVoz,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.token) {
      this.cleanupMedia();
      throw new Error(extrairMensagemErroAura(res.status, data));
    }

    if (typeof data.limites?.idleTimeoutSec === "number") {
      this.idleTimeoutSec = data.limites.idleTimeoutSec;
    }
    if (typeof data.limites?.maxDurationSec === "number") {
      this.maxDurationSec = data.limites.maxDurationSec;
    }

    // 3. Contexto de reprodução 24kHz
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.playbackContext = new AudioCtx({ sampleRate: 24000 });
    if (this.playbackContext.state === "suspended") {
      await this.playbackContext.resume();
    }

    // 4. Conexão WebSocket direta com a Gemini Live API via token efêmero
    const ai = new GoogleGenAI({
      apiKey: data.token,
      httpOptions: { apiVersion: data.apiVersion || "v1alpha" },
    });

    this.session = await ai.live.connect({
      model: data.model,
      config: {
        responseModalities: [Modality.AUDIO],
      },
      callbacks: {
        onopen: () => {
          this.isConnected = true;
          this.sessionStartedAt = Date.now();
          this.lastActivityAt = Date.now();
          this.startWatchdog();
          this.callbacks.onStatus?.("listening", "Ouvindo você — fale normalmente");
        },
        onmessage: (msg) => this.handleServerMessage(msg),
        onerror: (err) => {
          this.callbacks.onError?.(
            err instanceof Error ? err.message : "Erro na conexão de voz em tempo real."
          );
        },
        onclose: () => {
          const estavaConectada = this.isConnected;
          this.isConnected = false;
          this.stopWatchdog();
          this.stopPlayback();
          this.cleanupMedia();
          if (estavaConectada) {
            this.callbacks.onStatus?.("idle", "Sessão encerrada");
          }
        },
      },
    });

    await this.startMicCapture();
  }

  private startWatchdog(): void {
    this.stopWatchdog();
    this.watchdogId = window.setInterval(() => {
      if (!this.isConnected) return;
      const now = Date.now();
      const elapsedSec = Math.floor((now - this.sessionStartedAt) / 1000);
      const remainingSec = Math.max(0, this.maxDurationSec - elapsedSec);

      if (this.activeSources.size > 0) {
        this.lastActivityAt = now;
      }

      const idleSec = Math.floor((now - this.lastActivityAt) / 1000);
      const idleRemainingSec = Math.max(0, this.idleTimeoutSec - idleSec);

      this.callbacks.onTimer?.({ elapsedSec, remainingSec, idleRemainingSec });

      if (idleSec >= this.idleTimeoutSec) {
        this.disconnect("Sessão encerrada por inatividade para economizar sua cota.");
        return;
      }

      if (elapsedSec >= this.maxDurationSec) {
        this.disconnect("Tempo limite da sessão atingido. Inicie uma nova quando precisar.");
      }
    }, 1000);
  }

  private stopWatchdog(): void {
    if (this.watchdogId !== null) {
      window.clearInterval(this.watchdogId);
      this.watchdogId = null;
    }
  }

  private async startMicCapture(): Promise<void> {
    if (!this.mediaStream) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.captureContext = new AudioCtx();

    const blob = new Blob([WORKLET_SOURCE], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    try {
      await this.captureContext.audioWorklet.addModule(url);
    } finally {
      URL.revokeObjectURL(url);
    }

    const source = this.captureContext.createMediaStreamSource(this.mediaStream);
    this.workletNode = new AudioWorkletNode(this.captureContext, "aura-pcm-processor");

    this.workletNode.port.onmessage = (event: MessageEvent<{ pcm: ArrayBuffer; rms: number }>) => {
      if (!this.isConnected || !this.session || this.isMuted) return;
      const { pcm, rms } = event.data;
      this.callbacks.onLevel?.("input", Math.min(1, rms * 6.5));

      if (rms > 0.015) {
        this.lastActivityAt = Date.now();
      }

      try {
        this.session.sendRealtimeInput({
          audio: {
            data: arrayBufferToBase64(pcm),
            mimeType: "audio/pcm;rate=16000",
          },
        });
      } catch {
        // Ignora pacotes se o socket acabou de fechar
      }
    };

    source.connect(this.workletNode);
    this.workletNode.connect(this.captureContext.destination);
  }

  private handleServerMessage(response: LiveServerMessage): void {
    const content = response?.serverContent;
    if (!content) return;

    this.lastActivityAt = Date.now();

    if (content.interrupted) {
      this.stopPlayback();
      this.callbacks.onStatus?.("listening", "Interrompida — ouvindo você");
    }

    if (content.modelTurn?.parts) {
      for (const part of content.modelTurn.parts) {
        if (part.inlineData?.data) {
          this.enqueueAudioChunk(part.inlineData.data);
        }
      }
    }

    if (content.inputTranscription?.text) {
      this.callbacks.onTranscript?.("user", content.inputTranscription.text);
    }

    if (content.outputTranscription?.text) {
      this.callbacks.onTranscript?.("aura", content.outputTranscription.text);
    }

    if (content.turnComplete && this.activeSources.size === 0) {
      this.callbacks.onStatus?.("listening", "Ouvindo você — fale normalmente");
    }
  }

  private enqueueAudioChunk(base64Pcm: string): void {
    if (!this.playbackContext) return;
    const pcm16 = base64ToInt16Array(base64Pcm);
    const float32 = new Float32Array(pcm16.length);

    let sumSq = 0;
    for (let i = 0; i < pcm16.length; i++) {
      const v = pcm16[i] / 32768;
      float32[i] = v;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, float32.length));
    this.callbacks.onLevel?.("output", Math.min(1, rms * 5.2));
    this.callbacks.onStatus?.("speaking", "Aura respondendo — fale para interromper");

    const audioBuffer = this.playbackContext.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = this.playbackContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.playbackContext.destination);

    const now = this.playbackContext.currentTime;
    const startAt = Math.max(now + 0.02, this.nextPlayTime);
    source.start(startAt);
    this.nextPlayTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && this.isConnected) {
        this.lastActivityAt = Date.now();
        this.callbacks.onLevel?.("idle", 0);
        this.callbacks.onStatus?.("listening", "Ouvindo você — fale normalmente");
      }
    };
  }

  stopPlayback(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.activeSources.clear();
    this.nextPlayTime = 0;
    this.callbacks.onLevel?.("idle", 0);
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.isMuted && this.session && this.isConnected) {
      try {
        this.session.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        // ignore
      }
    }
  }

  disconnect(reason = "Pronta para conversar por voz"): void {
    this.isConnected = false;
    this.stopWatchdog();
    this.stopPlayback();
    try {
      this.session?.close();
    } catch {
      // ignore
    }
    this.session = null;
    this.cleanupMedia();
    this.callbacks.onStatus?.("idle", reason);
  }

  private cleanupMedia(): void {
    try {
      this.workletNode?.disconnect();
    } catch {
      // ignore
    }
    this.workletNode = null;

    if (this.captureContext) {
      this.captureContext.close().catch(() => {});
      this.captureContext = null;
    }

    if (this.playbackContext) {
      this.playbackContext.close().catch(() => {});
      this.playbackContext = null;
    }

    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
  }
}
