import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, Observable } from 'rxjs';

interface Outbox {pending:number; ready:number; failed:number}
interface Listing {number:string; name:string; callsign:string|null}
interface Net {id:number; started:string; ended:string; frequency:string; count:number; message:string}
interface Notice {id:number; title:string; body:string; posted:string}

@Component({
  selector: 'gcw-community',
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './community.component.html',
  styleUrl: './community.component.css'
})
export class CommunityComponent implements OnInit {
  @Input() mode: 'directory'|'nets'|'notices'|'operator' = 'notices';
  @Input() manager = false;
  @Input() credential = '';
  private http = inject(HttpClient);
  private url = '/api/gateway-cw/community/';
  listings: Listing[] = [];
  notices: Notice[] = [];
  nets: Net[] = [];
  outbox?: Outbox;
  search = '';
  net?: number;
  member = '';
  title = '';
  body = '';
  email = false;
  busy = false;
  loading = true;
  feedback = '';
  failed = false;

  get matches() {
    const query = this.search.trim().toLowerCase();
    return this.listings.filter(m => [m.name, m.callsign || '', m.number].some(s => s.toLowerCase().includes(query)));
  }
  get options() { return {headers:{Authorization:this.credential}}; }

  ngOnInit() { this.load(); }

  load() {
    this.failed = false;
    this.loading = true;
    const error = () => { this.failed = true; this.loading = false; };
    if (this.mode === 'operator' && this.manager) {
      this.http.get<Outbox>(this.url+'outbox', this.options).subscribe({
        next: data => this.outbox = data, error
      });
    }
    if (this.mode === 'directory') {
      this.http.get<Listing[]>(this.url+'directory').subscribe({
        next: rows => { this.listings = rows; this.loading = false; }, error
      });
    }
    if (this.mode === 'nets' || this.mode === 'operator') {
      this.http.get<Net[]>(this.url+'nets').subscribe({
        next: rows => { if (rows[0]?.id !== this.nets[0]?.id) {
          this.net = rows[0]?.id;
          this.member = '';
        }
        this.nets = rows; this.loading = false; }, error
      });
    }
    if (this.mode === 'notices' || (this.mode === 'operator' && this.manager)) {
      this.http.get<Notice[]>(this.url+'notices').subscribe({
        next: rows => { this.notices = rows; this.loading = false; }, error
      });
    }
  }

  private submit<T>(request: Observable<T>, done: (result:T) => string) {
    if (this.busy) return;
    this.busy = true;
    this.feedback = '';
    request.pipe(finalize(() => this.busy = false)).subscribe({
      next: result => { this.feedback = done(result); this.load(); },
      error: (error:HttpErrorResponse) => {
        this.feedback = error.status === 404 ? 'Check the member number or call sign and the selected net.'
          : error.status === 401 ? 'Unlock the controls again.' : 'Unable to save. Check the details and try again.';
      }
    });
  }

  attendance(present:boolean) {
    if (!this.net || !this.member.trim()) return;
    const net = this.nets.find(n => n.id === this.net);
    if (!net || !confirm((present ? 'Record ' : 'Remove ') + this.member.trim().toUpperCase() +
        ' for net #' + net.id + ' · ' + net.frequency + ' MHz · ' + new Date(net.started).toUTCString() + '?')) return;
    this.submit(this.http.put<{number:string}>(this.url+'nets/'+this.net+'/attendance',
      {member:this.member.trim(), present}, this.options), result => {
        this.member = '';
        return 'Net #' + net.id + ' · GCW #' + result.number + (present ? ' marked present.' : ' removed from attendance.');
      });
  }

  publish() {
    if (this.email && !confirm('Publish and email all current subscribers? Sent emails cannot be recalled.')) return;
    this.submit(this.http.post<{queued:number}>(this.url+'notices',
      {title:this.title, body:this.body, email:this.email}, this.options), result => {
        this.title = this.body = '';
        this.email = false;
        return 'Published. Emails queued — ' + result.queued;
      });
  }

  sendBatch() {
    this.submit(this.http.post<Outbox>(this.url+'outbox', null, this.options),
      data => 'Batch complete. Emails pending — ' + data.pending);
  }

  remove(id:number) {
    if (confirm('Remove this announcement and cancel unsent emails?')) {
      this.submit(this.http.delete(this.url+'notices/'+id, this.options), () => 'Announcement removed.');
    }
  }
}
