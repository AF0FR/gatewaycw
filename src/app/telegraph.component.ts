import {Component, OnDestroy, input} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {clean, encode, notes} from './morse';

@Component({
  selector:'gcw-telegraph',
  imports:[FormsModule],
  templateUrl:'./telegraph.component.html',
  styleUrl:'./telegraph.component.css'
})
export class TelegraphComponent implements OnDestroy {
  manual = input.required<string>();
  message = 'ST LOUIS';
  speed = 12;
  sound = true;
  active = false;
  closed = false;
  tape = '';
  received = '';
  status = 'Line ready';
  private audio?: AudioContext;
  private timers: number[] = [];
  get text() {return clean(this.message);}

  private click(at:number, press:boolean) {
    const ctx = this.audio;
    if (!ctx) return;
    const tone = ctx.createOscillator(), volume = ctx.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(press ? 1250 : 840,at);
    tone.frequency.exponentialRampToValueAtTime(170,at+.022);
    volume.gain.setValueAtTime(.24,at);
    volume.gain.exponentialRampToValueAtTime(.001,at+.028);
    tone.connect(volume).connect(ctx.destination);
    tone.start(at);
    tone.stop(at+.03);
  }

  send() {
    if (this.active || !this.text) return;
    this.active = true;
    this.tape = this.received = '';
    this.status = 'Sending';
    if (this.sound) {
      try {
        this.audio = new AudioContext();
        void this.audio.resume().catch(() => this.sound = false);
      } catch { this.sound = false; }
    }
    const text = this.text;
    const pulses = notes(text,this.speed,this.speed);
    const origin = (this.audio?.currentTime ?? 0) + .08;
    let i = 0;
    for (const letter of text) {
      if (letter === ' ') continue;
      const code = encode(letter);
      for (let j=0;j<code.length;j++) {
        const {start,end} = pulses[i++];
        const last = i === pulses.length;
        const word = j === 0 && i > 1 && start - pulses[i-2].end > 5*1.2/this.speed;
        this.click(origin+start,true);
        this.click(origin+end,false);
        this.timers.push(window.setTimeout(() => {
          this.closed = true;
          if (word) {this.tape += ' / '; this.received += ' ';}
        },80+start*1000));
        this.timers.push(window.setTimeout(() => {
          this.closed = false;
          this.tape += code[j];
          if (j === code.length-1) { this.tape += ' '; this.received += letter; }
          if (last) this.timers.push(window.setTimeout(() => this.stop('Delivered'),60));
        },80+end*1000));
      }
    }
  }

  stop(status='Line interrupted') {
    this.timers.forEach(id => clearTimeout(id));
    this.timers = [];
    this.closed = this.active = false;
    this.status = status;
    void this.audio?.close();
    this.audio = undefined;
  }
  ngOnDestroy() { this.stop(); }
}
