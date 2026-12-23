import { ResearchComponent } from './research.component';
import { CommunityComponent } from './community.component';
import {ChangeDetectionStrategy, Component, DestroyRef, inject, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { calendar, publishedSlot } from './schedule';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, finalize, merge, of, switchMap, timer } from 'rxjs';

interface Activity {
  schedule?: {weekly:string|null; monthly:string|null};
  starts_at?: string;
  frequency: string | null;
  message: string;
  session: string | null;
}

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  selector: 'gcw-activity',
  imports: [ResearchComponent, CommunityComponent, FormsModule, DatePipe],
  templateUrl: './log.component.html',
  styleUrl: './log.component.css'
})
export class ActivityComponent {
  admin = input(false);
  key = '';
  credential = '';
  get authorized() { return !!this.credential; }
  now = Date.now();
  weekly = 0;
  monthly = 0;
  manager = false;
  firstWeekly = '';
  firstMonthly = '';
  scheduleMessage = '';
  private updateSlots() {
    this.weekly = publishedSlot(this.now,this.current?.schedule?.weekly);
    this.monthly = publishedSlot(this.now,this.current?.schedule?.monthly,true);
  }
  editDates() {
    this.firstWeekly = this.current?.schedule?.weekly || '';
    this.firstMonthly = this.current?.schedule?.monthly || '';
    this.scheduleMessage = '';
  }
  publishDates() {
    this.busy = true;
    this.http.put<Activity>(this.url+'/schedule',
      {weekly:this.firstWeekly || null, monthly:this.firstMonthly || null},
      {headers:{Authorization:this.credential}})
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy = false))
      .subscribe({
        next: value => { this.updates.next(value); this.scheduleMessage = 'Schedule saved.'; },
        error: e => this.scheduleMessage = e.status === 422 ? 'Choose a Tuesday for 40m and a first Tuesday for 80m.' : 'Unable to update the schedule.'
      });
  }
  calendar = calendar;
  get start() {
    return this.current?.starts_at ? Date.parse(this.current.starts_at) : (this.weekly && this.monthly ? Math.min(this.weekly,this.monthly) : this.weekly || this.monthly);
  }
  get label() {
    return this.current?.starts_at ? 'Scheduled net' : this.start === this.weekly ? 'Next · 40m' : 'Next · 80m';
  }
  get countdown() {
    const seconds = Math.ceil((this.start - this.now) / 1000);
    if (seconds <= 0) return 'Awaiting live status';
    const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    return Math.floor(seconds / 86400) + 'd ' + clock.map(n => String(n).padStart(2,'0')).join(':');
  }

  unlock(session = false) {
    const token = session ? 'Session' : 'Bearer ' + this.key.trim();
    this.key = this.feedback = '';
    this.busy = true;
    this.http.post(this.url + '/authorize', null, {headers:{Authorization:token},observe:'response'})
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy = false))
      .subscribe({
        next: response => {
          this.manager = response.headers.get('X-Operator-Role') === 'admin';
          this.credential = token;
          this.editDates();
        },
        error: err => this.feedback = session ? 'Sign in with an authorized member account.' : err.status === 401 ? 'Invalid operator key.' : 'Operator access unavailable.'
      });
  }
  lock() {
    this.manager = false;
    this.credential = '';
    this.cancel();
  }

  practice = output<string>();
  private destroyRef = inject(DestroyRef);
  private http = inject(HttpClient);
  private url = '/api/gateway-cw/activity';
  private updates = new Subject<Activity | number>();
  current?: Activity;
  configuring = false;
  revealed = false;
  frequency = '';
  startTime = '';
  readonly zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  private readonly formatter = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  });
  scheduled = '';
  draft = '';
  busy = false;
  unavailable = false;
  feedback = '';

  constructor() {
    timer(1000, 1000).pipe(takeUntilDestroyed()).subscribe(() => {
      const previous = this.now;
      this.now = Date.now();
      if ((this.weekly && this.weekly <= this.now) || (this.monthly && this.monthly <= this.now)) this.updateSlots();
      if (this.current?.starts_at && previous < this.start && this.now >= this.start) this.refresh();
    });
    merge(timer(0, 30000), this.updates).pipe(
      switchMap(value => typeof value === 'number'
        ? this.http.get<Activity>(this.url).pipe(catchError(() => of(null)))
        : of(value)),
      takeUntilDestroyed()
    ).subscribe(value => {
      this.unavailable = !value;
      if (!value) { this.current = undefined; this.updateSlots(); this.scheduled = ""; return; }
      if (value.session !== this.current?.session) {
        this.revealed = false;
        this.cancel();
      }
      this.current = value;
      this.updateSlots();
      this.scheduled = value.starts_at ? this.formatter.format(new Date(value.starts_at)) : '';
    });
  }

  get practiceText() {
    return this.current?.message.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim() ?? '';
  }

  cancel() {
    this.configuring = false;
    this.frequency = this.startTime = this.draft = this.feedback = '';
  }

  refresh() { this.updates.next(0); }

  save() {
    if (!this.authorized || this.busy || !this.current) return;
    const start = this.startTime ? new Date(this.startTime) : null;
    if (start && !(start.getTime() > Date.now())) {
      this.feedback = 'Choose a future start time or clear it to go live now.';
      return;
    }
    const change = this.current.session
      ? {session: this.current.session}
      : {frequency: this.frequency.trim(), message: this.draft.trim(), starts_at: start?.toISOString()};
    this.busy = true;
    this.feedback = '';
    this.http.put<Activity>(this.url, change, {headers:{Authorization:this.credential}})
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy = false))
      .subscribe({
        next: value => this.updates.next(value),
        error: err => {
          if (err.status === 401) this.lock();
          if (err.status === 409) this.refresh();
          this.feedback = err.status === 422 ? 'Check the frequency, start time and message.'
            : 'Net status changed or could not be saved. Refresh to check.';
        }
      });
  }
}
