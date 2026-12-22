export const milestones = [
  {year:'1776', title:'A ferry across the Meramec', text:'Jean Baptiste Gamache takes up the offer to establish a crossing near the river’s mouth.', anchor:'ferry', practice:'CROSS THE MERAMEC'},
  {year:'1789', title:'The King’s Trace', text:'A trail marked as a road carries travelers south from St. Louis. Telegraph crews later follow the route.', anchor:'trace', practice:'KINGS TRACE'},
  {year:'1844', title:'A message on paper', text:'A key pressed in Washington leaves marks on paper in Baltimore. Look beneath the marks for the written transcription.', anchor:'paper', practice:'WHAT HATH GOD WROUGHT'},
  {year:'1847', title:'Across the Mississippi', text:'A St. Louis letter describes the line reaching the opposite bank and the hope of a New Year’s greeting.', anchor:'letter', practice:'NEW YEAR GREETINGS'},
  {year:'1849', title:'Building south', text:'Shaffner dates construction south of St. Louis to 1849 and 1850. The builders faced four major river crossings along the way.', anchor:'construction', practice:'BUILD THE LINE SOUTH'},
  {year:'1850', title:'The People’s Line', text:'The St. Louis to Cape Girardeau section opens in March. Dispatches reach New Orleans on the completed line in July.', anchor:'line', practice:'ST LOUIS TO NEW ORLEANS'},
  {year:'1853', title:'A network of stations', text:'Charles Barr maps telegraph stations and rates. Follow the Mississippi between St. Louis and New Orleans.', anchor:'rates', practice:'TELEGRAPH STATIONS'},
  {year:'1866', title:'An ocean crossing', text:'A lasting cable connection carries messages across the Atlantic.', anchor:'cable', practice:'ATLANTIC CABLE'},
  {year:'1908', title:'Reading the tape', text:'A photograph of Barclay equipment shows operators working with paper tape. Follow the strip from the instrument to the reader.', anchor:'equipment', practice:'MESSAGE RECEIVED'},
  {year:'1909', title:'A crossroads in Oakville', text:'A county plat marks Telegraph Road, two stores and a school near the junction of Baumgartner and Cliff Cave roads.', anchor:'oakville', practice:'OAKVILLE CROSSROADS'},
  {year:'1921', title:'Across the Atlantic by radio', text:'In Scotland, Paul Godley copies the signal of Connecticut amateur station 1BCG.', anchor:'radio', practice:'1BCG'},
  {year:'1943', title:'A room full of connections', text:'In Chicago, Jack Delano photographs a railroad telegraph switchboard. Look for the cords that connect rows of sockets.', anchor:'equipment', practice:'UNION STATION'},
  {year:'1961', title:'Twelve frames on Telegraph Road', text:'A job index records twelve negatives of the 5500 block. What might the photographs reveal about the roadside?', anchor:'questions', practice:'TELEGRAPH ROAD'},
  {year:'2027', title:'Telegraph Road returns to the air', text:'The planned special event invites operators to copy historical dispatches on the amateur bands.', anchor:'', practice:'CQ GCW GCW DE AF0FR K'}
];

const waterfront = {year:1855, kind:'Lithograph', author:'Leopold Gast & Brother', source:'https://www.loc.gov/item/2006690475/', practice:'ST LOUIS WATERFRONT'};
export const collection = [
  {year:1844, kind:'Paper tape', title:'Washington to Baltimore', author:'Samuel F. B. Morse', file:'morse-1844.jpg',
    source:'https://www.loc.gov/resource/mcc.019/?sp=1', practice:'WHAT HATH GOD WROUGHT',
    detail:'Compare the register marks with the handwritten letters underneath. Scroll across the strip to follow the message.'},
  {year:1853, kind:'Map', title:'Telegraph stations and rates', author:'Charles B. Barr', file:'barr-1853.jpg',
    source:'https://www.loc.gov/item/97683602/', practice:'ST LOUIS TO NEW ORLEANS',
    detail:'Find the rate table on the left. Compare the cost of sending a message from Pittsburgh to two different river towns.'},
  {...waterfront, title:'St. Louis waterfront · Left panel', file:'st-louis-left-1855.jpg',
    detail:'Find the locomotive and steamboat in the left panel. How would a letter cross the river?'},
  {...waterfront, title:'St. Louis waterfront · Right panel', file:'st-louis-right-1855.jpg',
    detail:'Look for warehouses along the levee and wagons on the near bank in the right panel.'}
];

export const records = [
  {
    "year": "1789",
    "title": "The King’s Trace and Gamache’s ferry",
    "desc": "Jefferson County history · PDF, page 2",
    "url": "https://jeffcomohistory.org/LisasHistoryArticles/JeffCountyHistory.pdf#page=2"
  },
  {
    "year": "1847",
    "title": "A letter from Henry S. Carter to Harriet V. Reel",
    "desc": "Missouri Historical Society · Letter excerpts",
    "url": "https://mohistory.mobiusconsortium.org/repositories/2/archival_objects/17070"
  },
  {
    "year": "1850",
    "title": "The opening of the People’s Line",
    "desc": "History of Saint Louis City and County · Part 96",
    "url": "https://ldsgenealogy.com/MO/books/History-of-Saint-Louis-City-and-County-from-the-earliest-periods-to-the-present-day-including-biographical-sketches-of-representative-men-part-96.htm"
  },
  {
    "year": "1853",
    "title": "The Meramec cable crossing",
    "desc": "Electric Telegraph Manual · PDF, page 50",
    "url": "https://telemuseum1.org/wp-content/uploads/2025/03/9753.2-Electric-Telegraph-Manual-1855-Reformated.pdf#page=50"
  },
  {
    "year": "1866",
    "title": "The impact of the telegraph",
    "desc": "Library of Congress · Samuel Morse Papers",
    "url": "https://www.loc.gov/static/collections/samuel-morse-papers/articles-and-essays/collection-highlights/impact-of-the-telegraph.html"
  },
  {
    "year": "1921",
    "title": "Transatlantic amateur radio tests",
    "desc": "ARRL · Radio history",
    "url": "https://www.arrl.org/transatlantic"
  }
];

export const shaffner = 'https://www.e-rara.ch/download/pdf/15681374.pdf#page=8';
export const lemay = 'https://mostateparks.com/sites/mostateparks/files/Lemay%20PI%20Report.pdf';
export const negatives = 'https://images.mohistory.org/files/derivatives/P0403/P0403_Series%206%20Job%20Index.pdf#page=45';
export const plat = 'https://commons.wikimedia.org/wiki/File%3APlat_book_of_St._Louis_County%2C_Missouri_%28Page_45%29_%28McDermott_%26_Hayden%27s_Hanover_Heights_Add.%2C_on_Brannon_Tract_survey_1953%2C_in_Carondelet_Township%2C_44-6%3B_Oakville%2C_Carondelet_Twp._4_-_DPLA_-_f915609616ce0ce1af52dc10322ec2ff.jpg';
collection.push(
  {year:1909,kind:'County plat · page 45',title:'Oakville and Barrack Heights',author:'Northwest Publishing Company',file:'oakville-1909.jpg',source:plat,practice:'OAKVILLE TELEGRAPH ROAD',
    detail:'Look at the lower left for Oakville. Follow Telegraph Road past the school to the store and saloon at Cliff Cave Road. The sheet includes separate plats at different scales. Missouri Historical Society via DPLA and Wikimedia Commons.'},
  {year:1908,kind:'Photograph',title:'At the receiving tape',author:'Library of Congress',file:'barclay-1908.jpg',source:'https://www.loc.gov/pictures/item/2013647215/',practice:'MESSAGE RECEIVED',
    detail:'Follow the strip of paper to the operator’s hand. These Barclay instruments show a later stage in telegraphy. The photograph is an equipment comparison, with no known connection to Oakville.'}
);
records.push(
  {year:'1849–50',title:'Shaffner and the McAfees build south from St. Louis',desc:'Tal P. Shaffner · The Telegraph Manual, 1859, pp. 663–664',url:shaffner},
  {year:'1909',title:'Oakville at Baumgartner and Cliff Cave roads',desc:'Plat book of St. Louis County · page 45',url:plat},
  {year:'1961',title:'5500 block of Telegraph Road',desc:'Missouri Historical Society · job P0403-61339, index only',url:negatives},
  {year:'Lemay',title:'An earlier alignment on Wachtel',desc:'Missouri State Parks · Lemay survey, search for Wachtel',url:lemay}
);

const board = {year:1943,kind:'Photograph',title:'Switchboard at Chicago Union Station',
  author:'Jack Delano · Library of Congress',file:'switchboard-1943.jpg',
  source:'https://www.loc.gov/resource/fsa.8d24981/',practice:'UNION STATION',
  detail:'Follow a loop of cord up to the sockets under the operator’s hand. This is the Pennsylvania Railroad telegraph room in Chicago in January 1943.'};
collection.push(board);
export const photographs = collection.filter(item=>item.kind==='Photograph');
for (const photo of photographs) {
  records.push({year:String(photo.year),title:photo.title,desc:photo.author+' · Telegraph equipment photograph',url:photo.source});
}
