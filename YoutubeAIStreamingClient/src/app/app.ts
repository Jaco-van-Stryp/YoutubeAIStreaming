import { Component, signal, computed, effect, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { environment } from '../environments/environment';
import { CharacterStageComponent } from './character-stage.component';

interface StreamMessage {
  user: string;
  message: string;
  audioBase64: string;
}

interface CharacterConfig {
  color: string;
  role: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CharacterStageComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnDestroy {
  @ViewChild('messagesFeed') messagesFeedEl?: ElementRef<HTMLDivElement>;

  readonly characters: Record<string, CharacterConfig> = {
    Jim: { color: '#00d4ff', role: 'Tech & Culture' },
    Sam: { color: '#b44fff', role: 'Sharp Perspective' },
  };

  readonly characterList = Object.entries(this.characters).map(([name, config]) => ({ name, config }));

  topic          = signal('');
  isStreaming    = signal(false);
  isEnded        = signal(false);
  messages       = signal<StreamMessage[]>([]);
  currentSpeaker = signal<string | null>(null);

  canGoLive = computed(() => this.topic().trim().length > 0 && !this.isStreaming());

  private audioCtx: AudioContext | null = null;
  private audioQueue: { msg: StreamMessage; buffer: AudioBuffer }[] = [];
  private isPlayingAudio = false;
  private currentSource: AudioBufferSourceNode | null = null;
  private sessionAbortController: AbortController | null = null;
  private isStopping = false;

  constructor() {
    effect(() => {
      const msgs = this.messages();
      if (msgs.length > 0) {
        setTimeout(() => {
          const el = this.messagesFeedEl?.nativeElement;
          if (el) el.scrollTop = el.scrollHeight;
        }, 50);
      }
    });
  }

  goLive(): void {
    if (!this.canGoLive()) return;

    if (!this.audioCtx) {
      this.audioCtx = new AudioContext();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    this.messages.set([]);
    this.isEnded.set(false);
    this.currentSpeaker.set(null);
    this.audioQueue = [];
    this.isPlayingAudio = false;
    this.isStopping = false;
    this.sessionAbortController = new AbortController();
    this.isStreaming.set(true);

    this.runBatch(null, null);
  }

  stopStreaming(): void {
    this.isStopping = true;
    this.sessionAbortController?.abort();
    this.audioQueue = [];
    try { this.currentSource?.stop(); } catch { /* already ended */ }
    this.currentSource = null;
    this.isPlayingAudio = false;
    this.currentSpeaker.set(null);
    this.isStreaming.set(false);
    this.isEnded.set(true);
  }

  private async runBatch(previousConversation: string | null, startWith: string | null): Promise<void> {
    if (this.isStopping || !this.sessionAbortController) return;

    const batchMessages: StreamMessage[] = [];
    let nextBatchLaunched = false;

    try {
      const response = await fetch(`${environment.apiUrl}/api/streamer/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: this.topic(), previousConversation, startWith }),
        signal: this.sessionAbortController.signal,
      });

      if (!response.ok || !response.body) return;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          if (!nextBatchLaunched && !this.isStopping) {
            this.launchNextBatch(batchMessages);
          }
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const part of parts) {
          if (!part.startsWith('data: ')) continue;
          const msg: StreamMessage = JSON.parse(part.slice(6));
          batchMessages.push(msg);
          this.enqueueAudio(msg);

          if (batchMessages.length >= 10 && !nextBatchLaunched && !this.isStopping) {
            nextBatchLaunched = true;
            this.launchNextBatch(batchMessages);
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError') {
        console.error('Stream error:', err);
      }
    }
  }

  private launchNextBatch(batchMessages: StreamMessage[]): void {
    const lastUser = batchMessages[batchMessages.length - 1]?.user ?? null;
    const nextStart = lastUser === 'Jim' ? 'Sam' : lastUser === 'Sam' ? 'Jim' : null;
    const context = batchMessages.map(m => `${m.user}: ${m.message}`).join('\n');
    this.runBatch(context, nextStart);
  }

  private async enqueueAudio(msg: StreamMessage): Promise<void> {
    if (!this.audioCtx) return;
    try {
      const bytes = Uint8Array.from(atob(msg.audioBase64), c => c.charCodeAt(0));
      const buffer = await this.audioCtx.decodeAudioData(bytes.buffer.slice(0));
      if (this.isStopping) return;
      this.audioQueue.push({ msg, buffer });
      this.tryPlayNext();
    } catch (err) {
      console.error('Audio decode error:', err);
      // Fallback: show message even if audio fails
      if (!this.isStopping) {
        this.messages.update(msgs => [...msgs, msg]);
      }
    }
  }

  private tryPlayNext(): void {
    if (this.isPlayingAudio || this.isStopping) return;
    if (this.audioQueue.length === 0) return;

    const item = this.audioQueue.shift()!;
    this.isPlayingAudio = true;
    this.currentSpeaker.set(item.msg.user);
    // Show the message text only when its audio starts — keeps text in sync with voice
    this.messages.update(msgs => [...msgs, item.msg]);

    const source = this.audioCtx!.createBufferSource();
    source.buffer = item.buffer;
    source.connect(this.audioCtx!.destination);
    this.currentSource = source;
    source.onended = () => {
      this.isPlayingAudio = false;
      this.currentSource = null;
      this.tryPlayNext();
    };
    source.start();
  }

  getCharacter(user: string): CharacterConfig {
    return this.characters[user] ?? { color: '#888', role: 'Host' };
  }

  ngOnDestroy(): void {
    this.sessionAbortController?.abort();
    this.audioCtx?.close();
  }
}
