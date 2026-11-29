import { Reveal } from "./Reveal";

const PRINCIPLES = [
  {
    num: "01",
    title: "Hindi and Hinglish are welcome.",
    detail:
      "Think and speak the way you naturally do—switching languages when you need to, without feeling out of place.",
  },
  {
    num: "02",
    title: "Clarity without erasing identity.",
    detail:
      "English practice should never ask you to abandon your roots, your tone, or the way you sound.",
  },
  {
    num: "03",
    title: "Mistakes are part of learning.",
    detail:
      "Stumbles, pauses, and second tries are how real fluency is built—not something to hide.",
  },
  {
    num: "04",
    title: "Private and non-judgmental.",
    detail:
      "A quiet space to rehearse before the interview room, the seminar hall, or the Monday standup.",
  },
];

export function PhilosophySection() {
  return (
    <section className="relative overflow-hidden border-b border-border-paper/70 py-20 sm:py-26 lg:py-30">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left: Typography-led Manifesto */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2.5">
                <span className="font-mono text-xs font-medium tracking-[0.18em] text-terracotta uppercase">
                  05 / OUR PHILOSOPHY
                </span>
                <span className="h-px w-8 bg-border-paper" aria-hidden="true" />
              </div>

              <h2 className="mt-5 font-display text-3xl leading-[1.08] font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.85rem]">
                Your accent isn&apos;t a problem.{" "}
                <span className="text-olive">Your voice deserves to be understood.</span>
              </h2>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                SpeakWellAI isn&apos;t here to make everyone sound the same. It&apos;s here to
                help you express what you already know with greater clarity, while keeping your
                natural voice and identity.
              </p>
            </div>

            {/* Right: Ruled Editorial Principles List */}
            <div className="lg:col-span-6">
              <div className="divide-y divide-border-paper border-y border-border-paper">
                {PRINCIPLES.map((item) => (
                  <div
                    key={item.num}
                    className="group grid grid-cols-12 gap-3 py-5 transition-colors sm:py-6"
                  >
                    <div className="col-span-2 sm:col-span-2">
                      <span className="font-mono text-xs font-medium tracking-widest text-terracotta">
                        {item.num}
                      </span>
                    </div>
                    <div className="col-span-10 sm:col-span-10">
                      <h3 className="font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
