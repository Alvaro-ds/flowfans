// Three vertical steps. Big numeric markers (1, 2, 3) in faded purple
// on the left, copy on the right.

const STEPS = [
  {
    n: 1,
    title: 'Fan creates a stream',
    body:
      'Tokens are deposited into an on-chain escrow vault, owned by a PDA that nobody controls.',
  },
  {
    n: 2,
    title: 'Tokens flow continuously',
    body:
      'Every second, the contract math accrues earnings to the creator. No off-chain servers. No middlemen. Pure on-chain accounting.',
  },
  {
    n: 3,
    title: 'Cancel anytime, pro-rata refund',
    body:
      'If the fan cancels at day 12 of 30, the creator keeps 12 days. The fan gets the other 18 days back. Instantly.',
  },
];

export function HowItWorks() {
  return (
    <section className="py-24 px-6 border-t border-gray-900">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-center mb-16">
          How it works
        </h2>

        <div className="flex flex-col gap-12 max-w-3xl mx-auto">
          {STEPS.map((s) => (
            <div
              key={s.n}
              className="flex items-start gap-6 sm:gap-8"
            >
              <div
                aria-hidden
                className="text-6xl sm:text-7xl font-bold text-purple-500/30 leading-none shrink-0 font-mono select-none"
              >
                {s.n}
              </div>
              <div className="pt-1 sm:pt-2">
                <h3 className="text-xl sm:text-2xl font-bold mb-2">
                  {s.title}
                </h3>
                <p className="text-gray-400 leading-relaxed">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
