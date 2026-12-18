import { useEffect, useState } from 'react';
import { Sun, Moon, Terminal, Check } from 'lucide-react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { THEME_ORDER, THEME_EVENT, applyTheme, readTheme, saveTheme } from '@/lib/themes';

const META = {
  light: { icon: Sun, label: 'Light' },
  dark: { icon: Moon, label: 'Dark' },
  matrix: { icon: Terminal, label: 'Matrix' },
};

export default function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    applyTheme(readTheme());
    const sync = (e) => setTheme(e.detail);
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  const Icon = META[theme].icon;
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={`Theme: ${META[theme].label}`}
        className="flex min-h-9 items-center gap-2 border border-slate2 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-silver transition-colors hover:border-ozone hover:text-ozone"
      >
        <Icon className="h-3.5 w-3.5" />
        <span className="hidden sm:inline md:max-lg:hidden">{META[theme].label}</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={4}
          className="z-[2100] min-w-40 border border-slate2 bg-popover p-1 text-popover-foreground shadow-md"
        >
          <Menu.RadioGroup value={theme} onValueChange={saveTheme}>
            {THEME_ORDER.map((id) => (
              <Menu.RadioItem
                key={id}
                value={id}
                className="relative flex min-h-11 cursor-pointer select-none items-center pl-8 pr-3 font-mono text-xs uppercase tracking-[0.2em] outline-none data-[highlighted]:bg-secondary data-[highlighted]:outline data-[highlighted]:outline-2 data-[highlighted]:-outline-offset-2 data-[highlighted]:outline-ozone"
              >
                <Menu.ItemIndicator className="absolute left-2">
                  <Check className="h-4 w-4" />
                </Menu.ItemIndicator>
                {META[id].label}
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
