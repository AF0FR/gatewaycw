import {DatePipe} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {ChangeDetectionStrategy,Component, inject, input} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {finalize} from 'rxjs';

interface Lead {
  id:number; submitted:string; context:string; source:string; permission:string;
  extension:string|null; email:string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector:'gcw-research',
  imports:[FormsModule,RouterLink,DatePipe],
  templateUrl:'./research.component.html',
  styles:[`
    :host {display:block;min-width:0;overflow-wrap:anywhere}
    label,input,textarea {display:block;width:100%;min-width:0}
    label,summary {font-weight:650}
    input,textarea {border:1px solid #416461;border-radius:4px;padding:.5rem;background:#fff;margin:.3rem 0 1rem}
    button {cursor:pointer;color:#fff;background:#142f30;border-radius:4px;padding:.6rem 1rem;margin:.4rem .5rem .4rem 0}
    button:disabled {opacity:.6}
    summary {cursor:pointer;font:bold 1.6rem Georgia;border-top:1px solid #416461;padding:1rem 0}
    a {text-decoration:underline}
    article {margin:1rem 0;padding:1rem;background:#fffaf0}
    p {margin:.6rem 0;white-space:pre-wrap}
  `]
})
export class ResearchComponent {
  credential = input('');
  private http = inject(HttpClient);
  private url = '/api/gateway-cw/research';
  context = '';
  source = '';
  permission = 'For private research only';
  feedback = '';
  busy = false;
  reviewed = false;
  leads:Lead[] = [];
  get options() {return {headers:{Authorization:this.credential()}};}

  async submit(input:HTMLInputElement) {
    if (this.busy) return;
    const file = input.files?.[0];
    if (file && file.size > 2097152) {this.feedback = 'Choose a file up to 2 MiB.'; return;}
    this.busy = true;
    this.feedback = '';
    let attachment = '';
    if (file) {
      try {
        attachment = await new Promise<string>((resolve,reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      } catch {this.feedback = 'Could not read this file.'; this.busy = false; return;}
    }
    this.http.post<{id:number}>(this.url,{context:this.context,source:this.source,permission:this.permission,attachment})
      .pipe(finalize(() => this.busy=false)).subscribe({
        next:r => {
          this.feedback = 'Lead #' + r.id + ' submitted for private review. Thank you.';
          input.value = this.context = this.source = '';
          this.permission = 'For private research only';
        },
        error:e => this.feedback = e.status===401 ? 'Sign in through Members first. Open it in a new tab to keep this form.'
          : e.status===429 ? 'You can send five leads in 24 hours.' : 'Unable to submit. Check the fields and file format.'
      });
  }
  load() {
    this.busy = true;
    this.feedback = '';
    this.leads = [];
    this.http.get<Lead[]>(this.url+'?reviewed='+this.reviewed,this.options)
      .pipe(finalize(()=>this.busy=false)).subscribe({
        next:rows => this.leads=rows,
        error:()=>this.feedback='Unable to load submissions.'
      });
  }
  review(id:number) {
    this.http.put(this.url+'/'+id+'?reviewed='+!this.reviewed,null,this.options)
      .subscribe({next:()=>this.load(),error:()=>this.feedback='Unable to update submission.'});
  }
  download(lead:Lead) {
    this.http.get(this.url+'/'+lead.id+'/attachment',{...this.options,responseType:'blob'})
      .subscribe({next:blob=>{
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'lead-'+lead.id+'.'+lead.extension;
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      },error:()=>this.feedback='Download failed.'});
  }
}
