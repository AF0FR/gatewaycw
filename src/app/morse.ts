const codes = '.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.'.split(' ');
export const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((char,i) => ({char, code:codes[i]}));
const alphabet = new Map(letters.map(l => [l.char,l.code]));

export const clean = (text:string) => text.toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
export function encode(text:string) {
  return clean(text).split(' ').map(word => [...word].map(c => alphabet.get(c)).join(' ')).join(' / ');
}

export function notes(text:string, speed:number, effective:number) {
  const unit = 1.2 / speed;
  // PARIS has 31 mark/intra-character units and 19 spacing units.
  const gap = (60 / Math.min(speed,effective) - 31 * unit) / 19;
  const result: {start:number; end:number}[] = [];
  let t = 0;
  for (const char of clean(text)) {
    if (char === ' ') { t += 4 * gap; continue; }
    for (const symbol of alphabet.get(char)!) {
      const end = t + (symbol === '.' ? unit : 3 * unit);
      result.push({start:t,end});
      t = end + unit;
    }
    t += 3 * gap - unit;
  }
  return result;
}

export function accuracy(expected:string, copy:string) {
  const a = clean(expected), b = clean(copy);
  let row = Array.from({length:b.length+1}, (_,i) => i);
  for (let i=1; i<=a.length; i++) {
    const next = [i];
    for (let j=1; j<=b.length; j++) {
      next.push(Math.min(row[j]+1,next[j-1]+1,row[j-1]+Number(a[i-1] !== b[j-1])));
    }
    row = next;
  }
  const errors = row[b.length];
  return Math.round(100 * (1 - errors / Math.max(a.length,b.length,1)));
}

const dispatches = [
  'WIRE OPEN TO CAPE GIRARDEAU', 'FERRY AT THE MERAMEC', 'NEWS FROM ST LOUIS',
  'FOLLOW THE KINGS TRACE', 'NEW ORLEANS ON THE LINE', '1BCG HEARD IN SCOTLAND',
  'TELEGRAPH ROAD MISSOURI', 'CABLE ACROSS THE MERAMEC', 'WASHINGTON TO BALTIMORE',
  'TRACE THE WIRE TO NASHVILLE', 'ATLANTIC CABLE 1866', 'MEET AT THE RIVER',
  'THE PEOPLES LINE 1850', 'MESSAGE FOR THE STATION'
];
export function daily(now:number) {
  return {date:new Date(now).toISOString().slice(0,10), text:dispatches[Math.floor(now/86400000)%dispatches.length]};
}

export function randomCall() {
  const pick = (choices:string) => choices[Math.floor(Math.random()*choices.length)];
  const letter = () => pick('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  return pick('KNW') + pick('0123456789') + letter() + letter() + letter();
}
