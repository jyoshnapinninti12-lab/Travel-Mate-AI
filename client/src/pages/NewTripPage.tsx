import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Sparkles } from 'lucide-react';
import { TripForm } from '../components/TripForm';
import { api } from '../lib/api';
import type { TripFormValues } from '../lib/schemas';
import { useToast } from '../context/ToastContext';

export function NewTripPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [phase, setPhase] = useState<'idle' | 'creating' | 'generating'>('idle');

  const handleSubmit = async (values: TripFormValues) => {
    setPhase('creating');
    try {
      const { trip } = await api.createTrip(values);
      setPhase('generating');
      const workspace = await api.generateItinerary(trip.id);
      showToast(
        workspace.source === 'gemini'
          ? 'Gemini AI itinerary generated and validated!'
          : 'Structured itinerary ready (mock fallback mode).',
        'success'
      );
      navigate(`/trips/${trip.id}`, { replace: true });
    } catch (err) {
      setPhase('idle');
      throw err;
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Plan a New Trip
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Define your constraints and TravelMate AI will generate a schema-validated itinerary,
            budget split, starter expenses, and packing checklist.
          </p>
        </div>
      </div>

      {phase !== 'idle' ? (
        <div className="rounded-3xl border border-brand-200 bg-white p-12 text-center shadow-soft">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg">
            <Compass className="h-8 w-8 animate-spin" style={{ animationDuration: '2s' }} />
          </div>
          <h2 className="mt-6 text-xl font-bold text-slate-900">
            {phase === 'creating'
              ? 'Creating your trip workspace…'
              : 'Generating your day-by-day itinerary…'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Building morning, afternoon &amp; evening slots, validating costs against your budget,
            and assembling your packing checklist.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-1.5 text-xs font-semibold text-brand-700">
            <Sparkles className="h-3.5 w-3.5" />
            Auto-falling back to deterministic mock if Gemini is unavailable
          </div>
        </div>
      ) : (
        <TripForm
          submitLabel="Create Trip & Generate Itinerary"
          submitting={false}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/dashboard')}
        />
      )}
    </div>
  );
}
