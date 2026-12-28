import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  GraduationCap,
  Briefcase,
  Loader2,
  X,
} from 'lucide-react';
import {
  FREE_DAILY_CREDITS,
  formatPlanName,
  type PlanSegment,
  type PlanTier,
  type StudentDiscount,
  type SubscriptionRequest,
  type UserProfile,
} from '../types';
import { createSubscriptionRequest } from '../lib/firebase';

interface PlansViewProps {
  user: User | null;
  profile: UserProfile | null;
  userRequests: SubscriptionRequest[];
  onOpenAuth: () => void;
  onRequestCreated: (req: SubscriptionRequest) => void;
}

export const PlansView: React.FC<PlansViewProps> = ({
  user,
  profile,
  userRequests,
  onOpenAuth,
  onRequestCreated,
}) => {
  const [segment, setSegment] = useState<PlanSegment>(profile?.planSegment || 'student');
  const [studentDiscount, setStudentDiscount] = useState<StudentDiscount>(
    profile?.studentDiscount || 'none'
  );
  const [modalPlan, setModalPlan] = useState<{
    planTier: Exclude<PlanTier, 'free'>;
    label: string;
    price: number;
    period: string;
  } | null>(null);
  const [institutionName, setInstitutionName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const studentDiscountAmount =
    studentDiscount === 'school' ? 20 : studentDiscount === 'college' ? 10 : 0;
  const studentMonthlyPrice = 150 - studentDiscountAmount;

  const openCheckoutModal = (
    planTier: Exclude<PlanTier, 'free'>,
    label: string,
    price: number,
    period: string
  ) => {
    setError(null);
    setSuccessMsg(null);
    if (!user || !profile) {
      onOpenAuth();
      return;
    }
    setModalPlan({ planTier, label, price, period });
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !modalPlan) return;
    setSubmitting(true);
    setError(null);
    try {
      const req = await createSubscriptionRequest({
        user,
        profile,
        segment,
        planTier: modalPlan.planTier,
        studentDiscount: segment === 'student' ? studentDiscount : 'none',
        effectivePriceInr: modalPlan.price,
        institutionName: segment === 'student' ? institutionName : undefined,
      });
      onRequestCreated(req);
      setModalPlan(null);
      setInstitutionName('');
      setSuccessMsg(
        `Your request for ${modalPlan.label} (₹${modalPlan.price}${modalPlan.period}) has been submitted for admin approval.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit upgrade request.');
    } finally {
      setSubmitting(false);
    }
  };

  const plans =
    segment === 'student'
      ? [
          {
            tier: 'free' as PlanTier,
            title: 'Free',
            price: 0,
            period: '/month',
            note: 'Start learning with all seven AI assistants.',
            features: [
              'Access to all 7 AI products',
              `${FREE_DAILY_CREDITS} daily credits across workspaces`,
              'Text, voice, and camera assistance',
              'Multi-language responses & synced chats',
            ],
          },
          {
            tier: 'student_pro_monthly' as PlanTier,
            title: 'Student Pro',
            price: studentMonthlyPrice,
            originalPrice: studentDiscountAmount > 0 ? 150 : undefined,
            period: '/month',
            highlight: true,
            note:
              studentDiscount === 'school'
                ? 'Includes ₹20/month School discount.'
                : studentDiscount === 'college'
                ? 'Includes ₹10/month College discount.'
                : 'Built for everyday coursework and coding.',
            features: [
              'Unlimited plan access to all 7 AI products*',
              'Priority reasoning on Nex Think & Nex Coders',
              'Higher vision & image prompt throughput',
              'Full saved history across mobile and web',
            ],
          },
          {
            tier: 'student_pro_yearly' as PlanTier,
            title: 'Student Pro Yearly',
            price: 1500,
            period: '/year',
            note: 'Save ₹300 vs standard monthly billing.',
            features: [
              'Everything in Student Pro Monthly',
              '12 months uninterrupted access*',
              'Best value for full academic year',
              'Early access to upcoming Nex tools',
            ],
          },
        ]
      : [
          {
            tier: 'free' as PlanTier,
            title: 'Free',
            price: 0,
            period: '/month',
            note: 'Explore all seven AI assistants at no cost.',
            features: [
              'Access to all 7 AI products',
              `${FREE_DAILY_CREDITS} daily credits across workspaces`,
              'Text, voice, and camera assistance',
              'Synced chat history & multi-language mode',
            ],
          },
          {
            tier: 'pro_monthly' as PlanTier,
            title: 'Professional Pro',
            price: 150,
            period: '/month',
            highlight: true,
            note: 'Flexible monthly plan for builders and creators.',
            features: [
              'Unlimited plan access to all 7 AI products*',
              'Deep analysis with Nex Think & Nex Coders',
              'Creator scripts, summaries, and vision tools',
              'OpenAI-ready multi-provider workspace',
            ],
          },
          {
            tier: 'pro_yearly' as PlanTier,
            title: 'Professional Pro Yearly',
            price: 1500,
            period: '/year',
            note: 'Save ₹300 compared to monthly billing.',
            features: [
              'Everything in Professional Pro Monthly',
              'Full-year uninterrupted plan access*',
              'Priority account & plan support',
              'Cross-device chat history & analytics',
            ],
          },
        ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-rise-in">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
          Subscription Plans
        </h1>
        <p className="text-sm sm:text-base text-[#B8AD99] leading-relaxed">
          Free users get access to all seven products with limited credits. Pro users get unlimited plan access to all seven products, subject to technical and AI provider limits.
        </p>
      </div>

      {/* Segment Switch */}
      <div className="flex flex-col items-center gap-4">
        <div className="inline-flex p-1 rounded-xl bg-[#0C0C0E] border border-white/10">
          <button
            type="button"
            onClick={() => setSegment('student')}
            className={`px-5 h-10 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              segment === 'student' ? 'bg-[#222228] text-[#E8C967]' : 'text-[#A89E8B] hover:text-[#F6F1E7]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Student
          </button>
          <button
            type="button"
            onClick={() => setSegment('professional')}
            className={`px-5 h-10 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              segment === 'professional' ? 'bg-[#222228] text-[#E8C967]' : 'text-[#A89E8B] hover:text-[#F6F1E7]'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            Professional
          </button>
        </div>

        {segment === 'student' && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-[#8D8474] mr-1">Monthly discount:</span>
            <button
              type="button"
              onClick={() => setStudentDiscount('none')}
              className={`px-3 h-9 rounded-lg border transition-colors ${
                studentDiscount === 'none'
                  ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#E8C967]'
                  : 'border-white/10 bg-[#0C0C0E] text-[#A89E8B]'
              }`}
            >
              Standard (₹150/mo)
            </button>
            <button
              type="button"
              onClick={() => setStudentDiscount('school')}
              className={`px-3 h-9 rounded-lg border transition-colors ${
                studentDiscount === 'school'
                  ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#E8C967]'
                  : 'border-white/10 bg-[#0C0C0E] text-[#A89E8B]'
              }`}
            >
              School (₹20 off)
            </button>
            <button
              type="button"
              onClick={() => setStudentDiscount('college')}
              className={`px-3 h-9 rounded-lg border transition-colors ${
                studentDiscount === 'college'
                  ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#E8C967]'
                  : 'border-white/10 bg-[#0C0C0E] text-[#A89E8B]'
              }`}
            >
              College (₹10 off)
            </button>
          </div>
        )}
      </div>

      {successMsg && (
        <div className="max-w-2xl mx-auto rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-sm text-emerald-200 flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="max-w-2xl mx-auto rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 text-sm text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {plans.map((plan) => {
          const isCurrent = profile?.planTier === plan.tier;
          const isHighlight = Boolean(plan.highlight);
          return (
            <div
              key={plan.tier}
              className={`rounded-3xl p-6 flex flex-col justify-between border transition-colors ${
                isHighlight
                  ? 'bg-[#11100C] border-[#D4AF37]/50'
                  : 'bg-[#0C0C0E] border-white/10'
              }`}
            >
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#F6F1E7]">
                    {plan.title}
                  </h2>
                  <p className="text-xs text-[#A89E8B] mt-1">{plan.note}</p>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="font-display text-4xl font-semibold tabular-nums text-[#FAF6EE]">
                    ₹{plan.price.toLocaleString('en-IN')}
                  </span>
                  <span className="text-sm text-[#8D8474]">{plan.period}</span>
                  {'originalPrice' in plan && plan.originalPrice && (
                    <span className="text-xs text-[#7E7666] line-through tabular-nums">
                      ₹{plan.originalPrice}
                    </span>
                  )}
                </div>

                <ul className="space-y-2.5 pt-2 border-t border-white/8">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-sm text-[#D4CBB8]">
                      <Check className="w-4 h-4 text-[#E8C967] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                {isCurrent ? (
                  <div className="h-11 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#E8C967] text-sm font-medium flex items-center justify-center">
                    Current Plan
                  </div>
                ) : plan.tier === 'free' ? (
                  <button
                    type="button"
                    onClick={() => (!user ? onOpenAuth() : undefined)}
                    className="w-full h-11 rounded-xl bg-[#141418] border border-white/10 text-sm font-medium text-[#C7BFA9] hover:text-[#F6F1E7] transition-colors"
                  >
                    {user ? 'Included Free' : 'Start Free'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      openCheckoutModal(
                        plan.tier as Exclude<PlanTier, 'free'>,
                        plan.title,
                        plan.price,
                        plan.period
                      )
                    }
                    className={`w-full h-11 rounded-xl text-sm font-semibold transition-transform active:scale-[0.98] ${
                      isHighlight
                        ? 'gold-metallic-btn'
                        : 'bg-[#F6F1E7] text-[#09090B] hover:bg-white'
                    }`}
                  >
                    Request Upgrade
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* User's Recent Upgrade Requests */}
      {user && userRequests.length > 0 && (
        <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-5 space-y-3">
          <h3 className="font-display text-base font-semibold">Your Subscription Requests</h3>
          <div className="divide-y divide-white/8">
            {userRequests.map((req) => (
              <div key={req.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium text-[#F6F1E7]">{formatPlanName(req.planTier)}</p>
                  <p className="text-xs text-[#8D8474]">
                    ₹{req.effectivePriceInr.toLocaleString('en-IN')} ·{' '}
                    {req.studentDiscount !== 'none' ? `${req.studentDiscount} discount` : req.segment}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium capitalize ${
                    req.status === 'approved'
                      ? 'text-emerald-400'
                      : req.status === 'rejected'
                      ? 'text-red-400'
                      : 'text-[#E8C967]'
                  }`}
                >
                  {req.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-[#7E7666] text-center max-w-2xl mx-auto leading-relaxed">
        *Live payment checkout (e.g., Razorpay or Stripe) requires external payment gateway configuration. Upgrade requests submitted here are recorded securely in Firestore for activation in the Admin Dashboard.
      </p>

      {/* Request Upgrade Modal */}
      {modalPlan && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalPlan(null)}
        >
          <form
            onSubmit={submitRequest}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#0C0C0E] border border-white/12 p-6 space-y-5 animate-rise-in"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold">Request {modalPlan.label}</h3>
                <p className="text-xs text-[#B8AD99] mt-1 tabular-nums">
                  ₹{modalPlan.price.toLocaleString('en-IN')}
                  {modalPlan.period}
                  {segment === 'student' && studentDiscount !== 'none'
                    ? ` · ${studentDiscount} discount applied`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setModalPlan(null)}
                className="text-[#8D8474] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {segment === 'student' && studentDiscount !== 'none' && (
              <div>
                <label className="block text-xs text-[#B8AD99] mb-1.5" htmlFor="institution-name">
                  School or college name (for discount verification)
                </label>
                <input
                  id="institution-name"
                  type="text"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="Enter your school or college name"
                  className="w-full h-11 rounded-xl bg-[#141418] border border-white/10 px-3.5 text-sm text-[#F6F1E7] placeholder:text-[#6F685B] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            )}

            <p className="text-xs text-[#8D8474] leading-relaxed">
              Submitting creates a pending subscription request. Online payment capture can be connected once you configure Razorpay or Stripe credentials.
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalPlan(null)}
                className="px-4 h-11 rounded-xl bg-[#141418] text-sm text-[#C7BFA9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="gold-metallic-btn px-5 h-11 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
