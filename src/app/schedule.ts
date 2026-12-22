const central = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago', hourCycle: 'h23', hour: 'numeric'
});

// Tuesday evening in Chicago falls on Wednesday at 00:00 or 01:00 UTC.
export function nextSlot(now: number, monthly = false) {
  const day = new Date(now);
  day.setUTCHours(0, monthly ? 30 : 0, 0, 0);
  day.setUTCDate(day.getUTCDate() + (10 - day.getUTCDay()) % 7);
  for (;;) {
    const tuesday = new Date(day.getTime() - 86400000);
    const start = day.getTime() + (Number(central.format(day)) === 19 ? 0 : 3600000);
    if (start > now && (!monthly || tuesday.getUTCDate() <= 7)) return start;
    day.setUTCDate(day.getUTCDate() + 7);
  }
}

// A published launch date is a Central calendar date, not a UTC instant.
export function publishedSlot(now:number, launch?:string|null, monthly=false) {
  if (!launch) return 0;
  return nextSlot(Math.max(now, Date.parse(launch + 'T12:00:00Z')), monthly);
}

export function calendar(start: number, name: string) {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const data = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Gateway CW//Nets//EN',
    'BEGIN:VEVENT', 'UID:' + stamp(start) + '@gatewaycw', 'DTSTAMP:' + stamp(Date.now()),
    'DTSTART:' + stamp(start), 'SUMMARY:' + name, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  const link = document.createElement('a');
  link.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(data);
  link.download = 'gateway-cw.ics';
  link.click();
}
