/** Nigerian cities with an approximate centre. Used for "base address" and to name where a GPS point is. */
export type City = { city: string; state: string; lat: number; lng: number };
export const CITIES: City[] = [
  ["Abuja", "FCT", 9.0765, 7.3986], ["Lagos", "Lagos", 6.5244, 3.3792], ["Kano", "Kano", 12.0022, 8.5919], ["Ibadan", "Oyo", 7.3775, 3.947],
  ["Port Harcourt", "Rivers", 4.8156, 7.0498], ["Kaduna", "Kaduna", 10.5105, 7.4165], ["Enugu", "Enugu", 6.4584, 7.5464], ["Benin City", "Edo", 6.335, 5.6037],
  ["Jos", "Plateau", 9.8965, 8.8583], ["Maiduguri", "Borno", 11.8333, 13.15], ["Abeokuta", "Ogun", 7.1475, 3.3619], ["Ilorin", "Kwara", 8.4966, 4.5421],
  ["Owerri", "Imo", 5.4836, 7.0333], ["Calabar", "Cross River", 4.9757, 8.3417], ["Uyo", "Akwa Ibom", 5.0377, 7.9128], ["Akure", "Ondo", 7.2526, 5.1931],
  ["Osogbo", "Osun", 7.7827, 4.5418], ["Lokoja", "Kogi", 7.8023, 6.7333], ["Minna", "Niger", 9.6139, 6.5569], ["Sokoto", "Sokoto", 13.0059, 5.2476],
  ["Katsina", "Katsina", 12.9908, 7.6018], ["Yola", "Adamawa", 9.2035, 12.4954], ["Bauchi", "Bauchi", 10.3158, 9.8442], ["Gombe", "Gombe", 10.2897, 11.1673],
  ["Makurdi", "Benue", 7.7337, 8.5214], ["Lafia", "Nasarawa", 8.4939, 8.5153], ["Jalingo", "Taraba", 8.8937, 11.3596], ["Abakaliki", "Ebonyi", 6.3249, 8.1137],
  ["Awka", "Anambra", 6.2107, 7.0719], ["Asaba", "Delta", 6.1985, 6.7338], ["Warri", "Delta", 5.5167, 5.75], ["Yenagoa", "Bayelsa", 4.9267, 6.2676],
  ["Umuahia", "Abia", 5.525, 7.49], ["Ado-Ekiti", "Ekiti", 7.6211, 5.2214], ["Birnin Kebbi", "Kebbi", 12.4539, 4.1975], ["Dutse", "Jigawa", 11.7561, 9.3388],
  ["Damaturu", "Yobe", 11.7469, 11.9608], ["Gusau", "Zamfara", 12.1704, 6.6641], ["Zaria", "Kaduna", 11.0855, 7.7199], ["Okene", "Kogi", 7.55, 6.2333],
].map(([city, state, lat, lng]) => ({ city, state, lat, lng }) as City);

export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** The nearest listed city, if one is within 80 km. */
export function nearestCity(p: { lat: number; lng: number }): City | null {
  let best: City | null = null, d = 80;
  for (const c of CITIES) { const x = km(p, c); if (x < d) { d = x; best = c; } }
  return best;
}
