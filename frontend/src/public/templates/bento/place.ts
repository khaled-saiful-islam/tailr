/**
 * Where the person is, from the location they typed: the city, the rest of the
 * place, and (for places we recognise) the time zone, so the page can show their
 * local time. Unknown places still show their name; only the clock is left out.
 */

/** Cities first, then countries with a single time zone. Matched as whole words. */
const ZONES: readonly (readonly [string, string])[] = [
  [
    "kuala lumpur|petaling jaya|shah alam|subang|cyberjaya|putrajaya|penang|george town|johor|ipoh|melaka|malacca|selangor",
    "Asia/Kuala_Lumpur",
  ],
  ["kuching|kota kinabalu|sabah|sarawak", "Asia/Kuching"],
  ["malaysia", "Asia/Kuala_Lumpur"],
  ["singapore", "Asia/Singapore"],
  ["jakarta|bandung|surabaya|yogyakarta|indonesia", "Asia/Jakarta"],
  ["bali|denpasar|makassar", "Asia/Makassar"],
  ["bangkok|chiang mai|thailand", "Asia/Bangkok"],
  ["manila|cebu|philippines", "Asia/Manila"],
  ["ho chi minh|saigon|hanoi|da nang|vietnam|viet nam", "Asia/Ho_Chi_Minh"],
  ["brunei|bandar seri begawan", "Asia/Brunei"],
  ["hong kong", "Asia/Hong_Kong"],
  ["taipei|taiwan", "Asia/Taipei"],
  ["shanghai|beijing|shenzhen|guangzhou|hangzhou|china", "Asia/Shanghai"],
  ["tokyo|osaka|kyoto|japan", "Asia/Tokyo"],
  ["seoul|busan|korea", "Asia/Seoul"],
  [
    "bangalore|bengaluru|mumbai|delhi|hyderabad|chennai|pune|kolkata|india",
    "Asia/Kolkata",
  ],
  ["dhaka|bangladesh", "Asia/Dhaka"],
  ["karachi|lahore|islamabad|pakistan", "Asia/Karachi"],
  ["colombo|sri lanka", "Asia/Colombo"],
  ["kathmandu|nepal", "Asia/Kathmandu"],
  ["dubai|abu dhabi|uae|united arab emirates", "Asia/Dubai"],
  ["riyadh|jeddah|saudi arabia", "Asia/Riyadh"],
  ["doha|qatar", "Asia/Qatar"],
  ["perth", "Australia/Perth"],
  ["brisbane", "Australia/Brisbane"],
  ["melbourne", "Australia/Melbourne"],
  ["sydney|canberra", "Australia/Sydney"],
  ["auckland|wellington|new zealand", "Pacific/Auckland"],
  [
    "london|manchester|edinburgh|united kingdom|uk|england|scotland",
    "Europe/London",
  ],
  ["dublin|ireland", "Europe/Dublin"],
  ["lisbon|porto|portugal", "Europe/Lisbon"],
  ["paris|lyon|france", "Europe/Paris"],
  ["berlin|munich|hamburg|frankfurt|germany", "Europe/Berlin"],
  ["amsterdam|rotterdam|netherlands", "Europe/Amsterdam"],
  ["madrid|barcelona|spain", "Europe/Madrid"],
  ["zurich|geneva|switzerland", "Europe/Zurich"],
  ["stockholm|sweden", "Europe/Stockholm"],
  ["istanbul|ankara|turkey|türkiye", "Europe/Istanbul"],
  ["cairo|egypt", "Africa/Cairo"],
  ["lagos|abuja|nigeria", "Africa/Lagos"],
  ["nairobi|kenya", "Africa/Nairobi"],
  ["johannesburg|cape town|south africa", "Africa/Johannesburg"],
  [
    "new york|boston|washington|miami|atlanta|toronto|montreal",
    "America/New_York",
  ],
  ["chicago|austin|dallas|houston", "America/Chicago"],
  ["denver", "America/Denver"],
  [
    "san francisco|los angeles|seattle|san diego|portland|vancouver",
    "America/Los_Angeles",
  ],
  ["mexico city|mexico", "America/Mexico_City"],
  ["são paulo|sao paulo|rio de janeiro|brazil", "America/Sao_Paulo"],
  ["buenos aires|argentina", "America/Argentina/Buenos_Aires"],
];

const PATTERNS = ZONES.map(
  ([names, zone]) =>
    [new RegExp(`(^|[^\\p{L}])(${names})($|[^\\p{L}])`, "iu"), zone] as const,
);

export interface Place {
  city: string;
  region: string | null;
  zone: string | null;
}

export function place(location: string | null | undefined): Place | null {
  const text = location?.trim();
  if (!text) return null;
  const [city = text, ...rest] = text.split(",").map((part) => part.trim());
  const zone = PATTERNS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
  return { city, region: rest.filter(Boolean).join(", ") || null, zone };
}

export interface LocalTime {
  hours: string;
  minutes: string;
  seconds: string;
  /** Hours since midnight, with minutes as a fraction: 16.75 is 4:45 pm. */
  hour: number;
  offset: string;
}

/** The time in `zone` at `now`, or null if the zone isn't one this browser knows. */
export function localTime(zone: string, now: Date): LocalTime | null {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZoneName: "shortOffset",
    }).formatToParts(now);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? "00";
    const hours = part("hour");
    const minutes = part("minute");
    return {
      hours,
      minutes,
      seconds: part("second"),
      hour: Number(hours) + Number(minutes) / 60,
      offset: part("timeZoneName"),
    };
  } catch {
    return null;
  }
}

export function partOfDay(hour: number): string {
  if (hour >= 5 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 17) return "Afternoon";
  if (hour >= 17 && hour < 21) return "Evening";
  return "Night";
}
