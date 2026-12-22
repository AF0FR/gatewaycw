import { Component, DestroyRef, inject, output } from '@angular/core';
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
  imports: [FormsModule],
  templateUrl: './log.component.html',
  styleUrl: './log.component.css'
})
export class ActivityComponent {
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
    merge(timer(0, 30000), this.updates).pipe(
      switchMap(value => typeof value === 'number'
        ? this.http.get<Activity>(this.url).pipe(catchError(() => of(null)))
        : of(value)),
      takeUntilDestroyed()
    ).subscribe(value => {
      this.unavailable = !value;
      if (!value) return;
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
    if (this.busy || !this.current) return;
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
    this.http.put<Activity>(this.url, change)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy = false))
      .subscribe({
        next: value => this.updates.next(value),
        error: err => {
          if (err.status === 409) this.refresh();
          this.feedback = err.status === 422 ? 'Check the frequency, start time and message.'
            : 'Net status changed or could not be saved. Refresh to check.';
        }
      });
  }
}
