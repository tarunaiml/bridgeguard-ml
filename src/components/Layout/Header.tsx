"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { SunMoon, Waypoints } from "lucide-react";
export function Header() {
  const path = usePathname();
  useEffect(() => {
    try {
      document.documentElement.classList.toggle(
        "night",
        localStorage.getItem("bg-theme") === "night",
      );
    } catch {}
  }, []);
  return (
    <header className="guard">
      <div>
        <Link href="/">
          <Waypoints />
          BridgeGuard ML
        </Link>
        <nav>
          {[
            ["/", "Workspace"],
            ["/prediction", "Evidence"],
            ["/research", "Validation"],
            ["/monitoring", "Trends"],
            ["/simulation", "Simulator"],
            ["/data", "Data"],
            ["/methodology", "Method"],
          ].map(([href, label]) => (
            <Link
              key={href}
              aria-current={path === href ? "page" : undefined}
              href={href}
            >
              {label}
            </Link>
          ))}
        </nav>
        <button
          aria-label="Toggle theme"
          onClick={() => {
            const dark = document.documentElement.classList.toggle("night");
            try {
              localStorage.setItem("bg-theme", dark ? "night" : "day");
            } catch {}
          }}
        >
          <SunMoon />
        </button>
      </div>
    </header>
  );
}
