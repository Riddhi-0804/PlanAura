import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  PieChart as PieChartIcon,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { CurrencyCode } from '../types';

export interface EventPreset {
  eventType: string;
  guestCount: number;
  totalBudget: number;
  currency: CurrencyCode;
  notes: string;
}

interface OccasionCard {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  alt: string;
  preset: EventPreset;
}

const OCCASIONS: OccasionCard[] = [
  {
    id: 'college-fest',
    title: 'College Fests',
    subtitle: '250 guests · $8,500 est.',
    image: '/src/assets/images/occasion_college_fest_1796793841833.jpg',
    alt: 'Outdoor campus festival with acoustic stage and warm string lights',
    preset: {
      eventType: 'College Fest',
      guestCount: 250,
      totalBudget: 8500,
      currency: 'USD',
      notes: 'Outdoor quad festival with live student music, maker booths, food truck vouchers, and an indoor rain backup.',
    },
  },
  {
    id: 'birthday-party',
    title: 'Birthday Parties',
    subtitle: '35 guests · $2,200 est.',
    image: '/src/assets/images/occasion_birthday_party_1796793841521.jpg',
    alt: 'Garden birthday dinner table with sage linen and candles',
    preset: {
      eventType: 'Birthday Party',
      guestCount: 35,
      totalBudget: 2200,
      currency: 'USD',
      notes: 'Warm evening dinner gathering with family-style catering, custom cake, acoustic playlist, and photo corner.',
    },
  },
  {
    id: 'workshop-seminar',
    title: 'Workshops & Seminars',
    subtitle: '60 guests · $4,800 est.',
    image: '/src/assets/images/occasion_workshop_seminar_1796793841726.jpg',
    alt: 'Sunlit architectural studio workshop with collaborative oak tables',
    preset: {
      eventType: 'Workshop',
      guestCount: 60,
      totalBudget: 4800,
      currency: 'USD',
      notes: 'Full-day hands-on workshop with morning coffee check-in, projector AV setup, breakout supplies, and working lunch.',
    },
  },
  {
    id: 'wedding-celebration',
    title: 'Weddings & Celebrations',
    subtitle: '140 guests · $22,000 est.',
    image: '/src/assets/images/occasion_wedding_celebration_1796793842339.jpg',
    alt: 'Sunlit botanical conservatory reception with wooden tables and white florals',
    preset: {
      eventType: 'Wedding',
      guestCount: 140,
      totalBudget: 22000,
      currency: 'USD',
      notes: 'Garden reception with ceremony transition buffer, seated dinner with dietary options, florals, and evening dance floor.',
    },
  },
];

interface LandingPageProps {
  onStartPlanning: (preset?: EventPreset) => void;
  onExploreDemo: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartPlanning,
  onExploreDemo,
}) => {
  const [previewTab, setPreviewTab] = useState<'timeline' | 'budget' | 'checklist'>('timeline');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  return (
    <div className="bg-[#F4F9F5] dark:bg-[#0F1A15] text-[#1E2F26] dark:text-[#EDF5F1] transition-colors">
      {/* Hero Section */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#526D60] dark:text-[#9EB8AC] mb-3">
              Your calm, step-by-step event planning studio
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.6rem)] font-bold tracking-tight leading-[1.1] text-[#1E2F26] dark:text-[#EDF5F1] [text-wrap:balance]">
              Plan unforgettable events without the stress.
            </h1>
            <p className="text-base sm:text-lg text-[#526D60] dark:text-[#9EB8AC] mt-5 leading-relaxed max-w-xl">
              Tell us about your event, and our 3-part AI planning team will build your schedule, split your budget, and double-check every detail so nothing goes wrong.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onStartPlanning()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] text-white dark:text-[#0F1A15] font-semibold px-6 py-3.5 text-sm sm:text-base transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Start Planning Your Event</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] hover:bg-[#A7D7C5]/25 dark:hover:bg-[#263F34] text-[#1E2F26] dark:text-[#EDF5F1] font-medium px-5 py-3.5 text-sm sm:text-base transition-colors whitespace-nowrap"
              >
                See How It Works
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm text-[#526D60] dark:text-[#9EB8AC]">
              <span>Want to look around first?</span>
              <button
                type="button"
                onClick={onExploreDemo}
                className="font-semibold text-[#1E2F26] dark:text-[#7CD4B0] underline underline-offset-4 decoration-[#68B092] hover:text-[#549B7D] cursor-pointer"
              >
                Explore a sample event workspace
              </button>
            </div>
          </div>

          {/* Right Visual Hero Showcase */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] shadow-sm p-5 sm:p-6 space-y-5">
              {/* Event Snapshot Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#D8E8DC] dark:border-[#263F34]">
                <div>
                  <div className="text-xs text-[#526D60] dark:text-[#9EB8AC] font-medium">
                    Sample Event Snapshot
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#1E2F26] dark:text-[#EDF5F1] mt-1">
                    Annual College Fest · 250 Guests
                  </h2>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#154D2B] dark:text-[#7CD4B0] bg-[#81C995]/20 dark:bg-[#7CD4B0]/15 px-3 py-1.5 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>On Budget ✓</span>
                </div>
              </div>

              {/* Interactive Preview Switcher */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34]">
                <button
                  type="button"
                  onClick={() => setPreviewTab('timeline')}
                  className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    previewTab === 'timeline'
                      ? 'bg-white dark:bg-[#16261F] text-[#1E2F26] dark:text-[#EDF5F1] shadow-xs'
                      : 'text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
                  }`}
                >
                  Venue Timeline
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('budget')}
                  className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    previewTab === 'budget'
                      ? 'bg-white dark:bg-[#16261F] text-[#1E2F26] dark:text-[#EDF5F1] shadow-xs'
                      : 'text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
                  }`}
                >
                  Budget Split
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('checklist')}
                  className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    previewTab === 'checklist'
                      ? 'bg-white dark:bg-[#16261F] text-[#1E2F26] dark:text-[#EDF5F1] shadow-xs'
                      : 'text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
                  }`}
                >
                  Guest Checklist
                </button>
              </div>

              {/* Dynamic Preview Content */}
              {previewTab === 'timeline' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 py-2 border-b border-[#D8E8DC]/70 dark:border-[#263F34] text-xs sm:text-sm">
                    <span className="font-mono text-[#526D60] dark:text-[#9EB8AC] tabular-nums">
                      15:30–16:00
                    </span>
                    <span className="font-medium flex-1">Gates Open &amp; Wristband Check-In</span>
                    <span className="text-xs text-[#154D2B] dark:text-[#7CD4B0]">30m buffer</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2 border-b border-[#D8E8DC]/70 dark:border-[#263F34] text-xs sm:text-sm">
                    <span className="font-mono text-[#526D60] dark:text-[#9EB8AC] tabular-nums">
                      16:00–17:30
                    </span>
                    <span className="font-medium flex-1">Indie Acoustic Sets &amp; Maker Booths</span>
                    <span className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Main Quad</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2 text-xs sm:text-sm">
                    <span className="font-mono text-[#526D60] dark:text-[#9EB8AC] tabular-nums">
                      17:30–19:30
                    </span>
                    <span className="font-medium flex-1">Food Trucks &amp; Sunset Headliner</span>
                    <span className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Lights on 18:15</span>
                  </div>
                </div>
              )}

              {previewTab === 'budget' && (
                <div className="space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between py-2 border-b border-[#D8E8DC]/70 dark:border-[#263F34]">
                    <span>Food Truck Vouchers &amp; Hydration</span>
                    <span className="font-mono font-semibold tabular-nums">$3,750</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#D8E8DC]/70 dark:border-[#263F34]">
                    <span>Outdoor Sound, Lights &amp; Stage</span>
                    <span className="font-mono font-semibold tabular-nums">$2,100</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span>Rain Backup &amp; Safety Cushion (10%)</span>
                    <span className="font-mono font-semibold text-[#154D2B] dark:text-[#7CD4B0] tabular-nums">
                      $850
                    </span>
                  </div>
                </div>
              )}

              {previewTab === 'checklist' && (
                <div className="space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center gap-2.5 py-2 border-b border-[#D8E8DC]/70 dark:border-[#263F34]">
                    <CheckCircle2 className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0] shrink-0" />
                    <span>Book Student Union Ballroom as indoor rain backup</span>
                  </div>
                  <div className="flex items-center gap-2.5 py-2 border-b border-[#D8E8DC]/70 dark:border-[#263F34]">
                    <CheckCircle2 className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0] shrink-0" />
                    <span>Confirm 40-lb canopy weights for windy afternoon gusts</span>
                  </div>
                  <div className="flex items-center gap-2.5 py-2">
                    <Clock className="w-4 h-4 text-[#526D60] dark:text-[#9EB8AC] shrink-0" />
                    <span>Print QR wristband check-in sheets 48 hours prior</span>
                  </div>
                </div>
              )}

              {/* Subtle 4-tile Event Feature Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                <div className="rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] p-3">
                  <Calendar className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0] mb-1.5" />
                  <div className="text-xs font-semibold">Calendar</div>
                  <div className="text-[11px] text-[#526D60] dark:text-[#9EB8AC]">Date synced</div>
                </div>
                <div className="rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] p-3">
                  <PieChartIcon className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0] mb-1.5" />
                  <div className="text-xs font-semibold">Budget Pie</div>
                  <div className="text-[11px] text-[#526D60] dark:text-[#9EB8AC]">Auto-balanced</div>
                </div>
                <div className="rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] p-3">
                  <ClipboardCheck className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0] mb-1.5" />
                  <div className="text-xs font-semibold">Checklist</div>
                  <div className="text-[11px] text-[#526D60] dark:text-[#9EB8AC]">Phase tracked</div>
                </div>
                <div className="rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] p-3">
                  <Users className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0] mb-1.5" />
                  <div className="text-xs font-semibold">Timeline</div>
                  <div className="text-[11px] text-[#526D60] dark:text-[#9EB8AC]">Zero clashes</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How Your AI Team Helps */}
      <section
        id="how-it-works"
        className="border-t border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F]/60 py-14 lg:py-18 transition-colors"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E2F26] dark:text-[#EDF5F1] [text-wrap:balance]">
              How your 3-part AI planning team helps
            </h2>
            <p className="text-sm sm:text-base text-[#526D60] dark:text-[#9EB8AC] mt-2 leading-relaxed">
              Instead of guessing spreadsheets alone, three specialist teammates collaborate behind the scenes to get every detail right.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="rounded-2xl bg-[#F4F9F5] dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] flex items-center justify-center">
                    <Compass className="w-5 h-5 text-[#68B092] dark:text-[#7CD4B0]" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#526D60] dark:text-[#9EB8AC]">
                    01. Strategy
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
                  The Planner (Mastermind)
                </h3>
                <p className="text-sm text-[#526D60] dark:text-[#9EB8AC] mt-2 leading-relaxed">
                  Maps out the big picture and breaks your event into clear, manageable steps.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#D8E8DC] dark:border-[#263F34] text-xs text-[#526D60] dark:text-[#9EB8AC]">
                Balances guest count vs. budget per person first
              </div>
            </article>

            <article className="rounded-2xl bg-[#F4F9F5] dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] flex items-center justify-center">
                    <CalendarCheck className="w-5 h-5 text-[#68B092] dark:text-[#7CD4B0]" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#526D60] dark:text-[#9EB8AC]">
                    02. Organization
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
                  The Organizer (Workhorse)
                </h3>
                <p className="text-sm text-[#526D60] dark:text-[#9EB8AC] mt-2 leading-relaxed">
                  Builds your hour-by-hour schedule, splits your budget wisely, and writes your to-do list.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#D8E8DC] dark:border-[#263F34] text-xs text-[#526D60] dark:text-[#9EB8AC]">
                Creates editable timelines, line items, and checklists
              </div>
            </article>

            <article className="rounded-2xl bg-[#F4F9F5] dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5 text-[#68B092] dark:text-[#7CD4B0]" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#526D60] dark:text-[#9EB8AC]">
                    03. Peace of Mind
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
                  The Safety Checker (Devil&apos;s Advocate)
                </h3>
                <p className="text-sm text-[#526D60] dark:text-[#9EB8AC] mt-2 leading-relaxed">
                  Spots hidden problems—like tight schedules or overspending—and fixes them before your big day.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#D8E8DC] dark:border-[#263F34] text-xs text-[#526D60] dark:text-[#9EB8AC]">
                Automatically resolves snags before you ever see the final plan
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Occasion Inspiration Cards */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-18">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
              Start from an occasion
            </h2>
            <p className="text-sm sm:text-base text-[#526D60] dark:text-[#9EB8AC] mt-1.5">
              Pick a starting point below to pre-fill your event details in one click.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartPlanning()}
            className="text-sm font-semibold text-[#549B7D] dark:text-[#7CD4B0] hover:underline underline-offset-4 cursor-pointer"
          >
            Or start with a blank plan →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {OCCASIONS.map((item) => {
            const hasImgError = imgErrors[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onStartPlanning(item.preset)}
                className="group text-left rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] hover:border-[#68B092] dark:hover:border-[#7CD4B0] overflow-hidden transition-colors flex flex-col cursor-pointer"
              >
                <div className="aspect-4/3 w-full bg-[#A7D7C5]/25 dark:bg-[#263F34] overflow-hidden relative">
                  {!hasImgError ? (
                    <img
                      src={item.image}
                      alt={item.alt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setImgErrors((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#A7D7C5]/40 to-[#68B092]/25 dark:from-[#16261F] dark:to-[#263F34]">
                      <Calendar className="w-7 h-7 text-[#549B7D] dark:text-[#7CD4B0] mb-2" />
                      <span className="font-display text-sm font-semibold">{item.title}</span>
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
                      {item.title}
                    </h3>
                    <div className="text-xs text-[#526D60] dark:text-[#9EB8AC] font-mono tabular-nums mt-1">
                      {item.subtitle}
                    </div>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#549B7D] dark:text-[#7CD4B0]">
                    <span>Use this template</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
