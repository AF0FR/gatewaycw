import { ResearchComponent } from './research.component';
import {HttpClient} from '@angular/common/http';
import { CommunityComponent } from './community.component';
import { ActivityComponent } from './log.component';
import { RouteMapComponent } from './route-map.component';
import { MembershipComponent } from './membership.component';
import {ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { calendar } from './schedule';
import pages from './pages.json';
import { Meta, Title } from '@angular/platform-browser';

import { TrainerComponent } from './trainer.component';
import { EventLogComponent } from './event-log.component';
import { OakvilleComponent } from './oakville.component';
import { TelegraphComponent } from './telegraph.component';
import { photographs, collection, milestones, records, shaffner, lemay, negatives } from './collection';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [NgTemplateOutlet, ResearchComponent, OakvilleComponent, TelegraphComponent, TrainerComponent, EventLogComponent, CommunityComponent, DatePipe, FormsModule, RouterLink, RouterLinkActive, MembershipComponent, ActivityComponent, RouteMapComponent],
  templateUrl: './gateway-cw.page.html',
  styleUrl: './gateway-cw.page.css'
})
export class GatewayCwPage {
  private title = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute).snapshot;
  private path = this.route.url[0]?.path || '';
  readonly page = (this.path === 'gatewaycw' ? '' : this.path) as keyof typeof pages;
  readonly events = [
    {title:'Telegraph Road Special Event', date:'Saturday–Sunday, July 24–25, 2027'},
    {title:'People’s Line anniversary net', date:'Tuesday, July 27, 2027 · 7 PM Central'}
  ];
  readonly anniversary = Date.parse('2027-07-28T00:00:00Z');
  calendar = calendar;
  readonly navigation = ['history', 'archive', 'nets', 'events', 'learn', 'members'] as const;
  readonly labels = { nets:'Nets', events:'Events', history:'Telegraph Road', learn:'Learn Morse', archive:'Archive', members:'Members' };
  readonly heading = pages[this.page]?.[0];
  menu = false;
  stats?: {members:number; nets:number};
  readonly lineSource = records.find(r => r.year === '1850')!.url;
  readonly cableSource = records.find(r => r.year === '1853')!.url;
  readonly manual = this.cableSource.split('#')[0];
  readonly builderSource = shaffner;
  readonly lemaySource = lemay;
  readonly photoIndex = negatives;
  readonly chapters = [
    ['trace','The King’s Trace'],['construction','Building the line'],['line','The People’s Line'],
    ['meramec','The Meramec'],['route','Route map'],['oakville','Oakville then and now'],
    ['equipment','Equipment photos'],['instrument','Working telegraph'],['radio','Amateur radio'],['questions','Research questions']
  ];
  readonly milestones = milestones;
  selected = milestones.find(m => m.year === '1850')!;
  readonly dispatch = milestones[Math.floor(Date.now()/86400000) % milestones.length];
  readonly collection = collection;
  readonly photographs = photographs;
  artifact = collection.find(item=>item.file===this.route.queryParamMap.get('image')) ?? collection[1];
  get position() {return milestones.indexOf(this.selected);}
  zoom = 100;
  query = '';
  get results() {
    return records.filter(r => [r.year, r.title, r.desc].join(' ').toLowerCase().includes(this.query.trim().toLowerCase()));
  }

  constructor() {
    const fragment = this.route.fragment ?? '';
    if (!this.page) {
      inject(HttpClient).get<{members:number;nets:number}>('/api/gateway-cw/community/stats')
        .subscribe({next: stats => this.stats = stats, error: () => undefined});
      const chapter = new Map([['trail','trace'], ['line','line'], ['crossing','meramec']]).get(fragment);
      if (chapter) {
        void this.router.navigate(['/history'], {fragment: chapter, replaceUrl: true});
        return;
      }
      const legacy = new Map([['membership','members'],['net','nets'],['learn','learn'],['history','history'],['archive','archive']]);
      const destination = fragment.startsWith('member=') ? 'members' : legacy.get(fragment);
      if (destination || this.path) {
        void this.router.navigate(['/' + (destination || '')], {
          fragment: fragment.startsWith('member=') ? fragment : undefined, replaceUrl: true
        });
        return;
      }
    }
    const title = this.heading + ' | Gateway CW';
    this.title.setTitle(title);
    const meta = inject(Meta);
    meta.updateTag({name:'description', content:pages[this.page][1]});
    meta.updateTag({property:'og:title', content:title});
    meta.updateTag({property:'og:description', content:pages[this.page][1]});
    meta.updateTag({name:'robots', content:meta.getTag('name="gcw-preview"') || ['admin','404'].includes(this.page) ? 'noindex' : 'index,follow'});
  }

  loadDispatch(text: string) {
    void this.router.navigate(['/learn'], {state: {dispatch: text}});
  }

}
