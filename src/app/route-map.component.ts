import {ChangeDetectionStrategy, AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import {plat} from './collection';
import * as L from 'leaflet';

const trace = 'https://jeffcomohistory.org/LisasHistoryArticles/JeffCountyHistory.pdf#page=2';
const cable = 'https://telemuseum1.org/wp-content/uploads/2025/03/9753.2-Electric-Telegraph-Manual-1855-Reformated.pdf#page=50';
const network = 'https://www.uspcs.org/wp-content/uploads/2018/08/ASCC-Vol_III-454p-Bookmarked_and_ClearScanned.pdf#page=126';
const line = 'https://ldsgenealogy.com/MO/books/History-of-Saint-Louis-City-and-County-from-the-earliest-periods-to-the-present-day-including-biographical-sketches-of-representative-men-part-96.htm';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'gcw-route-map',
  standalone: true,
  template: `
    <div #canvas role="region" aria-label="King’s Trace and the St. Louis to Nashville telegraph corridor"></div>
    <nav aria-label="Explore places">
      @for (place of places; track place.name) {
        <button [attr.aria-pressed]="selected === place" (click)="focus(place)">{{place.name}}</button>
      }
      <button (click)="overview()">St. Louis to Nashville</button>
    </nav>
    <p aria-live="polite"><b>{{selected.name}}</b> · {{selected.note}} <a [href]="selected.source">Read the account ↗</a></p>
    <p>Follow the green road south toward New Madrid or the dashed rust wire east from Cape Girardeau. Both lines connect modern landmarks to illustrate the general route. The blue circle highlights the area of the later cable crossing. Its landing points remain unknown.</p>
  `,
  styles: [`
    :host {display:block;grid-column:1/-1;min-width:0}
    div {height:clamp(340px,50vh,510px);isolation:isolate}
    nav {display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0}
    button {border:1px solid;padding:.4rem .75rem;cursor:pointer;font-weight:600}
    button[aria-pressed=true] {color:#fff;background:#142f30}
    p {margin:.65rem 0;max-width:80ch}
    a {text-decoration:underline}
  `]
})
export class RouteMapComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') canvas!: ElementRef<HTMLElement>;
  map?: L.Map;
  readonly oakville = {name:'Oakville', point:L.latLng(38.474,-90.304), note:'A 1909 plat labels Telegraph Road at Cliff Cave Road and Baumgartner Road. We still need local records to locate individual poles.',source:plat};
  readonly meramec = {name:'Meramec River', point:L.latLng(38.3906,-90.3442), note:'In 1853 crews laid 1,600 feet of underwater cable near the mouth of the Meramec. The 1855 account leaves open how the first wire crossed in 1850.',source:cable};
  readonly cape = {name:'Cape Girardeau', point:L.latLng(37.306,-89.519), note:'Here the wire crossed the Mississippi into Illinois on tall masts. The route turned toward Paducah, Kentucky.',source:network};
  readonly corridor = [
    {name:'St. Louis', point:L.latLng(38.627,-90.199), note:'Follow the older road south from the city, or trace the service that opened to Cape Girardeau in March 1850.',source:line},
    this.oakville,
    {name:'Kimmswick', point:L.latLng(38.365,-90.363), note:'Travelers on the old road reached this area after crossing the Meramec at Gamache’s ferry.',source:trace},
    {name:'Ste. Genevieve', point:L.latLng(37.98,-90.042), note:'The King’s Trace linked this Mississippi settlement with St. Louis.',source:trace},
  ];
  readonly road = [
    ...this.corridor,
    {name:'New Madrid', point:L.latLng(36.587,-89.527), note:'The Jefferson County account follows the road this far south.',source:trace}
  ];
  readonly wire = [
    ...this.corridor, this.cape,
    {name:'Paducah', point:L.latLng(37.087,-88.6), note:'The wire crossed the Ohio at Paducah. The Tennessee and Cumberland rivers posed two more crossings on the way to Nashville.',source:network},
    {name:'Clarksville', point:L.latLng(36.529,-87.36), note:'The line passed through Clarksville, Tennessee, before reaching Nashville.',source:network},
    {name:'Nashville', point:L.latLng(36.163,-86.782), note:'Here the St. Louis line joined other telegraph networks that carried messages south to New Orleans.',source:network}
  ];
  readonly places = [...new Set([this.corridor[0],this.oakville,this.meramec,...this.wire,...this.road])];
  selected = this.meramec;
  ngAfterViewInit() {
    const map = this.map = L.map(this.canvas.nativeElement,{scrollWheelZoom:false});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom:19
    }).addTo(map);
    const road = L.polyline(this.road.map(p=>p.point),{color:'#142f30',weight:6}).addTo(map);
    const wire = L.polyline(this.wire.map(p=>p.point),{color:'#a43e1d',dashArray:'7 6',weight:4}).addTo(map);
    const crossing = L.circle(this.meramec.point,{radius:1800,color:'#22678f',weight:2,fillOpacity:.18})
      .bindTooltip('1853 · Meramec cable area').on('click',()=>this.focus(this.meramec)).addTo(map);
    L.control.layers({}, {'King’s Trace':road,'1850 connection':wire,'1853 cable area':crossing}).addTo(map);
    for (const p of this.places) {
      if (p === this.meramec) continue;
      L.circleMarker(p.point,{radius:8,color:'#142f30',fillColor:'#ffc38d',fillOpacity:1})
        .bindTooltip(p.name).on('click',()=>this.focus(p)).addTo(map);
    }
    this.focus(this.meramec);
  }
  focus(place: typeof this.selected) {
    this.selected = place;
    if (place === this.meramec) {
      const area = L.latLngBounds([this.oakville.point, this.meramec.point, this.corridor[2].point]);
      this.map?.fitBounds(area,{padding:[32,32]});
      return;
    }
    this.map?.setView(place.point,11);
  }
  overview() { this.map?.fitBounds(L.latLngBounds(this.places.map(p=>p.point)),{padding:[24,24]}); }
  ngOnDestroy() { this.map?.remove(); }
}
