"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQAccordionProps {
  items: FAQItem[];
}

export function FAQAccordion({ items }: FAQAccordionProps) {
  // The page renders one accordion per section, so panel ids need a prefix.
  const id = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="divide-y divide-border rounded-lg bg-card">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        const panelId = `${id}-${index}`;

        return (
          <div key={index}>
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : index)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-lg font-bold underline-offset-4 hover:underline sm:px-6"
              aria-expanded={isOpen}
              aria-controls={panelId}
            >
              <span>{item.question}</span>
              <Plus
                className={cn(
                  "h-5 w-5 shrink-0 transition-transform",
                  isOpen && "rotate-45",
                )}
                aria-hidden="true"
              />
            </button>

            {isOpen && (
              <div id={panelId} className="px-5 pb-5 sm:px-6">
                <p className="max-w-[64ch] text-base leading-relaxed">
                  {item.answer}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
