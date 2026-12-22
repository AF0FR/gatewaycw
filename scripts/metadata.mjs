import {readFileSync, writeFileSync} from 'node:fs';
import pages from '../src/app/pages.json' with {type:'json'};

const directory = 'dist/gatewaycw/browser/';
const template = readFileSync(directory + 'index.html','utf8');
if (process.env.VERCEL_ENV === "production" && !process.env.GCW_SITE_URL) throw new Error("Set GCW_SITE_URL before production deployment");
const origin = new URL(process.env.GCW_SITE_URL || 'http://localhost:4200').origin;
const url = path => origin + '/' + path;
const write = (file, text) => writeFileSync(directory + file, text);
const publicPages = Object.keys(pages).filter(path => !['admin','404'].includes(path));
for (const [path, [label, description]] of Object.entries(pages)) {
  const title = label + ' | Gateway CW';
  const tags = [
    '<title>' + title + '</title>',
    '<meta name="description" content="' + description + '">',
    '<meta property="og:title" content="' + title + '">',
    '<meta property="og:description" content="' + description + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:image" content="' + url('assets/gatewaycw/barr-1853.jpg') + '">',
    '<meta property="og:url" content="' + url(path) + '">',
    '<link rel="canonical" href="' + url(path) + '">'
  ];
  if (['admin','404'].includes(path)) tags.push('<meta name="robots" content="noindex">');
  if (path === 'events') {
    const event = {
      '@context':'https://schema.org', '@type':'Event', name:'Telegraph Road Special Event',
      startDate:'2027-07-24', endDate:'2027-07-25', url:url(path),
      description:'Historical dispatches on 80m, 40m and 20m CW.',
      organizer:{'@type':'Organization', name:'Gateway CW', url:url('')}
    };
    tags.push('<script type="application/ld+json">' + JSON.stringify(event) + '</script>');
  }
  write((path || 'index') + '.html', template.replace(/<title>.*?<\/title>/, tags.join('\n')));
}
write('sitemap.xml','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  publicPages.map(path => '<url><loc>' + url(path) + '</loc></url>').join('\n') + '</urlset>');
write('robots.txt','User-agent: *\nAllow: /\nSitemap: ' + url('sitemap.xml') + '\n');
