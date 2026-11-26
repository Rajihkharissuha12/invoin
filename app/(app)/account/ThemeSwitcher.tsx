"use client";

import { useEffect, useState } from "react";
import { Sun, Moon, Monitor, Check } from "lucide-react";

type Theme = "light" | "dark" | "system";
const KEY = "invoin.theme";

const options: {
  value: Theme;
  label: string;
  Icon: typeof Sun;
  description: string;
}[] = [
  { value: "light", label: "Terang", Icon: Sun, description: "Latar putih" },
  { value: "dark", label: "Gelap", Icon: Moon, description: "Latar hitam" },
  { value: "system", label: "Otomatis", Icon: Monitor, description: "Ikut sistem" },
];

function applyTheme(t: Theme) {
  const root = document.documentElement;
  if (t === "light") root.style.colorScheme = "light";
  else if (t === "dark") root.style.colorScheme = "dark";
  else root.style.colorScheme = "light dark";
  root.dataset.theme = t;
}

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    let v: Theme = "system";
    try {
      const s = window.localStorage.getItem(KEY) as Theme | null;
      if (s === "light" || s === "dark" || s === "system") v = s;
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(v);
    applyTheme(v);
  }, []);

  function onChoose(v: Theme) {
    setTheme(v);
    try {
      window.localStorage.setItem(KEY, v);
    } catch {}
    applyTheme(v);
  }

  return (
    <ul className="overflow-hidden rounded-xl border border-line bg-paper">
      {options.map((opt, i) => {
        const active = opt.value === theme;
        const Icon = opt.Icon;
        return (
          <li key={opt.value} className={i > 0 ? "border-t border-line" : ""}>
            <button
              type="button"
              onClick={() => onChoose(opt.value)}
              aria-pressed={active}
              className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-paper-2 sm:px-5"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-paper-2 text-ink">
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-[14.5px] text-ink ${active ? "font-semibold" : "font-medium"}`}>
                  {opt.label}
                </p>
                <p className="text-[12px] text-ink-3">{opt.description}</p>
              </div>
              {active && (
                <Check className="h-4 w-4 text-accent" strokeWidth={2} />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
