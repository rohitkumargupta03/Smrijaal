"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import {
  Brain,
  Search,
  MessageSquare,
  Network,
  Clock,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";

const navItems = [
  {
    href: "/",
    label: "Dashboard",
    icon: Brain,
    description: "Overview & Stats",
  },
  {
    href: "/research",
    label: "Research",
    icon: Search,
    description: "Autonomous Research",
  },
  {
    href: "/chat",
    label: "Chat",
    icon: MessageSquare,
    description: "Knowledge Chat",
  },
  {
    href: "/graph",
    label: "Knowledge Graph",
    icon: Network,
    description: "Explore Connections",
  },
  {
    href: "/memory",
    label: "Memory",
    icon: Clock,
    description: "Evolution Timeline",
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <aside className="sidebar fixed bottom-0 left-0 right-0 md:relative md:w-64 flex-shrink-0 flex flex-row md:flex-col h-[70px] md:h-full bg-[var(--card)] md:bg-transparent border-t md:border-t-0 md:border-r border-[var(--sidebar-border)] z-50">
      {/* Logo */}
      <div className="hidden md:block p-6 pb-4">
        <Link href="/" className="flex items-center gap-3 group">
          <motion.div
            whileHover={{ rotate: 15, scale: 1.1 }}
            transition={{ type: "spring", stiffness: 300 }}
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 flex items-center justify-center shadow-lg shadow-teal-500/20"
          >
            <Sparkles className="w-5 h-5 text-white" />
          </motion.div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[var(--foreground)]">
              Smrijaal
            </h1>
            <p className="text-[10px] text-[var(--muted-foreground)] -mt-0.5 tracking-wide">
              स्मृजाल — Memory Web
            </p>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 flex flex-row md:flex-col px-2 md:px-3 gap-1 md:space-y-1 items-center justify-around md:justify-start">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`sidebar-link ${isActive ? "active" : ""}`}
            >
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="flex flex-col md:flex-row items-center gap-1 md:gap-3 w-full justify-center md:justify-start"
              >
                <Icon className="w-5 h-5 md:w-[18px] md:h-[18px] flex-shrink-0" />
                <div className="flex-col min-w-0 hidden md:flex flex-1">
                  <span className="block text-sm">{item.label}</span>
                  <span className="block text-[10px] opacity-60 truncate">
                    {item.description}
                  </span>
                </div>
                {/* Mobile Label */}
                <span className="block md:hidden text-[10px] font-medium opacity-80 leading-none text-center mt-1">
                  {item.label === "Knowledge Graph" ? "Graph" : item.label}
                </span>
                
                {isActive && (
                  <motion.div
                    layoutId="active-dot"
                    className="hidden md:block w-1.5 h-1.5 rounded-full bg-teal-500 absolute right-3"
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                )}
              </motion.div>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="hidden md:block p-4 border-t border-[var(--sidebar-border)] space-y-3">
        {mounted && (
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="sidebar-link w-full justify-center"
          >
            <motion.div
              whileTap={{ rotate: 360 }}
              transition={{ duration: 0.5 }}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </motion.div>
            <span className="text-sm">
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}
