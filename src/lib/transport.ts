export const ETHIOPIAN_HUBS = [
  'Addis Ababa',
  'Adama',
  'Mojo',
  'Bishoftu',
  'Assela',
  'Hawassa',
  'Shashamene',
  'Bahir Dar',
  'Gondar',
  'Jimma',
  'Nekemte',
  'Mekelle',
  'Dire Dawa',
  'Harar',
  'Dessie',
];

export interface RoutePriceRow {
  id: string;
  transport_service_id: string;
  provider_user_id: string;
  provider_name: string;
  vehicle_title: string;
  pickup_area: string;
  destination_area: string;
  capacity_quintals: string;
  price_etb: string;
}

export function matchRoutePrices(
  routePrices: RoutePriceRow[],
  pickupLocation: string,
  dropoffLocation: string,
): RoutePriceRow[] {
  const pLower = pickupLocation.toLowerCase();
  const dLower = dropoffLocation.toLowerCase();
  return routePrices.filter((rp) => {
    const rpPickup = (rp.pickup_area || '').toLowerCase();
    const rpDest = (rp.destination_area || '').toLowerCase();
    const pMatch = !pLower || pLower.includes(rpPickup) || rpPickup.includes(pLower);
    const dMatch = !dLower || dLower.includes(rpDest) || rpDest.includes(dLower);
    return pMatch && dMatch;
  });
}
