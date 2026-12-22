import { CommunityComponent } from './community.component';
import { ActivityComponent } from './log.component';
import { RouteMapComponent } from './route-map.component';
import { MembershipComponent } from './membership.component';
import { Component, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { nextSlot, calendar } from './schedule';
import pages from './pages.json';
import { Meta, Title } from '@angular/platform-browser';

const codes = '.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.'.split(' ');
const alphabet = new Map(Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', (letter, i) => [letter, codes[i]]));

@Component({
  standalone: true,
  imports: [CommunityComponent, DatePipe, FormsModule, RouterLink, RouterLinkActive, MembershipComponent, ActivityComponent, RouteMapComponent],
  templateUrl: './gateway-cw.page.html',
  styleUrl: './gateway-cw.page.css'
})
export class GatewayCwPage implements OnDestroy {
  private title = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute).snapshot;
  private path = this.route.url[0]?.path || '';
  readonly page = (this.path === 'gatewaycw' ? '' : this.path) as keyof typeof pages;
  readonly anniversary = Date.parse('2027-07-28T00:00:00Z');
  readonly weekly = nextSlot(Date.now());
  readonly monthly = nextSlot(Date.now(), true);
  calendar = calendar;
  readonly navigation = ['nets', 'events', 'history', 'learn', 'archive', 'members'] as const;
  readonly labels = { nets:'Nets', events:'Events', history:'History', learn:'Learn Morse', archive:'Archive', members:'Members' };
  readonly heading = pages[this.page]?.[0];
  menu = false;
  private audio?: AudioContext;
  message = 'ST LOUIS';
  speed = 12;
  playing = false;
  soundError = '';

  constructor() {
    const fragment = this.route.fragment ?? '';
    if (!this.page) {
      const legacy = new Map([['membership','members'],['net','nets'],['learn','learn'],['history','history'],['archive','archive']]);
      const destination = fragment.startsWith('member=') ? 'members' : legacy.get(fragment);
      if (destination || this.path) {
        void this.router.navigate(['/' + (destination || '')], {
          fragment: fragment.startsWith('member=') ? fragment : undefined, replaceUrl: true
        });
        return;
      }
    }
    if (this.page === 'learn') this.message = history.state?.dispatch || this.message;
    const title = this.heading + ' | Gateway CW';
    this.title.setTitle(title);
    const meta = inject(Meta);
    meta.updateTag({name:'description', content:pages[this.page][1]});
    meta.updateTag({property:'og:title', content:title});
    meta.updateTag({property:'og:description', content:pages[this.page][1]});
    meta.updateTag({name:'robots', content:this.page === 'admin' ? 'noindex' : 'index,follow'});
  }

  get encoded() {
    return this.message.toUpperCase().trim().split(/\s+/)
      .map(word => Array.from(word, c => alphabet.get(c)).join(' ')).join(' / ');
  }

  loadDispatch(text: string) {
    void this.router.navigate(['/learn'], {state: {dispatch: text}});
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

  }
}
