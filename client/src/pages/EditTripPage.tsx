import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';
import { TripForm } from '../components/TripForm';
import { api } from '../lib/api';
import type { TripFormValues } from '../lib/schemas';
import { useToast } from '../context/ToastContext';
import type { Trip } from '../types';

export function EditTripPage() {
  const { tripId = '' } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const ws = await api.getTripWorkspace(tripId);
        if (active) setTrip(ws.trip);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load trip');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [tripId]);

  const handleSubmit = async (values: TripFormValues) => {
    setSubmitting(true);
    try {
      const res = await api.updateTrip(tripId, values);
      if (res.dates_changed) {
        showToast(
          'Trip dates updated! Use "Regenerate Entire Trip" inside the workspace to sync day slots.',
          'info'
        );
      } else {
        showToast('Trip details updated!');
      }
      navigate(`/trips/${tripId}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="h-12 w-48 animate-pulse rounded-xl bg-white" />
        <div className="h-96 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <h2 className="text-lg font-bold text-slate-900">Unable to load trip</h2>
        <p className="mt-1 text-sm text-slate-500">{error || 'Trip not found'}</p>
        <Link
          to="/dashboard"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-in-up">
      <div>
        <Link
          to={`/trips/${trip.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Trip Workspace
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Edit Trip Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Update metadata, dates, group size, currency, budget, style, or interests.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <span>
          Changing your budget or traveler count immediately updates all per-person splits and
          progress bars. If you change trip dates, you can regenerate the itinerary inside the
          workspace to match the new duration.
        </span>
      </div>

      <TripForm
        initialValues={{
          title: trip.title,
          destination: trip.destination,
          start_date: trip.start_date,
          end_date: trip.end_date,
          travelers: trip.travelers,
          currency: trip.currency,
          budget_amount: trip.budget_amount,
          travel_style: trip.travel_style,
          interests: trip.interests,
        }}
        submitLabel="Save Trip Changes"
        submitting={submitting}
        onSubmit={handleSubmit}
        onCancel={() => navigate(`/trips/${trip.id}`)}
      />
    </div>
  );
}
