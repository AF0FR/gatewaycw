import {ChangeDetectionStrategy,Component} from '@angular/core';
import {FormsModule} from '@angular/forms';

interface Entry {time:string; frequency:string; call:string; message:string}
const blank = ():Entry => ({time:'',frequency:'',call:'',message:''});

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector:'gcw-event-log',
  imports:[FormsModule],
  template: `
    <h3>Telegraph Road · Listening log</h3>
    <p>Record what you hear during the event. Entries stay on this device. Use NetLogger for official contacts.</p>
    <form ngNativeValidate (ngSubmit)="add()">
      <label>UTC date and time<input type="datetime-local" required name="time" [(ngModel)]="entry.time"></label>
      <label>Frequency (MHz)<input name="frequency" type="number" step="0.000001" min="0.000001" max="99999" required [(ngModel)]="entry.frequency"></label>
      <label>Station heard<input name="call" maxlength="20" pattern="[A-Za-z0-9]+(/[A-Za-z0-9]+)*" required [(ngModel)]="entry.call"></label>
      <label>Dispatch or notes<input name="message" maxlength="300" [(ngModel)]="entry.message"></label>
      <button>Save entry</button>
    </form>
    <p role="status">{{feedback}}</p>
    @if (entries.length) {
      <label>Listener call sign or initials for digital QSL cards<input maxlength="18" [(ngModel)]="listener"></label>
    }
    @for (row of entries; track $index) {
      <div><b>{{row.call}} · {{row.frequency}} MHz</b> · {{row.time.replace('T',' ')}} UTC
        <br>{{row.message}}
        <button type="button" [disabled]="!listener.trim()" (click)="card(row)">Download reception QSL</button> <button type="button" (click)="remove($index)">Remove</button>
      </div>
    }
    @if (entries.length) { <button (click)="print()">Print log or save PDF</button> }
  `,
  styles: [`
    :host {display:block;min-width:0}
    h3 {font:bold 1.8rem Georgia}
    p,form,div {margin:1rem 0}
    form {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr));gap:1rem}
    label {font-weight:600;min-width:0}
    input {display:block;padding:.55rem;width:100%;min-width:0;border:1px solid #416461;background:white;border-radius:4px}
    button {padding:.55rem 1rem;color:white;background:#142f30;border-radius:4px;cursor:pointer}
    div {border-top:1px solid #416461;padding-top:1rem;overflow-wrap:anywhere;break-inside:avoid}
    div button {background:none;color:#943413;text-decoration:underline}
    button:disabled {opacity:.55}
    @media print {form,button,p,label {display:none}}
  `]
})
export class EventLogComponent {
  entry = blank();
  entries: Entry[] = [];
  feedback = '';
  private storage = 'gcw.event.2027';
  constructor() {
    try { this.entries = JSON.parse(localStorage.getItem(this.storage) || '[]'); }
    catch { this.feedback = 'Storage unavailable. Print your log before leaving.'; }
  }
  add() {
    this.entries.unshift({...this.entry,call:this.entry.call.toUpperCase()});
    this.entry = blank();
    this.save();
  }
  remove(i:number) {
    if (confirm('Remove this entry from your log?')) { this.entries.splice(i,1); this.save(); }
  }
  save() {
    try {
      localStorage.setItem(this.storage,JSON.stringify(this.entries));
      this.feedback = 'Log saved on this device.';
    } catch { this.feedback = 'Could not save locally. Print your log before leaving.'; }
  }
  listener = '';
  card(row:Entry) {
    const canvas = document.createElement('canvas');
    canvas.width = 1400;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#faf5e9';
    ctx.fillRect(0,0,1400,900);
    ctx.strokeStyle = '#943413';
    ctx.lineWidth = 6;
    ctx.strokeRect(32,32,1336,836);
    ctx.textAlign = 'center';
    const line = (text:string,y:number,font:string,color='#142f30') => {
      ctx.fillStyle = color;
      ctx.font = font;
      ctx.fillText(text,700,y,1200);
    };
    line('G A T E W A Y   C W    /    S T .  L O U I S',135,'bold 34px monospace','#943413');
    line('Telegraph Road',260,'bold 108px Georgia');
    line('From Wire to Wireless   ·   Reception QSL',345,'italic 48px Georgia');
    line(this.listener.trim().toUpperCase()+' heard '+row.call,505,'bold 72px monospace');
    line(row.time.replace('T',' ')+' UTC   /   '+row.frequency+' MHz   /   CW',600,'40px monospace');
    line('Personal listening report · One-way reception',785,'36px Georgia','#943413');
    const link = document.createElement('a');
    link.download = 'gatewaycw-reception.png';
    link.href = canvas.toDataURL();
    link.click();
  }
  print() { window.print(); }
}
