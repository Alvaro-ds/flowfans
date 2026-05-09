// Landing footer. Hackathon attribution + license + outbound links.
// GitHub and demo video URLs are placeholders for now.

export function Footer() {
  return (
    <footer className="border-t border-gray-900 py-10 px-6">
      <div className="max-w-6xl mx-auto flex flex-col items-center gap-2 text-center">
        <p className="text-sm text-gray-400">
          Built for the Dev3pack Hackathon · 2026
        </p>
        <p className="text-xs text-gray-500">Open source · MIT License</p>
        <div className="flex gap-5 mt-2 text-xs">
          <a
            href="https://github.com/Alvaro-ds/flowfans"
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-400 hover:text-white transition-colors"
          >
            GitHub
          </a>
          <a
            href="https://www.loom.com/share/e0bf2a71869644ccb0150667cef75e47"
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-400 hover:text-white transition-colors"
          >
            Demo video
          </a>
        </div>
      </div>
    </footer>
  );
}
