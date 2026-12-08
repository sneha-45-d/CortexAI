import {
  ArrowDown,
  ArrowRight,
  Bot,
  Check,
  Code2,
  FileText,
  Globe2,
  Layers3,
  Presentation,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { FcGoogle } from "react-icons/fc";

const agents = [
  {
    name: "PDF Agent",
    description: "Understand documents, find key ideas, and turn them into useful outputs.",
    icon: FileText,
    accent: "text-amber-300 bg-amber-300/10",
  },
  {
    name: "PPT Agent",
    description: "Create editable presentations from a prompt or source document.",
    icon: Presentation,
    accent: "text-rose-300 bg-rose-300/10",
  },
  {
    name: "Chat Agent",
    description: "Explore ideas, ask follow-up questions, and discuss your documents.",
    icon: Bot,
    accent: "text-indigo-300 bg-indigo-300/10",
  },
  {
    name: "Search Agent",
    description: "Research topics and include links returned by the search provider.",
    icon: Search,
    accent: "text-emerald-300 bg-emerald-300/10",
  },
  {
    name: "Coding Agent",
    description: "Generate, explain, and debug code with focused engineering help.",
    icon: Code2,
    accent: "text-sky-300 bg-sky-300/10",
  },
];

const workflow = [
  {
    number: "01",
    title: "Bring your content",
    description: "Upload a PDF, DOCX, PPTX, or TXT file, or paste text directly.",
    icon: Upload,
  },
  {
    number: "02",
    title: "Set the direction",
    description: "Describe the goal and adjust the transformation settings to fit your audience.",
    icon: Layers3,
  },
  {
    number: "03",
    title: "Make it useful",
    description: "Get clear responses, sourced research, PDFs, or editable presentations.",
    icon: Sparkles,
  },
];

function LandingPage({ onLogin, isLoggingIn = false, loginError = "" }) {
  return (
    <div className="relative h-[100dvh] overflow-x-hidden overflow-y-auto overscroll-contain bg-[#080b14] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-56 left-1/2 h-[34rem] w-[54rem] -translate-x-1/2 rounded-full bg-indigo-600/[0.12] blur-[120px]"
      />
      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <header className="flex h-[76px] items-center justify-between border-b border-white/[0.07]">
          <a href="#" className="flex items-center gap-3" aria-label="CortexAI home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-300/20 bg-indigo-400/10 text-indigo-200">
              <Sparkles size={18} />
            </span>
            <span>
              <span className="block text-[15px] font-semibold tracking-tight text-white">
                CortexAI
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500 sm:block">
                Content transformation
              </span>
            </span>
          </a>

          <nav className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
            <a className="transition hover:text-white" href="#agents">Agents</a>
            <a className="transition hover:text-white" href="#workflow">How it works</a>
            <a className="transition hover:text-white" href="#workspace">Workspace</a>
          </nav>

          <button
            type="button"
            onClick={onLogin}
            disabled={isLoggingIn}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-wait disabled:opacity-60"
          >
            {isLoggingIn ? "Signing in..." : "Sign in"}
            {!isLoggingIn && <ArrowRight size={15} />}
          </button>
        </header>

        <main>
          <section className="grid min-h-[620px] items-center gap-14 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
            <div className="max-w-2xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-300/15 bg-indigo-300/[0.07] px-3 py-1.5 text-xs font-medium text-indigo-200">
                <Sparkles size={13} />
                A workspace for working with content
              </div>
              <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-white sm:text-5xl lg:text-[4.15rem]">
                From raw content
                <span className="block text-indigo-200">to work that moves you forward.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-slate-400 sm:text-lg sm:leading-8">
                Turn documents, research, notes, and ideas into clear answers,
                polished reports, and presentations—with specialized AI agents
                built for the task.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={onLogin}
                  disabled={isLoggingIn}
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-indigo-400 px-5 py-3.5 text-sm font-semibold text-[#101321] shadow-lg shadow-indigo-950/30 transition hover:bg-indigo-300 disabled:cursor-wait disabled:opacity-60"
                >
                  <FcGoogle size={19} />
                  {isLoggingIn ? "Signing in..." : "Start with Google"}
                  {!isLoggingIn && <ArrowRight size={16} />}
                </button>
                <a
                  href="#workflow"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.025] px-5 py-3.5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.06]"
                >
                  See how it works
                  <ArrowDown size={15} />
                </a>
              </div>

              {loginError && (
                <p role="alert" className="mt-4 max-w-lg text-sm leading-6 text-rose-300">
                  {loginError}
                </p>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                <span className="text-slate-400">Bring your own content</span>
                <span>PDF</span>
                <span>DOCX</span>
                <span>PPTX</span>
                <span>TXT</span>
                <span>or pasted text</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[550px]">
              <div className="absolute -inset-5 rounded-[2rem] bg-indigo-500/[0.08] blur-2xl" />
              <div className="relative overflow-hidden rounded-[1.6rem] border border-white/[0.11] bg-[#0e1320] shadow-2xl shadow-black/40">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-rose-300/80" />
                    <span className="h-2 w-2 rounded-full bg-amber-200/80" />
                    <span className="h-2 w-2 rounded-full bg-emerald-300/80" />
                  </div>
                  <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500">
                    Example workflow
                  </span>
                  <span className="w-10" aria-hidden="true" />
                </div>

                <div className="space-y-5 p-5 sm:p-7">
                  <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-300/10 text-amber-200">
                        <FileText size={19} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-100">research-paper.pdf</p>
                        <p className="mt-0.5 text-xs text-slate-500">Source document</p>
                      </div>
                      <Check size={17} className="text-emerald-300" />
                    </div>
                    <p className="mt-4 rounded-xl bg-[#090d17] px-3.5 py-3 text-sm leading-6 text-slate-300">
                      “Turn this research into a clear presentation and include
                      supporting sources.”
                    </p>
                  </div>

                  <div className="flex items-center gap-2 px-1 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
                    <span className="h-px flex-1 bg-white/[0.08]" />
                    Agents work together
                    <span className="h-px flex-1 bg-white/[0.08]" />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { name: "PDF", detail: "Extract", icon: FileText, color: "text-amber-200" },
                      { name: "Search", detail: "Research", icon: Globe2, color: "text-emerald-200" },
                      { name: "PPT", detail: "Present", icon: Presentation, color: "text-rose-200" },
                    ].map(({ name, detail, icon: Icon, color }, index) => (
                      <div key={name} className="relative rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 text-center">
                        <Icon size={17} className={`mx-auto ${color}`} />
                        <p className="mt-2 text-xs font-semibold text-slate-200">{name}</p>
                        <p className="mt-0.5 text-[10px] text-slate-500">{detail}</p>
                        {index < 2 && (
                          <ArrowRight
                            size={13}
                            aria-hidden="true"
                            className="absolute -right-2.5 top-1/2 z-10 -translate-y-1/2 text-slate-500"
                          />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-indigo-300/15 bg-indigo-300/[0.06] px-4 py-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-300/10 text-indigo-200">
                      <Presentation size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-100">Editable presentation</p>
                      <p className="mt-0.5 text-xs text-slate-400">A real PPTX file, ready to review</p>
                    </div>
                    <ArrowRight size={16} className="text-indigo-200" />
                  </div>
                </div>
              </div>
              <p className="mt-3 text-center text-[11px] text-slate-600">
                Example only — actual steps depend on your request.
              </p>
            </div>
          </section>

          <section id="agents" className="scroll-mt-12 border-t border-white/[0.07] py-16 sm:py-20">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Five focused agents</p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  The right specialist for each kind of work.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-slate-400">
                Choose an agent yourself, or let Auto route your request to a
                supported workflow.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {agents.map(({ name, description, icon: Icon, accent }) => (
                <article
                  key={name}
                  className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 transition hover:-translate-y-0.5 hover:border-white/[0.14] hover:bg-white/[0.04]"
                >
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent}`}>
                    <Icon size={19} />
                  </span>
                  <h3 className="mt-5 text-sm font-semibold text-white">{name}</h3>
                  <p className="mt-2 text-xs leading-5 text-slate-400">{description}</p>
                </article>
              ))}
            </div>
          </section>

          <section id="workflow" className="scroll-mt-12 py-16 sm:py-20">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">A clear path from source to output</p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Less reformatting. More useful work.
              </h2>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {workflow.map(({ number, title, description, icon: Icon }) => (
                <article
                  key={number}
                  className="relative rounded-2xl border border-white/[0.08] bg-[#0e1320] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold tracking-[0.16em] text-indigo-200">{number}</span>
                    <Icon size={19} className="text-slate-400" />
                  </div>
                  <h3 className="mt-7 text-base font-semibold text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
                </article>
              ))}
            </div>
          </section>

          <section id="workspace" className="scroll-mt-12 pb-20 pt-6 sm:pb-24">
            <div className="flex flex-col items-start justify-between gap-7 rounded-[1.6rem] border border-indigo-300/15 bg-indigo-300/[0.055] p-7 sm:p-10 md:flex-row md:items-center">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Your content, one workspace</p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Start with what you already have.
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-400">
                  Continue conversations, keep document context, and download
                  generated PDF and PowerPoint files from your workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={onLogin}
                disabled={isLoggingIn}
                className="inline-flex shrink-0 items-center gap-2.5 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-indigo-50 disabled:cursor-wait disabled:opacity-60"
              >
                {isLoggingIn ? "Signing in..." : "Open your workspace"}
                {!isLoggingIn && <ArrowRight size={16} />}
              </button>
            </div>
          </section>
        </main>

        <footer className="flex flex-col gap-3 border-t border-white/[0.07] py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} CortexAI</span>
          <span>Specialized AI for content transformation.</span>
        </footer>
      </div>
    </div>
  );
}

export default LandingPage;
