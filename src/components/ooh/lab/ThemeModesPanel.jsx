import { Palette } from 'lucide-react';

export default function ThemeModesPanel() {
  return (
    <div className="px-4 py-3.5">
      <div className="mb-2 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-silver/55">
        <Palette className="h-3.5 w-3.5 text-ozone" /> Theme modes
      </div>
      <p className="font-mono text-[9px] uppercase tracking-[0.15em] text-silver/55">
        Light, Dark and Matrix are available to every visitor.
      </p>
    </div>
  );
}
