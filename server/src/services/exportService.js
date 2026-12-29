import { formatMoney, roundMoney } from '../utils/dates.js';

export function buildTripSummary(trip, days = [], expenses = [], packingItems = []) {
  const budgetAmount = roundMoney(Number(trip.budget_amount) || 0);
  const estimatedItineraryCost = roundMoney(
    days.reduce((sum, day) => sum + Number(day.estimated_daily_cost || 0), 0)
  );
  const actualSpent = roundMoney(
    expenses.reduce((sum, exp) => sum + Number(exp.amount || 0), 0)
  );
  const travelers = Math.max(1, Number(trip.travelers) || 1);
  const packingTotal = packingItems.length;
  const packingChecked = packingItems.filter((item) => item.checked).length;

  const expensesByCategory = expenses.reduce((acc, exp) => {
    const key = exp.category || 'misc';
    acc[key] = roundMoney((acc[key] || 0) + Number(exp.amount || 0));
    return acc;
  }, {});

  const remainingBudget = roundMoney(budgetAmount - actualSpent);
  const spendRatio = budgetAmount > 0 ? roundMoney((actualSpent / budgetAmount) * 100) : 0;

  return {
    day_count: days.length,
    budget_amount: budgetAmount,
    budget_per_person: roundMoney(budgetAmount / travelers),
    estimated_itinerary_cost: estimatedItineraryCost,
    estimated_per_person: roundMoney(estimatedItineraryCost / travelers),
    actual_spent: actualSpent,
    actual_per_person: roundMoney(actualSpent / travelers),
    remaining_budget: remainingBudget,
    spend_percent: spendRatio,
    packing_total: packingTotal,
    packing_checked: packingChecked,
    expenses_by_category: expensesByCategory,
  };
}

export function slugifyFilename(value) {
  return (
    String(value || 'trip')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'travelmate-trip'
  );
}

function escapeMdCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function exportTripAsMarkdown(trip, days, expenses, packingItems) {
  const summary = buildTripSummary(trip, days, expenses, packingItems);
  const lines = [];

  lines.push(`# ${trip.title}`);
  lines.push('');
  lines.push(`- **Destination:** ${trip.destination}`);
  lines.push(`- **Dates:** ${trip.start_date} to ${trip.end_date} (${days.length} day${days.length === 1 ? '' : 's'})`);
  lines.push(`- **Travelers:** ${trip.travelers}`);
  lines.push(`- **Travel Style:** ${trip.travel_style.replace('_', ' ')}`);
  lines.push(`- **Interests:** ${trip.interests?.length ? trip.interests.join(', ') : 'General exploration'}`);
  lines.push(`- **AI Source:** ${trip.ai_source}`);
  lines.push('');
  lines.push('## Budget Summary');
  lines.push('');
  lines.push(`| Metric | Group Total | Per Traveler |`);
  lines.push(`| --- | ---: | ---: |`);
  lines.push(`| Target Budget | ${formatMoney(summary.budget_amount, trip.currency)} | ${formatMoney(summary.budget_per_person, trip.currency)} |`);
  lines.push(`| Planned Itinerary Cost | ${formatMoney(summary.estimated_itinerary_cost, trip.currency)} | ${formatMoney(summary.estimated_per_person, trip.currency)} |`);
  lines.push(`| Actual Logged Spend | ${formatMoney(summary.actual_spent, trip.currency)} | ${formatMoney(summary.actual_per_person, trip.currency)} |`);
  lines.push(`| Remaining Budget | ${formatMoney(summary.remaining_budget, trip.currency)} | ${formatMoney(summary.remaining_budget / Math.max(1, trip.travelers), trip.currency)} |`);
  lines.push('');

  lines.push('## Day-by-Day Itinerary');
  lines.push('');
  if (days.length === 0) {
    lines.push('_No itinerary days generated yet._');
  } else {
    for (const day of days) {
      lines.push(`### Day ${day.day_number} (${day.day_date}) — ${day.theme}`);
      lines.push(`_Estimated daily total: ${formatMoney(day.estimated_daily_cost, trip.currency)}_`);
      lines.push('');
      for (const [label, slot] of [
        ['Morning', day.morning],
        ['Afternoon', day.afternoon],
        ['Evening', day.evening],
      ]) {
        lines.push(`- **${label}: ${slot.title}** (${slot.area}) — ${formatMoney(slot.estimated_cost, trip.currency)}`);
        lines.push(`  - ${slot.notes}`);
      }
      lines.push('');
    }
  }

  lines.push('## Logged Expenses');
  lines.push('');
  if (expenses.length === 0) {
    lines.push('_No expenses logged yet._');
  } else {
    lines.push('| Date | Title | Category | Amount |');
    lines.push('| --- | --- | --- | ---: |');
    for (const exp of expenses) {
      lines.push(`| ${exp.spent_on} | ${escapeMdCell(exp.title)} | ${exp.category} | ${formatMoney(exp.amount, trip.currency)} |`);
    }
  }
  lines.push('');

  lines.push('## Packing Checklist');
  lines.push('');
  const categories = ['Documents', 'Clothes', 'Electronics', 'Health'];
  for (const cat of categories) {
    const items = packingItems.filter((item) => item.category === cat);
    if (items.length === 0) continue;
    lines.push(`### ${cat}`);
    for (const item of items) {
      lines.push(`- [${item.checked ? 'x' : ' '}] ${item.label}`);
    }
    lines.push('');
  }

  lines.push('---');
  lines.push('_Exported with TravelMate AI_');
  return lines.join('\n');
}

export function exportTripAsJson(trip, days, expenses, packingItems) {
  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      generator: 'TravelMate AI',
      trip,
      summary: buildTripSummary(trip, days, expenses, packingItems),
      itinerary_days: days,
      expenses,
      packing_items: packingItems,
    },
    null,
    2
  );
}
