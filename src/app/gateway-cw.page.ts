import { ActivityComponent } from './log.component';
import { RouteMapComponent } from './route-map.component';
import { MembershipComponent } from './membership.component';
import { Component, OnDestroy, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';

const codes = '.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.'.split(' ');
const alphabet = new Map(Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', (letter, i) => [letter, codes[i]]));

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, MembershipComponent, ActivityComponent, RouteMapComponent],
  templateUrl: './gateway-cw.page.html',
  styleUrl: './gateway-cw.page.css'
})
export class GatewayCwPage implements OnDestroy {
  private title = inject(Title);
  private originalTitle = this.title.getTitle();
  private audio?: AudioContext;
  message = 'ST LOUIS';
  speed = 12;
  playing = false;
  soundError = '';

  constructor() {
    this.title.setTitle('Gateway CW | From Wire to Wireless');
  }

  get encoded() {
    return this.message.toUpperCase().trim().split(/\s+/)
      .map(word => Array.from(word, c => alphabet.get(c)).join(' ')).join(' / ');
  }

  loadDispatch(text: string) {
    this.stop();
    this.message = text;
    document.getElementById('learn')?.scrollIntoView();
    document.querySelector<HTMLInputElement>('#learn input[name=speed]')?.focus({preventScroll:true});
  }

  async play() {
    if (this.playing) return;
    this.soundError = '';
    this.playing = true;
    try {
      const ctx = this.audio = new AudioContext();
      await ctx.resume();
      if (this.audio !== ctx) return;
      const unit = 1.2 / this.speed;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.frequency.value = 600;
      tone.connect(gain).connect(ctx.destination);
      let t = ctx.currentTime + .05;
      gain.gain.setValueAtTime(0, t);
      for (const symbol of this.encoded) {
        // Each mark already includes one silent unit. Two spaces and a slash add six.
        if (symbol === ' ' || symbol === '/') {
          t += 2 * unit;
          continue;
        }
        const end = t + (symbol === '.' ? unit : 3 * unit);
        gain.gain.setValueAtTime(0, t).linearRampToValueAtTime(.15, t + .005)
          .setValueAtTime(.15, end - .005).linearRampToValueAtTime(0, end);
        t = end + unit;
      }
      tone.onended = () => { if (this.audio === ctx) this.stop(); };
      tone.start();
      tone.stop(t);
    } catch {
      this.stop();
      this.soundError = 'Audio unavailable. Check browser sound permissions.';
    }
  }

  stop() {
    void this.audio?.close();
    this.audio = undefined;
    this.playing = false;
  }

  ngOnDestroy() {
    this.stop();
    this.title.setTitle(this.originalTitle);
  }
}
