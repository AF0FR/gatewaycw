import { CommunityComponent } from './community.component';
import { Component, DestroyRef, inject, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { calendar, nextSlot } from './schedule';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, finalize, merge, of, switchMap, timer } from 'rxjs';

interface Activity {
  starts_at?: string;
  frequency: string | null;
  message: string;
  session: string | null;
}

@Component({
  standalone: true,
  selector: 'gcw-activity',
  imports: [CommunityComponent, FormsModule, DatePipe],
  templateUrl: './log.component.html',
  styleUrl: './log.component.css'
})
export class ActivityComponent {
  admin = input(false);
  key = '';
  credential = '';
  get authorized() { return !!this.credential; }
  now = Date.now();
  weekly = nextSlot(this.now);
  monthly = nextSlot(this.now, true);
  calendar = calendar;
  get start() {
    return this.current?.starts_at ? Date.parse(this.current.starts_at) : Math.min(this.weekly, this.monthly);
  }
  get label() {
    return this.current?.starts_at ? 'Scheduled net' : this.start === this.weekly ? 'Planned · 40m' : 'Planned · 80m';
  }
  get countdown() {
    const seconds = Math.ceil((this.start - this.now) / 1000);
    if (seconds <= 0) return 'Awaiting live status';
    const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    return Math.floor(seconds / 86400) + 'd ' + clock.map(n => String(n).padStart(2,'0')).join(':');
  }

  unlock() {
    const token = 'Bearer ' + this.key.trim();
    this.key = this.feedback = '';
    this.busy = true;
    this.http.post(this.url + '/authorize', null, {headers:{Authorization:token}})
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy = false))
      .subscribe({
        next: () => this.credential = token,
        error: err => this.feedback = err.status === 401 ? 'Invalid operator key.' : 'Operator access unavailable.'
      });
  }
  lock() {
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
      if (this.weekly <= this.now) this.weekly = nextSlot(this.now);
      if (this.monthly <= this.now) this.monthly = nextSlot(this.now, true);
      if (this.current?.starts_at && previous < this.start && this.now >= this.start) this.refresh();
    });
    merge(timer(0, 30000), this.updates).pipe(
      switchMap(value => typeof value === 'number'
        ? this.http.get<Activity>(this.url).pipe(catchError(() => of(null)))
        : of(value)),
      takeUntilDestroyed()
    ).subscribe(value => {
      this.unavailable = !value;
      if (!value) { this.current = undefined; this.scheduled = ""; return; }
      if (value.session !== this.current?.session) {
        this.revealed = false;
        this.cancel();
      }
      this.current = value;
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
