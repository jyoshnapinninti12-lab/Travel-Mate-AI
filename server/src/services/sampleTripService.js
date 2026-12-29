import { addDaysIso, todayIso } from '../utils/dates.js';
import { generateMockItinerary } from './aiService.js';

export function buildVizagArakuSamplePayload() {
  const startDate = addDaysIso(todayIso(), 7);
  const endDate = addDaysIso(startDate, 2);

  const trip = {
    title: 'Vizag & Araku Valley College Escape',
    destination: 'Vizag & Araku Valley, Andhra Pradesh',
    start_date: startDate,
    end_date: endDate,
    travelers: 4,
    currency: 'INR',
    budget_amount: 16000,
    travel_style: 'college_trip',
    interests: ['beaches', 'hikes', 'food', 'temples'],
    ai_source: 'mock',
  };

  const generated = generateMockItinerary(trip);

  const expenses = [
    {
      title: 'Vistadome Train Tickets (4 students)',
      category: 'transport',
      amount: 3200,
      spent_on: startDate,
    },
    {
      title: 'Beachside Hostel & Araku Homestay',
      category: 'stay',
      amount: 4400,
      spent_on: startDate,
    },
    {
      title: 'Andhra Thali & Bamboo Chicken Pool',
      category: 'food',
      amount: 1850,
      spent_on: addDaysIso(startDate, 1),
    },
    {
      title: 'Borra Caves & Kailasagiri Ropeway Passes',
      category: 'activities',
      amount: 1100,
      spent_on: addDaysIso(startDate, 1),
    },
  ];

  const packingItems = generated.packing_items.map((item, idx) => ({
    ...item,
    checked: idx < 3,
  }));

  return {
    trip,
    days: generated.days,
    expenses,
    packing_items: packingItems,
  };
}
