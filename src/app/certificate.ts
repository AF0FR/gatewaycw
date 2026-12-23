import {encode} from './morse';

interface Recipient {name:string; callsign:string|null; number:string; joined:string}
const ink='#103938', gold='#aa7836', rust='#9d4227', paper='#fffaf0';

export function drawCertificate(canvas:HTMLCanvasElement, member:Recipient, emblem:HTMLImageElement, award='') {
  // 300 pixels per inch on US Letter. All dimensions below are hundredths of an inch.
  canvas.width=3300;
  canvas.height=2550;
  const c=canvas.getContext('2d')!;
  c.scale(3,3);
  const line=(d:string,color=ink,width=1)=>{
    c.strokeStyle=color;
    c.lineWidth=width;
    c.stroke(new Path2D(d));
  };
  const fill=(d:string,color=ink)=>{
    c.fillStyle=color;
    c.fill(new Path2D(d));
  };
  const circle=(x:number,y:number,r:number,color:string)=>{
    c.fillStyle=color;
    c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fill();
  };
  const label=(text:string,y:number,font:string,color=ink,x=550,max=900,tracking=0)=>{
    c.fillStyle=color;
    c.textAlign='center';
    c.font=font;
    c.letterSpacing=tracking+'px';
    c.fillText(text,x,y,max);
    c.letterSpacing='0px';
  };
  c.fillStyle=paper;
  c.fillRect(0,0,1100,850);
  for(const [offset,width,color] of [[36,4,ink],[43,1,ink],[49,2,gold],[61,1,gold]] as const){
    c.strokeStyle=color;
    c.lineWidth=width;
    c.strokeRect(offset,offset,1100-2*offset,850-2*offset);
  }
  // Interlaced engraved corners, reflected around the sheet.
  for(const sx of [1,-1]) for(const sy of [1,-1]){
    c.save();
    c.translate(sx===1?0:1100,sy===1?0:850);
    c.scale(sx,sy);
    for(let i=0;i<2;i++){
      line('M55 193 Q55 96 82 78 C119 54 122 106 92 99 C65 93 98 69 106 89 C114 110 79 143 71 160',gold,1.6);
      fill('M60 212 Q66 172 82 155 Q79 182 60 212');
      fill('M71 136 Q72 115 88 105 Q85 120 71 136',gold);
      c.transform(0,1,1,0,0,0);
    }
    fill('M55 68L68 55L81 68L68 81Z',ink);
    circle(68,68,3,gold);
    c.restore();
  }
  // Seal and small ornamental rules.
  for(let i=0;i<72;i++){
    c.save(); c.translate(550,136); c.rotate(i*Math.PI/36);
    line('M0 -47 Q-12 -69 0 -58 Q12 -47 0 -47',gold,.85);
    c.restore();
  }
  circle(550,136,50,ink);
  circle(550,136,48,paper);
  c.drawImage(emblem,504,90,92,92);
  for(const x of [353,747]){
    line('M'+(x-115)+' 135h230',gold);
    fill('M'+(x-127)+' 135l6 -4 6 4 -6 4Z M'+(x+115)+' 135l6 -4 6 4 -6 4Z',gold);
  }
  label('TELEGRAPH ROAD',121,'bold 14px sans-serif',ink,353,240,3);
  label('EST. 1850 · ST. LOUIS, MO',121,'bold 14px sans-serif',ink,747,240,1.5);
  label('Gateway CW',259,'bold 76px Georgia, serif');
  label(award?'CERTIFICATE OF PARTICIPATION':'CERTIFICATE OF LIFETIME MEMBERSHIP',306,'bold 20px Georgia, serif',rust,550,860,4);
  label(award?'Presented to':'This certifies that',363,'italic 26px Georgia, serif');
  const name=member.name.trim();
  c.font='bold 68px Georgia, serif';
  if(c.measureText(name).width>1050){
    let split=Math.floor(name.length/2);
    const spaces=[...name.matchAll(/ /g)].map(m=>m.index!);
    if(spaces.length) split=spaces.sort((a,b)=>Math.abs(a-split)-Math.abs(b-split))[0];
    label(name.slice(0,split),415,'bold 46px Georgia, serif',ink,550,840);
    label(name.slice(split).trim(),468,'bold 46px Georgia, serif',ink,550,840);
  } else label(name,447,c.font,ink,550,845);
  line('M247 486H853',gold,1.5);
  if(member.callsign) label(member.callsign,531,'bold 34px monospace',rust,550,640,5);
  label(award || 'is a lifetime member of Gateway CW.',member.callsign?573:543,'italic 26px Georgia, serif',ink,550,710);

  // A roadside wire receding toward the Mississippi and the Gateway Arch.
  c.save();
  c.beginPath(); c.rect(90,575,920,175); c.clip();
  const horizon=704;
  c.save(); c.beginPath(); c.rect(838,630,94,74); c.clip();
  circle(885,684,43,'#e5a06b');
  c.restore();
  for(let y=653;y<705;y+=5) line('M835 '+y+'h100',paper,1.5);
  fill('M90 678 Q190 643 315 698 Q390 707 470 705 H745 Q810 690 920 698 L1010 664V715H90Z','#adbbb0');
  for(let i=0;i<38;i++){
    const x=718+i*8, h=7+Math.round((Math.sin(i*1.7)+1)*12)+(i%7===0?17:0);
    c.fillStyle='#52716a'; c.fillRect(x,horizon-h,9,h);
  }
  fill('M814 705 C833 553 935 553 956 705 H939 C925 563 842 563 831 705Z');
  fill('M90 693 Q175 657 281 699 L400 708 H690 Q853 694 1010 686 V712 H90Z');
  for(let i=0;i<90;i++){
    const x=105+(i*173)%875, y=714+(i*7)%31;
    line('M'+x+' '+y+'h'+(6+(i*23)%52),i%4?'#7d9789':gold,1);
  }
  const poles=[[131,502,216],[213,590,124],[282,639,72],[335,663,46],[378,680,28]];
  c.restore();
  for(const [i,[x,y,h]] of poles.entries()){
    c.save(); c.translate(x,y); c.scale(h/200,h/200);
    fill('M-4 0H4L7 200H-7Z');
    for(const top of [17,40]){
      line('M-32 '+top+'h64',ink,6);
      for(const dx of [-25,25]) line('M'+dx+' '+top+'v-9',ink,5);
      line('M-22 '+top+'l22 23 22 -23',ink,2);
    }
    c.restore();
    const next=poles[i+1];
    if(next) for(const top of [9,32]){
      const start=y+top*h/200, end=next[1]+top*next[2]/200;
      line('M'+(x+25*h/200)+' '+start+' Q'+(x+48)+' '+end+' '+(next[0]+25*next[2]/200)+' '+end,ink,1.6);
    }
  }
  const date=new Date(member.joined.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
  label('MEMBER NUMBER',621,'bold 12px sans-serif',rust,429,200,2);
  label('MEMBER SINCE',621,'bold 12px sans-serif',rust,671,200,2);
  label('GCW #'+member.number,655,'bold 24px Georgia, serif',ink,429,210);
  label(date,655,'bold 23px Georgia, serif',ink,671,215);
  line('M550 607V663',gold);
  label('From Wire to Wireless',776,'italic 22px Georgia, serif',ink,550,240);
  const code=encode('GCW');
  for(const x of [235,695]){
    let pos=x;
    for(const mark of code){
      if(mark==='.') circle(pos,769,2.5,rust);
      if(mark==='-') line('M'+pos+' 769h12',rust,4);
      pos+=mark==='-'?20:10;
    }
  }
}

export async function downloadCertificate(canvas:HTMLCanvasElement, filename:string) {
  const {PDFDocument}=await import('pdf-lib');
  const pdf=await PDFDocument.create();
  pdf.setTitle(filename);
  pdf.setAuthor('Gateway CW');
  const page=pdf.addPage([792,612]);
  const art=await pdf.embedJpg(canvas.toDataURL('image/jpeg',.98));
  page.drawImage(art,{width:792,height:612});
  const blob=new Blob([new Uint8Array(await pdf.save())],{type:'application/pdf'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;
  link.download=filename+'.pdf';
  link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),60000);
}
