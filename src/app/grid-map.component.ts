import {ChangeDetectionStrategy,AfterViewInit, Component, ElementRef, Input, OnDestroy, inject} from '@angular/core';
import * as L from 'leaflet';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector:'gcw-grid-map',
  template:'',
  styles: [':host{display:block;height:20rem;isolation:isolate}']
})
export class GridMapComponent implements AfterViewInit, OnDestroy {
  @Input({required:true}) grids!: {grid:string; count:number}[];
  private host = inject(ElementRef);
  private map?: L.Map;
  ngAfterViewInit() {
    const map = this.map = L.map(this.host.nativeElement,{scrollWheelZoom:false});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    const cells = L.featureGroup().addTo(map);
    for (const {grid,count} of this.grids) {
      const west = (grid.charCodeAt(0)-65)*20-180+Number(grid[2])*2;
      const south = (grid.charCodeAt(1)-65)*10-90+Number(grid[3]);
      L.rectangle([[south,west],[south+1,west+2]],{color:'#943413',fillOpacity:.35})
        .bindTooltip(grid+' · '+count,{permanent:true,direction:'center'}).addTo(cells);
    }
    map.fitBounds(cells.getBounds(),{padding:[20,20],maxZoom:7});
  }
  ngOnDestroy() { this.map?.remove(); }
}
