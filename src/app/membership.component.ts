import { Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

interface Member {
  number: string;
  name: string;
  callsign: string | null;
  joined: string;
}

@Component({
  standalone: true,
  selector: 'gcw-membership',
  imports: [FormsModule],
  templateUrl: './membership.component.html',
  styleUrl: './membership.component.css'
})
export class MembershipComponent {
  private http = inject(HttpClient);
  private endpoint = '/api/gateway-cw/membership';
  private fragment = inject(ActivatedRoute).snapshot.fragment ?? '';
  token = /^member=[A-Za-z0-9_-]{43}$/.test(this.fragment) ? this.fragment.slice(7) : '';
  recovering = false;
  name = '';
  callsign = '';
  email = '';
  announcements = false;
  busy = false;
  feedback = '';
  member?: Member;

  constructor() {
    const router = inject(Router);
    if (this.token) {
      void router.navigate([], { fragment: 'membership', replaceUrl: true });
    }
  }

  request() {
    if (this.busy) return;
    this.busy = true;
    this.feedback = '';
    const signup = this.recovering ? {} : { name: this.name.trim(), callsign: this.callsign.trim(), announcements: this.announcements };
    this.http.post(this.endpoint + '/request', { ...signup, email: this.email.trim() })
      .pipe(finalize(() => this.busy = false)).subscribe({
        next: () => {
          this.feedback = (this.recovering ? 'If you’re a member, check your inbox.' : 'Check your inbox to confirm your membership.')
            + ' The link expires in 30 minutes. Check your spam folder too.';
        },
        error: err => {
          this.feedback = err.status === 429 ? 'Please wait at least five minutes before requesting another link.'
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

  print() { window.print(); }
}
