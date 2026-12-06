import {
  ArrowLeft,
  BadgeCheck,
  Check,
  CreditCard,
  FileText,
  ShieldCheck,
  Users,
} from "lucide-react";

const plans = [
  {
    name: "Free",
    description: "Explore the CortexAI workspace.",
    price: "₹0",
    period: "forever",
    badge: "Current access",
    features: [
      "All five specialized agents",
      "PDF, DOCX, PPTX, and TXT intake",
      "PDF and editable PPTX outputs",
      "Conversation history",
    ],
    current: true,
  },
  {
    name: "Plus",
    description: "For regular individual work.",
    price: "₹499",
    period: "per month",
    badge: "Suggested",
    features: [
      "Higher monthly task allowance",
      "More room for document workflows",
      "All current transformation settings",
      "PDF and PPTX downloads",
    ],
  },
  {
    name: "Pro",
    description: "For intensive research and creation.",
    price: "₹1,499",
    period: "per month",
    badge: "Suggested",
    features: [
      "Higher usage allowance",
      "Longer, multi-step workflows",
      "Priority task processing",
      "Expanded project history",
    ],
    featured: true,
  },
  {
    name: "Team",
    description: "For groups working with shared content.",
    price: "₹2,999",
    period: "per seat / month",
    badge: "Suggested",
    features: [
      "Shared team workspace",
      "Team usage management",
      "Shared project history",
      "Centralized billing",
    ],
  },
];

function BillingPage({ onClose }) {
  return (
    <main className="min-w-0 flex-1 overflow-y-auto bg-[#090d1a] text-slate-100">
      <div className="mx-auto max-w-6xl px-5 py-7 sm:px-8 sm:py-10">
        <header className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-400 transition hover:bg-white/[0.05] hover:text-white"
          >
            <ArrowLeft size={16} />
            Back to workspace
          </button>
          <span className="rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-400">
            INR · Draft pricing
          </span>
        </header>

        <section className="mx-auto mt-10 max-w-3xl text-center sm:mt-14">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300">
            Plan & billing
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Choose the right space to create.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
            Suggested CortexAI plans in Indian rupees, using a familiar
            Free-to-Team structure.
          </p>
        </section>

        <section
          aria-label="Billing is not active"
          className="mx-auto mt-8 flex max-w-4xl items-start gap-3 rounded-2xl border border-amber-300/15 bg-amber-300/[0.055] p-4 sm:items-center"
        >
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-amber-200 sm:mt-0" />
          <p className="text-xs leading-5 text-amber-100/80 sm:text-sm">
            <span className="font-semibold text-amber-100">Pricing is a draft.</span>
            {" "}Subscriptions, paid-plan limits, and Razorpay checkout are not
            connected. No payment will be taken; confirm plan details before
            enabling billing.
          </p>
        </section>

        <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <article
              key={plan.name}
              className={`relative flex flex-col rounded-2xl border p-5 ${
                plan.featured
                  ? "border-indigo-300/35 bg-indigo-300/[0.055] shadow-xl shadow-indigo-950/20"
                  : plan.current
                    ? "border-emerald-300/20 bg-emerald-300/[0.025]"
                    : "border-white/[0.08] bg-white/[0.025]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">{plan.name}</h2>
                <span
                  className={`rounded-full px-2 py-1 text-[10px] font-medium ${
                    plan.current
                      ? "bg-emerald-300/10 text-emerald-200"
                      : plan.featured
                        ? "bg-indigo-300/10 text-indigo-200"
                        : "bg-white/[0.06] text-slate-400"
                  }`}
                >
                  {plan.badge}
                </span>
              </div>
              <p className="mt-2 min-h-10 text-xs leading-5 text-slate-400">{plan.description}</p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight text-white">{plan.price}</span>
                <span className="text-xs text-slate-500">{plan.period}</span>
              </div>

              <button
                type="button"
                disabled
                aria-label={plan.current ? "Current free plan" : `${plan.name} plan coming soon`}
                className={`mt-5 flex h-10 items-center justify-center gap-2 rounded-xl text-xs font-semibold ${
                  plan.current
                    ? "border border-emerald-300/15 bg-emerald-300/[0.06] text-emerald-100"
                    : "border border-white/[0.08] bg-white/[0.035] text-slate-500"
                }`}
              >
                {plan.current ? <BadgeCheck size={15} /> : null}
                {plan.current ? "Current plan" : "Coming soon"}
              </button>

              <div className="my-5 h-px bg-white/[0.07]" />
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {plan.current ? "Available today" : "Proposed benefits"}
              </p>
              <ul className="mt-3 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-xs leading-5 text-slate-300">
                    <Check size={14} className="mt-0.5 shrink-0 text-indigo-300" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section className="mt-10 grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-300/10 text-indigo-200">
                <CreditCard size={17} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-white">Payment methods</h2>
                <p className="mt-1 text-xs text-slate-500">Razorpay planned · no payment methods saved</p>
              </div>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-400">
              Payment methods will appear here after secure checkout is
              integrated. Your current workspace does not require a card.
            </p>
          </article>

          <article className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-300/10 text-sky-200">
                <FileText size={17} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-white">Billing history</h2>
                <p className="mt-1 text-xs text-slate-500">No invoices yet</p>
              </div>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-400">
              Invoices and receipts will be listed here once subscriptions are
              available.
            </p>
          </article>
        </section>

        <p className="mx-auto mt-8 flex max-w-3xl items-center justify-center gap-2 text-center text-[11px] leading-5 text-slate-600">
          <Users size={13} className="shrink-0" />
          Paid plan benefits and prices are proposals only and are not enforced
          by the application.
        </p>
      </div>
    </main>
  );
}

export default BillingPage;
