import {ChangeDetectionStrategy,Component, OnDestroy, input} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {accuracy, clean, encode, letters, notes} from './morse';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector:'gcw-telegraph',
  imports:[FormsModule],
  templateUrl:'./telegraph.component.html',
  styleUrl:'./telegraph.component.css'
})
export class TelegraphComponent implements OnDestroy {
  manual = input.required<string>();
  message = 'ST LOUIS';
  readonly parts = [
    {name:'Battery', x:25, y:84, w:60, h:58, note:'The battery supplies the current. Trace the short connection from the battery to the pivot on the key.'},
    {name:'Key', x:82, y:77, w:100, h:62, note:'Watch the gap under the brass lever. Each time the key touches the contact, current flows through the line.'},
    {name:'Line', x:188, y:16, w:283, h:45, note:'The wire follows the road on poles. Look for the small insulating supports where the wire meets each pole.'},
    {name:'Register', x:497, y:24, w:157, h:117, note:'The magnet pulls down the left end of the arm. The right end rises to mark the passing paper.'}
  ];
  part = this.parts[1];
  readonly letters = letters;
  readonly lessons = [
    {label:'1789 · Route south',hint:'The older name of the road, two words.',answer:'KINGS TRACE',note:'The King’s Trace carried travelers before the telegraph followed the route.'},
    {label:'March 1850 · Opening day',hint:'The Missouri town at the receiving end, two words.',answer:'CAPE GIRARDEAU',note:'Service from St. Louis to Cape Girardeau opened March 21.'},
    {label:'July 1850 · Southern terminus',hint:'The Louisiana city reached on July 27, two words.',answer:'NEW ORLEANS',note:'Dispatches traveled the completed People’s Line on July 27.'},
    {label:'1853 · River cable',hint:'Copy the length in digits followed by the unit.',answer:'1600 FEET',note:'The 1855 inventory gives this length for the 1853 Meramec cable. The original crossing remains uncertain.'}
  ];
  lesson?: typeof this.lessons[number];
  copy = '';
  score?: number;
  get attempted() {return !!clean(this.copy);}
  choose(lesson?: typeof this.lesson) {
    this.lesson = lesson;
    this.copy = this.tape = this.received = '';
    this.score = undefined;
    this.status = 'Line ready';
  }
  check() {
    if (this.lesson && this.status==='Delivered' && this.attempted) {
      this.score = accuracy(this.lesson.answer,this.copy);
    }
  }
  speed = 12;
  sound = true;
  active = false;
  closed = false;
  tape = '';
  received = '';
  status = 'Line ready';
  private audio?: AudioContext;
  private timers: number[] = [];
  get text() {return this.lesson?.answer ?? clean(this.message);}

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
    this.score = undefined;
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
