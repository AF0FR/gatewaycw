import {ChangeDetectionStrategy, Component, ElementRef, ViewChild, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {drawCertificate, downloadCertificate} from './certificate';
import { finalize } from 'rxjs';

interface Member {
  number: string;
  name: string;
  callsign: string | null;
  joined: string;
}

interface Dashboard extends Member {
  listed: boolean;
  grid:string;
  ranked:boolean;
  subscribed: boolean;
  sync: boolean;
  attendance: {special:boolean; started:string; frequency:string}[];
}

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  selector: 'gcw-membership',
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './membership.component.html',
  styleUrl: './membership.component.css'
})
export class MembershipComponent {
  private http = inject(HttpClient);
  private endpoint = '/api/gateway-cw/membership';
  private fragment = inject(ActivatedRoute).snapshot.fragment ?? '';
  token = /^member=[A-Za-z0-9_-]{43}$/.test(this.fragment) ? this.fragment.slice(7) : '';
  unsubscribeToken = /^unsubscribe=[A-Za-z0-9_-]{43}$/.test(this.fragment) ? this.fragment.slice(12) : '';
  recovering = inject(ActivatedRoute).snapshot.queryParamMap.get('mode') === 'signin';
  remaining = 0;
  private retryTimer?: number;

  private cooldown(seconds:number) {
    window.clearInterval(this.retryTimer);
    const end = Date.now() + seconds * 1000;
    this.remaining = seconds;
    this.retryTimer = window.setInterval(() => {
      this.remaining = Math.max(0,Math.ceil((end-Date.now())/1000));
      if (!this.remaining) window.clearInterval(this.retryTimer);
    }, 1000);
  }

  ngOnDestroy() { window.clearInterval(this.retryTimer); }
  name = '';
  callsign = '';
  email = '';
  announcements = false;
  busy = false;
  feedback = '';
  member?: Member;
  dashboard?: Dashboard;
  checking = false;
  private me = '/api/gateway-cw/community/me';
  readonly awards = [
    {count:1, name:'First check-in'},
    {count:5, name:'Regular operator'},
    {count:10, name:'Telegraph Road veteran'}
  ];

  constructor() {
    const router = inject(Router);
    if (this.token || this.unsubscribeToken) {
      void router.navigate([], { fragment: 'membership', replaceUrl: true });
    } else {
      this.load();
    }
  }

  load() {
    this.checking = true;
    this.http.get<Dashboard|null>(this.member ? this.me : this.me+'?optional=true').pipe(finalize(() => this.checking = false)).subscribe({
      next: data => { this.member = this.dashboard = data ?? undefined; this.feedback = ''; },
      error: err => {
        if (err.status !== 401 || this.member) this.feedback = 'Dashboard unavailable. Reload to try again.';
      }
    });
  }

  save(data: Dashboard) {
    this.busy = true;
    this.http.put<Dashboard>(this.me, {listed:data.listed, ranked:data.ranked, grid:data.listed ? data.grid?.trim().toUpperCase() : "", subscribed:data.subscribed, sync:data.sync})
      .pipe(finalize(() => this.busy = false)).subscribe({
        next: updated => { this.member = this.dashboard = updated; this.feedback = 'Preferences saved.'; },
        error: err => this.feedback = err.status === 401 ? 'Session expired. Sign in again.' : 'Preferences were not saved.'
      });
  }

  logout() {
    this.busy = true;
    this.http.delete(this.me).pipe(finalize(() => this.busy = false)).subscribe({
      next: () => {
        this.member = this.dashboard = undefined;
        this.feedback = this.name = this.callsign = this.email = '';
        this.announcements = false;
        this.recovering = true;
      },
      error: () => this.feedback = 'Unable to sign out. Please try again.'
    });
  }

  unsubscribe() {
    this.busy = true;
    this.http.post('/api/gateway-cw/community/unsubscribe', {token:this.unsubscribeToken})
      .pipe(finalize(() => this.busy = false)).subscribe({
        next: () => { this.unsubscribeToken = ''; this.feedback = 'Unsubscribed from announcements.'; },
        error: () => this.feedback = 'Unable to unsubscribe. Please try again.'
      });
  }

  request() {
    if (this.busy || this.remaining) return;
    this.busy = true;
    this.feedback = '';
    const signup = this.recovering ? {} : { name: this.name.trim(), callsign: this.callsign.trim(), announcements: this.announcements };
    this.http.post(this.endpoint + '/request', { ...signup, email: this.email.trim() })
      .pipe(finalize(() => this.busy = false)).subscribe({
        next: () => {
          this.feedback = (this.recovering ? 'If you’ve already joined, check your inbox. For a first visit, choose Join free.' : 'Check your inbox to confirm your membership.')
            + ' The link expires in 30 minutes. Check your spam folder too.';
        },
        error: err => {
          if (err.status === 429) {
            const seconds = Number(err.headers.get('Retry-After'));
            this.cooldown(seconds > 0 ? seconds : 300);
            this.feedback = '';
            return;
          }
          this.feedback = err.status === 503 ? 'Email delivery is unavailable. Please contact the site administrator.'
            : err.status === 422 ? 'Check your email and name. Use a base call sign with letters and numbers or leave it blank.'
            : 'We couldn’t send the link. Please try again later.';
        }
      });
  }

  confirm() {
    if (!this.token || this.busy) return;
    this.busy = true;
    this.http.post<Member>(this.endpoint + '/confirm', { token: this.token })
      .pipe(finalize(() => this.busy = false)).subscribe({
        next: member => {
          this.member = member;
          this.token = this.feedback = '';
          this.load();
        },
        error: err => {
          if ([400, 409, 422].includes(err.status)) {
            this.token = '';
            this.feedback = err.status === 409 ? 'That call sign is reserved or already registered. Try recovering your membership.'
              : 'That link has expired or was already used. Request another link.';
          } else {
            this.feedback = 'Could not confirm your membership. Please try again.';
          }
        }
      });
  }

  eventTime(started:string) {
    return new Date(started).toISOString().slice(0,16).replace('T',' ');
  }

  @ViewChild('certificate') certificate?: ElementRef<HTMLCanvasElement>;
  @ViewChild('emblem') emblem?: ElementRef<HTMLImageElement>;
  exporting = false;
  ready = false;
  pdfError = '';

  preview(canvas: HTMLCanvasElement, emblem:HTMLImageElement) {
    if (!this.member) return;
    drawCertificate(canvas,this.member,emblem);
    this.ready = true;
  }

  async download(award = '') {
    if (!this.member || !this.certificate || !this.emblem || this.exporting) return;
    this.exporting = true;
    this.pdfError = '';
    try {
      await this.emblem.nativeElement.decode();
      const canvas = award ? document.createElement('canvas') : this.certificate.nativeElement;
      drawCertificate(canvas,this.member,this.emblem.nativeElement,award);
      await downloadCertificate(canvas,'Gateway-CW-'+this.member.number+(award?'-award':'-membership'));
    } catch {
      this.pdfError = 'Could not create the PDF. Reload the page and try again.';
    } finally {
      this.exporting = false;
    }
  }
}
