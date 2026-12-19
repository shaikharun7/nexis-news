"use client";
import React, { useState } from "react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
} from "motion/react";
import { cn } from "@/lib/utils";

export const FloatingNav = ({
  navItems,
  className,
}: {
  navItems: {
    name: string;
    link: string;
    icon?: React.ReactNode;
    onClick?: () => void;
  }[];
  className?: string;
}) => {
  const { scrollYProgress } = useScroll();
  const [visible, setVisible] = useState(false);

  useMotionValueEvent(scrollYProgress, "change", (current) => {
    if (typeof current === "number") {
      const previous = scrollYProgress.getPrevious() ?? 0;
      const direction = current - previous;

      if (scrollYProgress.get() < 0.04) {
        setVisible(false);
      } else {
        setVisible(direction < 0);
      }
    }
  });

  return (
    <AnimatePresence mode="wait">
      <motion.div
        initial={{ opacity: 0, y: -80 }}
        animate={{ y: visible ? 0 : -80, opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.22 }}
        className={cn(
          "fixed inset-x-0 top-5 z-50 mx-auto flex max-w-fit items-center justify-center px-3",
          className
        )}
      >
        <nav
          aria-label="Floating quick navigation"
          className="flex items-center justify-center gap-1 rounded-full border border-zinc-200/80 bg-white/85 px-2.5 py-1.5 shadow-xl shadow-black/10 backdrop-blur-md dark:border-white/15 dark:bg-zinc-950/80"
        >
          {navItems.map((navItem, idx) => (
            <a
              key={`floating-link-${idx}`}
              href={navItem.link}
              onClick={navItem.onClick}
              className="relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <span className="block sm:hidden">{navItem.icon}</span>
              <span className="hidden sm:block">{navItem.name}</span>
            </a>
          ))}
        </nav>
      </motion.div>
    </AnimatePresence>
  );
};
