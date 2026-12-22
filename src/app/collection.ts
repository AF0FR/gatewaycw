export const milestones = [
  {year:'1776', title:'A ferry across the Meramec', text:'Jean Baptiste Gamache takes up the offer to establish a crossing near the river’s mouth.', anchor:'ferry', practice:'CROSS THE MERAMEC'},
  {year:'1789', title:'The King’s Trace', text:'A trail marked as a road carries travelers south from St. Louis. Telegraph crews later follow the route.', anchor:'trace', practice:'KINGS TRACE'},
  {year:'1844', title:'A message on paper', text:'A key pressed in Washington leaves marks on paper in Baltimore. Look beneath the marks for the written transcription.', anchor:'paper', practice:'WHAT HATH GOD WROUGHT'},
  {year:'1847', title:'Across the Mississippi', text:'A St. Louis letter describes the line reaching the opposite bank and the hope of a New Year’s greeting.', anchor:'letter', practice:'NEW YEAR GREETINGS'},
  {year:'1850', title:'The People’s Line', text:'The St. Louis to Cape Girardeau section opens in March. Dispatches reach New Orleans on the completed line in July.', anchor:'line', practice:'ST LOUIS TO NEW ORLEANS'},
  {year:'1853', title:'A network of stations', text:'Charles Barr maps telegraph stations and rates. Follow the Mississippi between St. Louis and New Orleans.', anchor:'rates', practice:'TELEGRAPH STATIONS'},
  {year:'1866', title:'An ocean crossing', text:'A lasting cable connection carries messages across the Atlantic.', anchor:'cable', practice:'ATLANTIC CABLE'},
  {year:'1921', title:'Across the Atlantic by radio', text:'In Scotland, Paul Godley copies the signal of Connecticut amateur station 1BCG.', anchor:'radio', practice:'1BCG'},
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
