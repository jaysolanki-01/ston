/**
 * Country -> state -> cities, each city with approximate coordinates.
 * Used by the Add lead form so state and city are pick-lists and choosing a city
 * drops a map pin immediately (works offline). Not exhaustive: the form always
 * offers "Other" so any place can still be typed.
 *
 * Format per state: "City:lat,lng;City:lat,lng"
 */
export interface City { name: string; lat: number; lng: number }

const RAW: Record<string, Record<string, string>> = {
  India: {
    'Andhra Pradesh': 'Visakhapatnam:17.69,83.22;Vijayawada:16.51,80.65;Guntur:16.31,80.44;Tirupati:13.63,79.42;Nellore:14.44,79.99;Kurnool:15.83,78.04',
    'Arunachal Pradesh': 'Itanagar:27.08,93.61;Naharlagun:27.1,93.7',
    'Assam': 'Guwahati:26.14,91.74;Silchar:24.83,92.78;Dibrugarh:27.48,94.91;Jorhat:26.75,94.2;Tezpur:26.63,92.8',
    'Bihar': 'Patna:25.59,85.14;Gaya:24.8,85.0;Bhagalpur:25.24,86.97;Muzaffarpur:26.12,85.39;Darbhanga:26.15,85.9',
    'Chandigarh': 'Chandigarh:30.73,76.78',
    'Chhattisgarh': 'Raipur:21.25,81.63;Bhilai:21.21,81.38;Bilaspur:22.08,82.15;Korba:22.35,82.68;Durg:21.19,81.28',
    'Delhi': 'New Delhi:28.61,77.21;Dwarka:28.59,77.05;Rohini:28.74,77.07;Saket:28.52,77.21;Karol Bagh:28.65,77.19',
    'Goa': 'Panaji:15.5,73.83;Margao:15.27,73.96;Vasco da Gama:15.4,73.81;Mapusa:15.59,73.81',
    'Gujarat': 'Ahmedabad:23.02,72.57;Surat:21.17,72.83;Vadodara:22.31,73.18;Rajkot:22.3,70.8;Gandhinagar:23.22,72.65;Bhavnagar:21.76,72.15;Jamnagar:22.47,70.06;Junagadh:21.52,70.46;Anand:22.56,72.96;Morbi:22.82,70.84;Mehsana:23.6,72.4;Bharuch:21.7,72.99;Vapi:20.37,72.9;Navsari:20.95,72.93',
    'Haryana': 'Gurugram:28.46,77.03;Faridabad:28.41,77.31;Panipat:29.39,76.97;Ambala:30.38,76.78;Karnal:29.69,76.99;Hisar:29.15,75.72;Rohtak:28.9,76.61;Sonipat:28.99,77.02',
    'Himachal Pradesh': 'Shimla:31.1,77.17;Dharamshala:32.22,76.32;Solan:30.91,77.1;Mandi:31.71,76.93;Manali:32.24,77.19',
    'Jammu & Kashmir': 'Srinagar:34.08,74.8;Jammu:32.73,74.86;Anantnag:33.73,75.15;Baramulla:34.2,74.34',
    'Jharkhand': 'Ranchi:23.34,85.31;Jamshedpur:22.8,86.2;Dhanbad:23.8,86.43;Bokaro:23.67,86.15;Hazaribagh:23.99,85.36',
    'Karnataka': 'Bengaluru:12.97,77.59;Mysuru:12.3,76.64;Hubballi:15.36,75.12;Mangaluru:12.91,74.86;Belagavi:15.85,74.5;Kalaburagi:17.33,76.83;Davangere:14.47,75.92;Ballari:15.14,76.92;Shivamogga:13.93,75.57',
    'Kerala': 'Thiruvananthapuram:8.52,76.94;Kochi:9.93,76.27;Kozhikode:11.26,75.78;Thrissur:10.53,76.21;Kollam:8.89,76.61;Kannur:11.87,75.37;Palakkad:10.78,76.65',
    'Ladakh': 'Leh:34.16,77.58;Kargil:34.56,76.13',
    'Madhya Pradesh': 'Indore:22.72,75.86;Bhopal:23.26,77.41;Jabalpur:23.18,79.99;Gwalior:26.22,78.18;Ujjain:23.18,75.78;Sagar:23.84,78.74;Satna:24.6,80.83',
    'Maharashtra': 'Mumbai:19.08,72.88;Pune:18.52,73.86;Nagpur:21.15,79.09;Nashik:19.99,73.79;Thane:19.22,72.98;Navi Mumbai:19.03,73.03;Aurangabad:19.88,75.34;Solapur:17.66,75.91;Kolhapur:16.7,74.24;Amravati:20.93,77.75;Sangli:16.85,74.56;Jalgaon:21.0,75.56;Akola:20.71,77.0;Latur:18.4,76.56',
    'Manipur': 'Imphal:24.82,93.94;Thoubal:24.63,94.0',
    'Meghalaya': 'Shillong:25.57,91.88;Tura:25.51,90.2',
    'Mizoram': 'Aizawl:23.73,92.72;Lunglei:22.88,92.73',
    'Nagaland': 'Kohima:25.67,94.11;Dimapur:25.91,93.73',
    'Odisha': 'Bhubaneswar:20.3,85.82;Cuttack:20.46,85.88;Rourkela:22.26,84.85;Berhampur:19.31,84.79;Sambalpur:21.47,83.97',
    'Puducherry': 'Puducherry:11.93,79.83',
    'Punjab': 'Ludhiana:30.9,75.85;Amritsar:31.63,74.87;Jalandhar:31.33,75.58;Patiala:30.34,76.39;Bathinda:30.21,74.95;Mohali:30.7,76.72',
    'Rajasthan': 'Jaipur:26.91,75.79;Jodhpur:26.24,73.02;Udaipur:24.59,73.71;Kota:25.18,75.83;Ajmer:26.45,74.64;Bikaner:28.02,73.31;Alwar:27.55,76.63;Bhilwara:25.35,74.64;Sikar:27.61,75.14',
    'Sikkim': 'Gangtok:27.33,88.61;Namchi:27.17,88.36',
    'Tamil Nadu': 'Chennai:13.08,80.27;Coimbatore:11.02,76.96;Madurai:9.93,78.12;Tiruchirappalli:10.79,78.7;Salem:11.66,78.15;Tiruppur:11.11,77.34;Erode:11.34,77.72;Vellore:12.92,79.13;Thoothukudi:8.76,78.13;Hosur:12.74,77.83',
    'Telangana': 'Hyderabad:17.39,78.49;Warangal:17.97,79.59;Nizamabad:18.67,78.09;Karimnagar:18.44,79.13;Khammam:17.25,80.15;Secunderabad:17.44,78.5',
    'Tripura': 'Agartala:23.83,91.28;Udaipur (Tripura):23.53,91.48',
    'Uttar Pradesh': 'Lucknow:26.85,80.95;Kanpur:26.45,80.33;Noida:28.54,77.39;Ghaziabad:28.67,77.45;Agra:27.18,78.01;Varanasi:25.32,83.01;Prayagraj:25.44,81.85;Meerut:28.98,77.71;Bareilly:28.37,79.43;Aligarh:27.88,78.08;Moradabad:28.84,78.78;Gorakhpur:26.76,83.37;Mathura:27.49,77.67',
    'Uttarakhand': 'Dehradun:30.32,78.03;Haridwar:29.95,78.16;Haldwani:29.22,79.51;Roorkee:29.85,77.89;Rishikesh:30.09,78.27',
    'West Bengal': 'Kolkata:22.57,88.36;Howrah:22.59,88.31;Durgapur:23.55,87.32;Asansol:23.68,86.98;Siliguri:26.73,88.4;Kharagpur:22.35,87.23',
  },
  'United States': {
    'Alabama': 'Birmingham:33.52,-86.8;Montgomery:32.38,-86.3;Huntsville:34.73,-86.59',
    'Alaska': 'Anchorage:61.22,-149.9;Fairbanks:64.84,-147.72',
    'Arizona': 'Phoenix:33.45,-112.07;Tucson:32.22,-110.97;Scottsdale:33.49,-111.93;Mesa:33.42,-111.83',
    'Arkansas': 'Little Rock:34.75,-92.29;Fayetteville:36.08,-94.17',
    'California': 'Los Angeles:34.05,-118.24;San Francisco:37.77,-122.42;San Diego:32.72,-117.16;San Jose:37.34,-121.89;Sacramento:38.58,-121.49;Oakland:37.8,-122.27;Irvine:33.68,-117.83;Palo Alto:37.44,-122.14',
    'Colorado': 'Denver:39.74,-104.99;Boulder:40.01,-105.27;Colorado Springs:38.83,-104.82',
    'Connecticut': 'Hartford:41.76,-72.69;Stamford:41.05,-73.54;New Haven:41.31,-72.92',
    'Delaware': 'Wilmington:39.74,-75.55;Dover:39.16,-75.52',
    'District of Columbia': 'Washington:38.91,-77.04',
    'Florida': 'Miami:25.76,-80.19;Orlando:28.54,-81.38;Tampa:27.95,-82.46;Jacksonville:30.33,-81.66',
    'Georgia': 'Atlanta:33.75,-84.39;Savannah:32.08,-81.09',
    'Hawaii': 'Honolulu:21.31,-157.86',
    'Idaho': 'Boise:43.62,-116.2',
    'Illinois': 'Chicago:41.88,-87.63;Naperville:41.79,-88.15;Springfield:39.8,-89.65',
    'Indiana': 'Indianapolis:39.77,-86.16;Fort Wayne:41.08,-85.14',
    'Iowa': 'Des Moines:41.59,-93.62;Cedar Rapids:41.98,-91.67',
    'Kansas': 'Wichita:37.69,-97.34;Kansas City (KS):39.11,-94.63',
    'Kentucky': 'Louisville:38.25,-85.76;Lexington:38.04,-84.5',
    'Louisiana': 'New Orleans:29.95,-90.07;Baton Rouge:30.45,-91.15',
    'Maine': 'Portland (ME):43.66,-70.26',
    'Maryland': 'Baltimore:39.29,-76.61;Rockville:39.08,-77.15',
    'Massachusetts': 'Boston:42.36,-71.06;Cambridge:42.37,-71.11;Worcester:42.26,-71.8',
    'Michigan': 'Detroit:42.33,-83.05;Grand Rapids:42.96,-85.67;Ann Arbor:42.28,-83.74',
    'Minnesota': 'Minneapolis:44.98,-93.27;Saint Paul:44.95,-93.09',
    'Mississippi': 'Jackson:32.3,-90.18',
    'Missouri': 'Kansas City:39.1,-94.58;Saint Louis:38.63,-90.2',
    'Montana': 'Billings:45.78,-108.5',
    'Nebraska': 'Omaha:41.26,-95.93;Lincoln:40.81,-96.7',
    'Nevada': 'Las Vegas:36.17,-115.14;Reno:39.53,-119.81',
    'New Hampshire': 'Manchester:42.99,-71.46',
    'New Jersey': 'Newark:40.74,-74.17;Jersey City:40.72,-74.04;Edison:40.52,-74.41',
    'New Mexico': 'Albuquerque:35.08,-106.65;Santa Fe:35.69,-105.94',
    'New York': 'New York:40.71,-74.01;Buffalo:42.89,-78.88;Albany:42.65,-73.76;Rochester:43.16,-77.61',
    'North Carolina': 'Charlotte:35.23,-80.84;Raleigh:35.78,-78.64;Durham:35.99,-78.9',
    'North Dakota': 'Fargo:46.88,-96.79',
    'Ohio': 'Columbus:39.96,-83.0;Cleveland:41.5,-81.69;Cincinnati:39.1,-84.51',
    'Oklahoma': 'Oklahoma City:35.47,-97.52;Tulsa:36.15,-95.99',
    'Oregon': 'Portland:45.52,-122.68;Eugene:44.05,-123.09',
    'Pennsylvania': 'Philadelphia:39.95,-75.17;Pittsburgh:40.44,-80.0',
    'Rhode Island': 'Providence:41.82,-71.41',
    'South Carolina': 'Charleston:32.78,-79.93;Columbia:34.0,-81.03',
    'South Dakota': 'Sioux Falls:43.55,-96.73',
    'Tennessee': 'Nashville:36.16,-86.78;Memphis:35.15,-90.05;Knoxville:35.96,-83.92',
    'Texas': 'Houston:29.76,-95.37;Dallas:32.78,-96.8;Austin:30.27,-97.74;San Antonio:29.42,-98.49;Plano:33.02,-96.7',
    'Utah': 'Salt Lake City:40.76,-111.89;Provo:40.23,-111.66',
    'Vermont': 'Burlington:44.48,-73.21',
    'Virginia': 'Richmond:37.54,-77.44;Arlington:38.88,-77.1;Virginia Beach:36.85,-75.98',
    'Washington': 'Seattle:47.61,-122.33;Bellevue:47.61,-122.2;Spokane:47.66,-117.43',
    'West Virginia': 'Charleston (WV):38.35,-81.63',
    'Wisconsin': 'Milwaukee:43.04,-87.91;Madison:43.07,-89.4',
    'Wyoming': 'Cheyenne:41.14,-104.82',
  },
  'United Kingdom': {
    'England': 'London:51.51,-0.13;Manchester:53.48,-2.24;Birmingham:52.49,-1.89;Leeds:53.8,-1.55;Liverpool:53.41,-2.99;Bristol:51.45,-2.59;Sheffield:53.38,-1.47;Newcastle:54.98,-1.62;Nottingham:52.95,-1.15;Leicester:52.64,-1.13;Cambridge:52.21,0.12;Oxford:51.75,-1.26;Reading:51.45,-0.97;Southampton:50.9,-1.4',
    'Scotland': 'Edinburgh:55.95,-3.19;Glasgow:55.86,-4.25;Aberdeen:57.15,-2.09;Dundee:56.46,-2.97',
    'Wales': 'Cardiff:51.48,-3.18;Swansea:51.62,-3.94;Newport:51.59,-3.0',
    'Northern Ireland': 'Belfast:54.6,-5.93;Derry:54.99,-7.31',
  },
  UAE: {
    'Dubai': 'Dubai:25.2,55.27;Business Bay:25.19,55.27;Jebel Ali:25.0,55.06',
    'Abu Dhabi': 'Abu Dhabi:24.45,54.38;Al Ain:24.21,55.76',
    'Sharjah': 'Sharjah:25.35,55.4',
    'Ajman': 'Ajman:25.41,55.44',
    'Ras Al Khaimah': 'Ras Al Khaimah:25.79,55.94',
    'Fujairah': 'Fujairah:25.12,56.33',
    'Umm Al Quwain': 'Umm Al Quwain:25.56,55.55',
  },
  Singapore: {
    'Singapore': 'Singapore:1.35,103.82;Jurong:1.34,103.71;Marina Bay:1.28,103.85',
  },
  Australia: {
    'New South Wales': 'Sydney:-33.87,151.21;Newcastle:-32.93,151.78;Wollongong:-34.42,150.89',
    'Victoria': 'Melbourne:-37.81,144.96;Geelong:-38.15,144.36',
    'Queensland': 'Brisbane:-27.47,153.03;Gold Coast:-28.02,153.4;Cairns:-16.92,145.77',
    'Western Australia': 'Perth:-31.95,115.86',
    'South Australia': 'Adelaide:-34.93,138.6',
    'Tasmania': 'Hobart:-42.88,147.33',
    'Australian Capital Territory': 'Canberra:-35.28,149.13',
    'Northern Territory': 'Darwin:-12.46,130.84',
  },
  Canada: {
    'Ontario': 'Toronto:43.65,-79.38;Ottawa:45.42,-75.7;Mississauga:43.59,-79.64;Brampton:43.73,-79.76;Hamilton:43.26,-79.87;London (ON):42.98,-81.25',
    'Quebec': 'Montreal:45.5,-73.57;Quebec City:46.81,-71.21;Laval:45.61,-73.71',
    'British Columbia': 'Vancouver:49.28,-123.12;Victoria:48.43,-123.37;Surrey:49.19,-122.85',
    'Alberta': 'Calgary:51.05,-114.07;Edmonton:53.55,-113.49',
    'Manitoba': 'Winnipeg:49.9,-97.14',
    'Saskatchewan': 'Saskatoon:52.13,-106.67;Regina:50.45,-104.62',
    'Nova Scotia': 'Halifax:44.65,-63.58',
    'New Brunswick': 'Moncton:46.09,-64.77;Saint John:45.27,-66.06',
    'Newfoundland and Labrador': "St. John's:47.56,-52.71",
    'Prince Edward Island': 'Charlottetown:46.24,-63.13',
  },
};

const parsed: Record<string, Record<string, City[]>> = {};
for (const [country, states] of Object.entries(RAW)) {
  parsed[country] = {};
  for (const [state, list] of Object.entries(states)) {
    parsed[country][state] = list.split(';').map((c) => {
      const [name, ll] = c.split(':');
      const [lat, lng] = ll.split(',').map(Number);
      return { name, lat, lng };
    });
  }
}

export const PLACES = parsed;
export const statesOf = (country: string): string[] => Object.keys(PLACES[country] || {});
export const citiesOf = (country: string, state: string): City[] => PLACES[country]?.[state] || [];
export const hasPlaces = (country: string) => !!PLACES[country];
