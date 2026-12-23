import {HttpClient} from '@angular/common/http';
import {ChangeDetectionStrategy,Component, HostListener, OnDestroy, NgZone, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {accuracy, clean, daily, encode, letters, notes, randomCall} from './morse';

type Mode = 'Progressive groups'|'Player'|'Daily dispatch'|'Call signs'|'Net practice'|'Straight key';
const empty = () => ({attempts:0, total:0, best:0, day:'', score:0});

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector:'gcw-trainer',
  imports:[FormsModule],
  templateUrl:'./trainer.component.html',
  styleUrl:'./trainer.component.css'
})
export class TrainerComponent implements OnDestroy {
  modes: Mode[] = ['Player','Daily dispatch','Call signs','Net practice','Progressive groups','Straight key'];
  mode: Mode = 'Player';
  letters = letters;
  encode = encode;
  clean = clean;
  message = clean(history.state?.dispatch || 'ST LOUIS').slice(0,300);
  speed = 15;
  spacing = 12;
  pitch = 600;
  volume = 50;
  account?: number;
  syncing = false;
  private http = inject(HttpClient);
  private endpoint = '/api/gateway-cw/community/practice';
  presets = [
    {name:'Beginner',speed:15,spacing:6},
    {name:'Intermediate',speed:18,spacing:12},
    {name:'Advanced',speed:25,spacing:25}
  ];
  playing = false;
  error = '';
  copy = '';
  answer = '';
  prompt = '';
  station = '';
  get checkIn() {
    const call = this.station.trim().toUpperCase();
    return /^[A-Z0-9]{3,12}$/.test(call) ? call + ' ' + call + ' DE ' + this.answer + ' R TU K' : '';
  }
  today = daily(Date.now());
  result?: number;
  heard = false;
  progress = empty();
  private storage = 'gatewaycw.practice.v1';
  private zone = inject(NgZone);
  private audio?: AudioContext;
  private keyTone?: OscillatorNode;
  private keyStart = 0;
  private releaseTime = 0;
  marks = '';
  sent = '';
  private decodeTimer?: number;

  constructor() {
    try { this.progress = JSON.parse(localStorage.getItem(this.storage) || 'null') ?? empty(); }
    catch { this.error = 'Progress is available for this visit only.'; }
    this.http.get<{number:number;progress:ReturnType<typeof empty>}|null>(this.endpoint).subscribe({
      next: data => {
        if (data?.progress) { this.account = data.number; this.progress = data.progress; }
      },
      error: () => this.error = 'Practice sync unavailable. Scores stay on this device.'
    });
    if (history.state?.net) this.choose('Net practice');
    if (history.state?.daily) this.choose('Daily dispatch');
  }

  alphabet = 'KMURESNAPTLWIJZFOYVG5Q9H38B427C1D60X';
  level = 2;
  drillLevel = 2;

  choose(mode:Mode) {
    this.stop();
    this.clearKey();
    this.mode = mode;
    this.copy = '';
    this.result = undefined;
    this.heard = false;
    if (mode === 'Progressive groups') {
      this.drillLevel = this.level;
      const pool = this.alphabet.slice(0,this.level);
      const pick = () => pool[Math.floor(Math.random()*pool.length)];
      this.prompt = this.answer = Array.from({length:5}, () => Array.from({length:5},pick).join('')).join(' ');
    } else if (mode === 'Daily dispatch') {
      this.today = daily(Date.now());
      this.prompt = this.answer = this.today.text;
    } else if (mode === 'Call signs') {
      this.prompt = this.answer = randomCall();
    } else if (mode === 'Net practice') {
      this.answer = randomCall();
      this.prompt = 'CQ GCW DE ' + this.answer + ' ' + this.answer + ' QNI K';
    }
  }

  check() {
    if (this.syncing || !this.heard || this.result !== undefined || !clean(this.copy)) return;
    if (this.mode === 'Daily dispatch' && this.today.date !== daily(Date.now()).date) {
      this.choose('Daily dispatch');
      this.error = 'A new UTC day has started. Play today’s dispatch.';
      return;
    }
    this.result = accuracy(this.answer,this.copy);
    if (this.mode === 'Progressive groups' && this.result >= 90 && this.level < this.alphabet.length) {
      this.level++;
    }
    if (this.account) {
      this.syncing = true;
      this.http.post<ReturnType<typeof empty>>(this.endpoint, {
        number:this.account, score:this.result, daily:this.mode === 'Daily dispatch'
      }).subscribe({
        next: data => { this.progress = data; this.syncing = false; },
        error: () => { this.error = 'Score could not be saved. Check your sign-in and connection.'; this.syncing = false; }
      });
      return;
    }
    const p = this.progress;
    if (this.mode === 'Daily dispatch') {
      if (p.day === this.today.date) return;
      p.day = this.today.date;
      p.score = this.result;
    }
    p.attempts++;
    p.total += this.result;
    p.best = Math.max(p.best,this.result);
    try { localStorage.setItem(this.storage,JSON.stringify(p)); }
    catch { this.error = 'Progress is available for this visit only.'; }
  }

  async play(text:string, exchange = false) {
    this.stop();
    if (!clean(text)) return;
    this.error = '';
    this.playing = true;
    try {
      const ctx = this.audio = new AudioContext();
      await ctx.resume();
      if (ctx !== this.audio) return;
      const tone = ctx.createOscillator(), gain = ctx.createGain();
      tone.frequency.value = this.pitch;
      tone.connect(gain).connect(ctx.destination);
      const base = ctx.currentTime + .04;
      gain.gain.value = 0;
      let finish = base;
      const sequence = notes(text,this.speed,this.spacing);
      if (exchange) {
        const count = notes(this.station,this.speed,this.spacing).length;
        for (const note of sequence.slice(count)) {
          note.start += 1;
          note.end += 1;
        }
        tone.frequency.setValueAtTime(this.pitch + 60, base + sequence[count].start);
      }
      for (const note of sequence) {
        const start = base + note.start;
        finish = base + note.end;
        gain.gain.setValueAtTime(0,start).linearRampToValueAtTime(.0028*this.volume,start+.004)
          .setValueAtTime(.0028*this.volume,finish-.004).linearRampToValueAtTime(0,finish);
      }
      tone.onended = () => {
        if (ctx === this.audio) this.zone.run(() => { this.heard = true; this.stop(); });
      };
      tone.start();
      tone.stop(finish+.01);
    } catch {
      this.stop();
      this.error = 'Audio unavailable. Check your browser sound settings.';
    }
  }

  stop() {
    void this.audio?.close();
    this.audio = undefined;
    this.playing = false;
    this.keyTone = undefined;
  }

  get pressing() { return !!this.keyTone; }

  down(event:PointerEvent|KeyboardEvent) {
    if ('code' in event && event.code !== 'Space') return;
    event.preventDefault();
    if (this.pressing || ('repeat' in event && event.repeat)) return;
    if ('pointerId' in event) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    try {
      const ctx = this.audio ??= new AudioContext();
      void ctx.resume();
      const tone = this.keyTone = ctx.createOscillator(), gain = ctx.createGain();
      tone.frequency.value = this.pitch;
      gain.gain.value = .0024*this.volume;
      tone.connect(gain).connect(ctx.destination);
      tone.start();
      clearTimeout(this.decodeTimer);
      this.keyStart = performance.now();
      if (this.sent && !this.marks && this.keyStart-this.releaseTime >= 6*1200/this.speed) this.sent += ' ';
    } catch { this.stop(); this.error = 'Audio unavailable.'; }
  }

  @HostListener('window:blur')
  up() {
    if (!this.keyTone) return;
    this.keyTone.stop();
    this.keyTone = undefined;
    this.releaseTime = performance.now();
    const unit = 1200/this.speed;
    this.marks += this.releaseTime-this.keyStart < 2*unit ? '.' : '-';
    this.decodeTimer = window.setTimeout(() => {
      this.sent += letters.find(l => l.code === this.marks)?.char ?? '?';
      this.marks = '';
    }, 2.5*unit);
  }

  clearKey() {
    this.up();
    clearTimeout(this.decodeTimer);
    this.sent = this.marks = '';
  }
  ngOnDestroy() { this.clearKey(); this.stop(); }
}
