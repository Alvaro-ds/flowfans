// Compact, low-emphasis tech stack line.

const STACK = ['Solana', 'Anchor', 'Next.js', 'TypeScript', 'Tailwind'];

export function TechStack() {
  return (
    <section className="py-12 px-6 border-t border-gray-900">
      <div className="max-w-6xl mx-auto flex flex-col items-center gap-3">
        <p className="text-xs uppercase tracking-[0.2em] opacity-60">
          Built with
        </p>
        <p className="font-mono text-sm text-gray-400 flex flex-wrap gap-x-3 gap-y-1 justify-center">
          {STACK.map((t, i) => (
            <span key={t} className="flex items-center gap-3">
              <span>{t}</span>
              {i < STACK.length - 1 && (
                <span aria-hidden className="opacity-40">
                  ·
                </span>
              )}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
