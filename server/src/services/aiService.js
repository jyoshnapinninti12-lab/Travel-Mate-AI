import { GoogleGenAI, Type } from '@google/genai';
import { config } from '../config.js';
import { aiGeneratedDaySchema, aiItineraryOutputSchema } from '../schemas.js';
import { generateDateSequence, roundMoney } from '../utils/dates.js';

const VIZAG_ARAKU_DAYS = [
  {
    theme: 'Coastal Heritage & Golden Beaches',
    morning: {
      title: 'Sunrise Walk at RK Beach & Submarine Museum',
      area: 'Ramakrishna Beach Road',
      estimated_cost: 320,
      notes: 'Catch the 6:00 AM sunrise, grab steaming filter coffee near Kali Temple, and tour INS Kursura right when doors open.',
    },
    afternoon: {
      title: 'Authentic Andhra Meals & Kailasagiri Ropeway',
      area: 'Siripuram & Kailasagiri Hills',
      estimated_cost: 1180,
      notes: 'Have a hearty banana-leaf thali at a student-friendly mess, then take the ropeway up for panoramic Bay of Bengal views.',
    },
    evening: {
      title: 'Rushikonda Shoreline & Local Street Bites',
      area: 'Rushikonda Beach & Beach Road',
      estimated_cost: 760,
      notes: 'Dip your toes at Rushikonda, share crispy muri mixture and sweet corn, and return along the lit coastal promenade.',
    },
  },
  {
    theme: 'Scenic Ghat Drive & Araku Coffee Hills',
    morning: {
      title: 'Vistadome Train / Ghat Ascent to Araku Valley',
      area: 'Visakhapatnam to Araku Station',
      estimated_cost: 1400,
      notes: 'Book window seats early to pass through 58 tunnels, lush waterfalls, and misty Eastern Ghats bridges.',
    },
    afternoon: {
      title: 'Borra Caves Exploration & Bamboo Chicken Lunch',
      area: 'Ananthagiri & Borra Caves',
      estimated_cost: 1350,
      notes: 'Wear sturdy shoes for the limestone steps inside the million-year-old caves, then try tribal bamboo chicken outside.',
    },
    evening: {
      title: 'Araku Coffee Museum & Campfire Homestay Dinner',
      area: 'Padmapuram & Araku Town',
      estimated_cost: 1100,
      notes: 'Sample freshly brewed single-origin Araku filter coffee, pick up spice packs for friends, and unwind in the cool hills.',
    },
  },
  {
    theme: 'Valleys, Viewpoints & Farewell Flavors',
    morning: {
      title: 'Chaparai Water Cascade & Tribal Handicraft Market',
      area: 'Dumbriguda & Araku Haat',
      estimated_cost: 550,
      notes: 'Arrive early before peak tour buses. Walk the smooth granite stream beds and browse woven bags and honey jars.',
    },
    afternoon: {
      title: 'Galikonda Viewpoint & Padmapuram Gardens',
      area: 'Ananthagiri Hills',
      estimated_cost: 950,
      notes: 'Stop at the highest viewpoint in the Eastern Ghats for group photos, then stroll through the tranquil hanging cottages.',
    },
    evening: {
      title: 'Return Descent & Vizag Night Market Dinner',
      area: 'Jagadamba Junction, Vizag',
      estimated_cost: 980,
      notes: 'Head back to Vizag by dusk, celebrate with biryani and gongura sides, and catch your onward train or bus.',
    },
  },
];

const ALTERNATE_SLOT_POOLS = {
  food: [
    { title: 'Old Town Street Food Walk', area: 'Heritage Market Quarter', notes: 'Follow locals to busy breakfast stalls and sample regional snacks with minimal queue time.' },
    { title: 'Regional Thali & Craft Coffee Stop', area: 'Central Dining District', notes: 'Ask for the daily chef special platter—great value for sharing across a group.' },
    { title: 'Night Bazaar Grill & Dessert Crawl', area: 'Promenade Food Street', notes: 'Stick to freshly cooked stalls with high turnover and save room for local sweets.' },
  ],
  temples: [
    { title: 'Sunrise Hilltop Shrine Visit', area: 'Old Temple Precinct', notes: 'Dress modestly and arrive early for calm morning chants and shaded stone courtyards.' },
    { title: 'Historic Architecture & Courtyard Tour', area: 'Heritage Sanctuary Zone', notes: 'Hire a local guide at the entrance to uncover century-old carvings and murals.' },
    { title: 'Evening Lamp-Lighting Ceremony', area: 'Riverfront Temple Ghat', notes: 'Find a quiet step overlooking the water 20 minutes before dusk prayers begin.' },
  ],
  beaches: [
    { title: 'Quiet Morning Shoreline Walk', area: 'Northern Cove & Promenade', notes: 'Calm tide and soft light make this the best hour for photos and a brisk coastal walk.' },
    { title: 'Cliffside Viewpoint & Coastal Café', area: 'Headland Overlook', notes: 'Trade crowded main sands for sweeping sea views, sea breeze, and chilled lime soda.' },
    { title: 'Golden Hour Sunset & Harbor Lights', area: 'Lighthouse Beach Strip', notes: 'Carry a light scarf against the wind and stay just past sunset for pastel skies.' },
  ],
  hikes: [
    { title: 'Misty Sunrise Ridge Trail', area: 'Eastern Trailhead', notes: 'Carry 1.5L of water, grippy sneakers, and start early to beat midday heat.' },
    { title: 'Forest Canopy Loop & Waterfall Rest', area: 'Valley Reserve Trail', notes: 'Follow marked cairns and pack light fruit or trail mix for the mid-loop clearing.' },
    { title: 'Short Sunset Overlook Scramble', area: 'West Ridge Lookout', notes: 'A relaxed 35-minute climb rewarding you with unobstructed valley panoramas.' },
  ],
  nightlife: [
    { title: 'Rooftop Brunch & Vinyl Lounge', area: 'Creative Arts District', notes: 'Great daytime acoustics and chill seating before the evening crowd arrives.' },
    { title: 'Craft Soda & Live Indie Matinee', area: 'Downtown Cultural Quarter', notes: 'Check local student discounts and reserve a corner table for the whole group.' },
    { title: 'Live Music & Rooftop Tapas Evening', area: 'Skyline Quarter', notes: 'Arrive around 7:30 PM for patio seats and keep the group tab split neatly.' },
  ],
};

const GENERAL_THEMES = [
  'Arrival, First Impressions & Local Icons',
  'Culture, Hidden Corners & Neighborhood Eats',
  'Scenic Escape, Nature Trails & Sunset Views',
  'Markets, Workshops & Golden Hour Promenade',
  'Signature Landmarks & Culinary Discovery',
  'Slow Morning, Daytrip Adventure & Farewell Feast',
];

function deterministicHash(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function getStyleCostRatio(travelStyle) {
  switch (travelStyle) {
    case 'budget':
      return 0.62;
    case 'college_trip':
      return 0.68;
    case 'solo':
      return 0.72;
    case 'family':
      return 0.78;
    case 'adventure':
      return 0.75;
    default:
      return 0.7;
  }
}

export function buildDefaultPackingItems(trip) {
  const interests = new Set(trip.interests || []);
  const items = [
    { category: 'Documents', label: 'Government Photo ID (Aadhaar / Passport)' },
    { category: 'Documents', label: 'Booking confirmations (train / flight / stay) saved offline' },
    { category: 'Documents', label: 'Emergency contacts & digital payment backup card' },
    { category: 'Clothes', label: 'Breathable cotton tees / layered tops' },
    { category: 'Clothes', label: 'Comfortable walking shoes & extra socks' },
    { category: 'Clothes', label: 'Light jacket or windbreaker for cool evenings' },
    { category: 'Electronics', label: 'Phone charger & braided cable' },
    { category: 'Electronics', label: 'Power bank (10,000–20,000 mAh fully charged)' },
    { category: 'Electronics', label: 'Earphones / neckband for transit' },
    { category: 'Health', label: 'Basic first-aid kit (band-aids, antiseptic wipes, pain relief)' },
    { category: 'Health', label: 'Reusable water bottle & electrolyte sachets' },
    { category: 'Health', label: 'Sunscreen SPF 50+ & lip balm' },
  ];

  if (trip.travel_style === 'college_trip') {
    items.push({ category: 'Documents', label: 'College Student ID card (for museum & rail discounts)' });
  }
  if (interests.has('beaches')) {
    items.push({ category: 'Clothes', label: 'Quick-dry swimwear, flip-flops & microfibre towel' });
  }
  if (interests.has('hikes') || trip.travel_style === 'adventure') {
    items.push({ category: 'Clothes', label: 'Grippy trekking shoes & moisture-wicking socks' });
    items.push({ category: 'Health', label: 'Insect repellent & motion sickness tablets for ghats' });
  }
  if (interests.has('temples')) {
    items.push({ category: 'Clothes', label: 'Modest traditional or full-length outfit for shrine visits' });
  }
  if (interests.has('nightlife')) {
    items.push({ category: 'Clothes', label: 'Smart-casual evening outfit' });
  }
  if (trip.travel_style === 'family') {
    items.push({ category: 'Health', label: 'Personal prescription medicines & digital thermometer' });
  }

  return items;
}

export function buildStarterExpenses(trip) {
  const ratio = getStyleCostRatio(trip.travel_style);
  const budget = Number(trip.budget_amount);
  const stayAmt = roundMoney(budget * 0.28 * ratio);
  const transportAmt = roundMoney(budget * 0.22 * ratio);
  const foodAmt = roundMoney(budget * 0.14 * ratio);

  return [
    {
      title: `Round-trip transit booking (${trip.destination})`,
      category: 'transport',
      amount: Math.max(trip.currency === 'USD' ? 15 : 300, transportAmt),
      spent_on: trip.start_date,
    },
    {
      title: `Stay deposit — ${trip.travel_style.replace('_', ' ')} lodging`,
      category: 'stay',
      amount: Math.max(trip.currency === 'USD' ? 25 : 500, stayAmt),
      spent_on: trip.start_date,
    },
    {
      title: 'Welcome meal & local snacks pool',
      category: 'food',
      amount: Math.max(trip.currency === 'USD' ? 10 : 200, foodAmt),
      spent_on: trip.start_date,
    },
  ];
}

function buildMockSlot({ slotType, dayNumber, trip, seed, userNote = '' }) {
  const interests = trip.interests?.length ? trip.interests : ['food', 'beaches', 'hikes'];
  const pickedInterest = interests[(seed + dayNumber + (slotType === 'morning' ? 0 : slotType === 'afternoon' ? 1 : 2)) % interests.length];
  const pool = ALTERNATE_SLOT_POOLS[pickedInterest] || ALTERNATE_SLOT_POOLS.food;
  const idx = slotType === 'morning' ? 0 : slotType === 'afternoon' ? 1 : 2;
  const base = pool[idx];

  const days = generateDateSequence(trip.start_date, trip.end_date).length;
  const dailyTarget = (Number(trip.budget_amount) * getStyleCostRatio(trip.travel_style)) / Math.max(1, days);
  const slotShare = slotType === 'morning' ? 0.26 : slotType === 'afternoon' ? 0.42 : 0.32;
  const variance = 0.9 + ((seed + dayNumber * 7 + idx * 3) % 20) / 100;
  const estimatedCost = roundMoney(Math.max(0, dailyTarget * slotShare * variance));

  const trimmedNote = (userNote || '').trim();
  const isViewpointSwap = /viewpoint|quiet|less crowded|calm|hidden/i.test(trimmedNote);
  const isFoodSwap = /food|cafe|coffee|vegan|veg|biryani|street/i.test(trimmedNote);

  let title = `${base.title} — ${trip.destination}`;
  let area = `${trip.destination} · ${base.area}`;
  let notes = base.notes;

  if (trimmedNote && slotType === 'afternoon') {
    if (isViewpointSwap) {
      title = `Quiet Panoramic Viewpoint & Local Tea Stop`;
      area = `${trip.destination} · Upper Ridge Overlook`;
      notes = `Adjusted per your request ("${trimmedNote}"): skips crowded hotspots for breezy skyline views and relaxed photo stops.`;
    } else if (isFoodSwap) {
      title = `Curated Local Tasting & Café Crawl`;
      area = `${trip.destination} · Artisan Market Lane`;
      notes = `Adjusted per your request ("${trimmedNote}"): focused on authentic, budget-friendly dishes and shaded café seating.`;
    } else {
      title = `Custom Afternoon Plan: ${base.title}`;
      notes = `Updated per your note ("${trimmedNote}"): ${base.notes}`;
    }
  }

  return {
    title: title.slice(0, 140),
    area: area.slice(0, 120),
    estimated_cost: trip.currency === 'INR' ? Math.round(estimatedCost) : estimatedCost,
    notes: notes.slice(0, 500),
  };
}

export function generateMockItinerary(trip) {
  const dates = generateDateSequence(trip.start_date, trip.end_date);
  const isVizagAraku = /vizag|visakhapatnam|araku/i.test(trip.destination);
  const seed = deterministicHash(`${trip.destination}:${trip.travel_style}:${trip.currency}:${trip.start_date}`);
  const dailyBudgetCap = Number(trip.budget_amount) / Math.max(1, dates.length);
  const vizagScale =
    trip.currency === 'INR'
      ? Math.max(0.55, Math.min(2.2, dailyBudgetCap / 4200))
      : Math.max(0.015, Math.min(0.45, dailyBudgetCap / 3200));

  const days = dates.map((dayDate, index) => {
    const dayNumber = index + 1;

    if (isVizagAraku && index < VIZAG_ARAKU_DAYS.length) {
      const template = VIZAG_ARAKU_DAYS[index];
      const scale = (cost) =>
        trip.currency === 'INR'
          ? Math.round(cost * vizagScale)
          : roundMoney(Math.max(4, cost * vizagScale * 0.6));

      const morning = { ...template.morning, estimated_cost: scale(template.morning.estimated_cost) };
      const afternoon = { ...template.afternoon, estimated_cost: scale(template.afternoon.estimated_cost) };
      const evening = { ...template.evening, estimated_cost: scale(template.evening.estimated_cost) };

      return {
        day_number: dayNumber,
        day_date: dayDate,
        theme: template.theme,
        morning,
        afternoon,
        evening,
        estimated_daily_cost: roundMoney(
          morning.estimated_cost + afternoon.estimated_cost + evening.estimated_cost
        ),
      };
    }

    const morning = buildMockSlot({ slotType: 'morning', dayNumber, trip, seed });
    const afternoon = buildMockSlot({ slotType: 'afternoon', dayNumber, trip, seed });
    const evening = buildMockSlot({ slotType: 'evening', dayNumber, trip, seed });
    const theme = GENERAL_THEMES[index % GENERAL_THEMES.length];

    return {
      day_number: dayNumber,
      day_date: dayDate,
      theme,
      morning,
      afternoon,
      evening,
      estimated_daily_cost: roundMoney(
        morning.estimated_cost + afternoon.estimated_cost + evening.estimated_cost
      ),
    };
  });

  return {
    source: 'mock',
    days,
    packing_items: buildDefaultPackingItems(trip),
    starter_expenses: buildStarterExpenses(trip),
  };
}

export function generateMockRegeneratedDay(trip, dayNumber, dayDate, userNote = '') {
  const seed = deterministicHash(
    `${trip.id}:${dayNumber}:${userNote}:${trip.interests?.join(',') || ''}:regen-v2`
  );
  const morning = buildMockSlot({ slotType: 'morning', dayNumber, trip, seed: seed + 3, userNote });
  const afternoon = buildMockSlot({ slotType: 'afternoon', dayNumber, trip, seed: seed + 11, userNote });
  const evening = buildMockSlot({ slotType: 'evening', dayNumber, trip, seed: seed + 19, userNote });

  const trimmed = (userNote || '').trim();
  const theme = trimmed
    ? `Reimagined Day ${dayNumber} · ${trimmed.length > 36 ? `${trimmed.slice(0, 36)}…` : trimmed}`
    : `Refreshed Day ${dayNumber} · Local Gems & Scenic Pacing`;

  return {
    source: 'mock',
    day: {
      day_number: dayNumber,
      day_date: dayDate,
      theme: theme.slice(0, 120),
      morning,
      afternoon,
      evening,
      estimated_daily_cost: roundMoney(
        morning.estimated_cost + afternoon.estimated_cost + evening.estimated_cost
      ),
    },
  };
}

const slotResponseSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    area: { type: Type.STRING },
    estimated_cost: { type: Type.NUMBER },
    notes: { type: Type.STRING },
  },
  required: ['title', 'area', 'estimated_cost', 'notes'],
};

const dayResponseSchema = {
  type: Type.OBJECT,
  properties: {
    day_number: { type: Type.INTEGER },
    theme: { type: Type.STRING },
    morning: slotResponseSchema,
    afternoon: slotResponseSchema,
    evening: slotResponseSchema,
    estimated_daily_cost: { type: Type.NUMBER },
  },
  required: ['day_number', 'theme', 'morning', 'afternoon', 'evening'],
};

const fullItineraryResponseSchema = {
  type: Type.OBJECT,
  properties: {
    days: {
      type: Type.ARRAY,
      items: dayResponseSchema,
    },
    packing_items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING, enum: ['Documents', 'Clothes', 'Electronics', 'Health'] },
          label: { type: Type.STRING },
        },
        required: ['category', 'label'],
      },
    },
  },
  required: ['days'],
};

async function withTimeout(promise, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Gemini request timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateTripItinerary(trip) {
  const dates = generateDateSequence(trip.start_date, trip.end_date);
  if (!config.geminiApiKey) {
    return generateMockItinerary(trip);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const prompt = [
      `You are TravelMate AI, an expert travel planner and budget advisor.`,
      `Generate a realistic, culturally authentic ${dates.length}-day itinerary for the trip below.`,
      `Destination: ${trip.destination}`,
      `Dates: ${trip.start_date} to ${trip.end_date} (${dates.length} days, inclusive)`,
      `Travelers: ${trip.travelers}`,
      `Total group budget: ${trip.budget_amount} ${trip.currency} (all estimated_cost values must be total group costs in ${trip.currency}, and sum sensibly under the budget)`,
      `Travel style: ${trip.travel_style}`,
      `Interests: ${trip.interests?.length ? trip.interests.join(', ') : 'local culture, food, sightseeing'}`,
      `Requirements:`,
      `- Provide exactly ${dates.length} days numbered 1 through ${dates.length}.`,
      `- Each day needs a vivid theme plus distinct morning, afternoon, and evening slots.`,
      `- Every slot must contain concise title, realistic neighborhood/area, numeric estimated_cost (>= 0), and practical travel notes.`,
      `- Include 12–16 practical packing_items across Documents, Clothes, Electronics, Health.`,
      `- Return valid JSON only matching the response schema.`,
    ].join('\n');

    const response = await withTimeout(
      ai.models.generateContent({
        model: config.geminiModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: fullItineraryResponseSchema,
          temperature: 0.7,
        },
      }),
      config.geminiTimeoutMs
    );

    const rawText = typeof response?.text === 'string' ? response.text : '';
    const parsedJson = JSON.parse(rawText);
    const validated = aiItineraryOutputSchema.parse(parsedJson);

    if (validated.days.length !== dates.length) {
      throw new Error(`Expected ${dates.length} days from Gemini, got ${validated.days.length}`);
    }

    const days = validated.days.map((day, idx) => {
      const m = { ...day.morning, estimated_cost: roundMoney(day.morning.estimated_cost) };
      const a = { ...day.afternoon, estimated_cost: roundMoney(day.afternoon.estimated_cost) };
      const e = { ...day.evening, estimated_cost: roundMoney(day.evening.estimated_cost) };
      return {
        day_number: idx + 1,
        day_date: dates[idx],
        theme: day.theme,
        morning: m,
        afternoon: a,
        evening: e,
        estimated_daily_cost: roundMoney(m.estimated_cost + a.estimated_cost + e.estimated_cost),
      };
    });

    return {
      source: 'gemini',
      days,
      packing_items:
        validated.packing_items && validated.packing_items.length >= 4
          ? validated.packing_items
          : buildDefaultPackingItems(trip),
      starter_expenses: buildStarterExpenses(trip),
    };
  } catch (err) {
    console.warn('[aiService] Gemini generation failed, falling back to deterministic mock:', err?.message || err);
    return generateMockItinerary(trip);
  }
}

export async function regenerateSingleDay(trip, dayNumber, dayDate, userNote = '') {
  if (!config.geminiApiKey) {
    return generateMockRegeneratedDay(trip, dayNumber, dayDate, userNote);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const dates = generateDateSequence(trip.start_date, trip.end_date);
    const perDayBudget = roundMoney(Number(trip.budget_amount) / Math.max(1, dates.length));
    const prompt = [
      `You are TravelMate AI. Regenerate ONLY Day ${dayNumber} (${dayDate}) of a ${dates.length}-day trip.`,
      `Destination: ${trip.destination}`,
      `Travelers: ${trip.travelers}`,
      `Currency: ${trip.currency}`,
      `Suggested daily group budget target: ~${perDayBudget} ${trip.currency}`,
      `Travel style: ${trip.travel_style}`,
      `Interests: ${trip.interests?.length ? trip.interests.join(', ') : 'local culture, food, sightseeing'}`,
      userNote ? `Traveler modification request: "${userNote}"` : `Make this day feel fresh, balanced, and locally authentic.`,
      `Return valid JSON matching the schema with day_number=${dayNumber}.`,
    ].join('\n');

    const response = await withTimeout(
      ai.models.generateContent({
        model: config.geminiModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: dayResponseSchema,
          temperature: 0.85,
        },
      }),
      config.geminiTimeoutMs
    );

    const rawText = typeof response?.text === 'string' ? response.text : '';
    const parsedJson = JSON.parse(rawText);
    const validated = aiGeneratedDaySchema.parse({ ...parsedJson, day_number: dayNumber });

    const morning = { ...validated.morning, estimated_cost: roundMoney(validated.morning.estimated_cost) };
    const afternoon = { ...validated.afternoon, estimated_cost: roundMoney(validated.afternoon.estimated_cost) };
    const evening = { ...validated.evening, estimated_cost: roundMoney(validated.evening.estimated_cost) };

    return {
      source: 'gemini',
      day: {
        day_number: dayNumber,
        day_date: dayDate,
        theme: validated.theme,
        morning,
        afternoon,
        evening,
        estimated_daily_cost: roundMoney(
          morning.estimated_cost + afternoon.estimated_cost + evening.estimated_cost
        ),
      },
    };
  } catch (err) {
    console.warn('[aiService] Gemini day regeneration failed, falling back to deterministic mock:', err?.message || err);
    return generateMockRegeneratedDay(trip, dayNumber, dayDate, userNote);
  }
}
