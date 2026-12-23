import {ChangeDetectionStrategy,AfterViewInit, Component, ElementRef, OnDestroy, ViewChild} from '@angular/core';
import * as L from 'leaflet';
import {plat} from './collection';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector:'gcw-oakville',
  template: `
    <figure>
      <figcaption>1909 · Oakville plat</figcaption>
      <div #historic role="region" aria-label="Oakville detail from the 1909 county plat"></div>
      <a [href]="source">Missouri Historical Society · sheet 45 ↗</a>
    </figure>
    <figure>
      <figcaption>Today · South St. Louis County</figcaption>
      <div #modern role="region" aria-label="Modern Telegraph Road in Oakville"></div>
      <a href="https://www.openstreetmap.org/#map=15/38.4740/-90.3039">Open full street map ↗</a>
    </figure>
    <button (click)="reset()">Reset both views</button>
  `,
  styles:[`
    :host {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;grid-column:1/-1;min-width:0}
    div {height:clamp(320px,46vw,520px);isolation:isolate;border:1px solid #81684c;background:#efe2c8}
    figcaption {font:bold 1.35rem Georgia;margin:.6rem 0}
    a {font-size:.9rem;text-decoration:underline}
    button {justify-self:start;background:#142f30;color:white;padding:.5rem .9rem;cursor:pointer}
    @media(max-width:720px){:host{grid-template-columns:100%}}
  `]
})
export class OakvilleComponent implements AfterViewInit, OnDestroy {
  @ViewChild('historic') historic!: ElementRef<HTMLElement>;
  @ViewChild('modern') modern!: ElementRef<HTMLElement>;
  source = plat;
  oldMap?: L.Map;
  newMap?: L.Map;
  ngAfterViewInit() {
    const sheet = L.latLngBounds([0,0],[7272,5366]);
    this.oldMap = L.map(this.historic.nativeElement,{crs:L.CRS.Simple,minZoom:-5,maxZoom:1,
      zoomSnap:.25,scrollWheelZoom:false,maxBounds:sheet,attributionControl:false});
    L.imageOverlay('assets/gatewaycw/oakville-1909.jpg',sheet,{alt:'1909 plat book, page 45'}).addTo(this.oldMap);
    this.newMap = L.map(this.modern.nativeElement,{scrollWheelZoom:false});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(this.newMap);
    this.reset();
  }
  reset() {
    this.oldMap?.fitBounds([[920,830],[2860,2400]]);
    this.newMap?.setView([38.474,-90.304],15);
  }
  ngOnDestroy() {this.oldMap?.remove(); this.newMap?.remove();}
}
