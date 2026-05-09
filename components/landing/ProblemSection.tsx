// "Why Patreon is broken" — three problem cards in a row, with a closing
// line in green that frames Flowfans as the fix.

const PROBLEMS = [
  {
    title: '8% platform fee',
    body: 'Patreon takes a cut from every dollar fans send to creators.',
  },
  {
    title: '30-day payout delays',
    body: 'Creators wait a month to receive money fans already paid.',
  },
  {
    title: 'All-or-nothing subscriptions',
    body: 'Cancel mid-month? You lose everything paid for unused days.',
  },
];

export function ProblemSection() {
  return (
    <section className="py-24 px-6 border-t border-gray-900">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-center mb-14">
          Why Patreon is broken
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PROBLEMS.map((p) => (
            <div
              key={p.title}
              className="border border-gray-800 rounded-xl p-6 bg-white/[0.02] flex flex-col gap-3 hover:border-gray-700 transition-colors"
            >
              <span
                aria-hidden
                className="text-3xl text-red-500 leading-none select-none"
              >
                ✗
              </span>
              <h3 className="text-xl font-bold">{p.title}</h3>
              <p className="text-gray-400 text-sm leading-relaxed">{p.body}</p>
            </div>
          ))}
        </div>

        <p className="text-center mt-12 text-lg text-green-400">
          ✓ Flowfans fixes all three. With math.
        </p>
      </div>
    </section>
  );
}
