import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SectionHeading } from '@/components/ui';
import { cn } from '@/utils/cn';

const FAQ_ITEMS = [
  {
    id: 'faq-direct-regular',
    question: 'What is the difference between Direct and Regular mutual fund plans?',
    answer:
      'Both plans invest in the exact same underlying portfolio managed by the same fund manager. Regular plans include distributor commission inside the expense ratio, while Direct plans omit distributor commission and therefore carry a lower expense ratio and separate NAV. ShriNivesh labels Plan and Option explicitly on every scheme listing.',
  },
  {
    id: 'faq-historical-vs-assumed',
    question: 'How do historical NAV backtests differ from financial planning calculators?',
    answer:
      'Planning calculators (such as the SIP illustration on this page) use a constant user-entered return assumption to model compounding scenarios. Research tools (such as SIP Backtest, Rolling Returns, and Crash & Recovery) run exclusively on historical daily AMFI / MFapi NAV records so you can inspect real volatility and drawdowns.',
  },
  {
    id: 'faq-data-coverage',
    question: 'Why are AUM, expense ratios, and benchmark returns marked unavailable?',
    answer:
      'Free public feeds (AMFI NAVAll.txt and MFapi) provide daily NAVs and scheme metadata, not scheme AUM, TER disclosures, or TRI benchmark histories. Rather than fabricating numbers, ShriNivesh marks unavailable fields openly.',
  },
  {
    id: 'faq-portfolio-privacy',
    question: 'Are my uploaded portfolio CSV files stored on a server?',
    answer:
      'No. Portfolio X-Ray is designed to parse uploaded CSV portfolio files and manual entries strictly inside your browser memory with zero server upload or forced login walls.',
  },
  {
    id: 'faq-news-separation',
    question: 'How does ShriNivesh separate mutual fund news from broader market news?',
    answer:
      'Mutual fund updates (scheme revisions, fund house announcements, and index fund news) are displayed separately from broader equity, IPO, and general market commentary. Every article links directly to the original publisher with clear source attribution and publication date.',
  },
  {
    id: 'faq-advisory-boundary',
    question: 'Does ShriNivesh provide personalised buy or sell tips?',
    answer:
      'No. Research views, calculators, and Portfolio X-Ray observations are neutral educational analytics based on transparent rules and user inputs. Mutual fund investments are subject to market risks; always read scheme-related documents carefully.',
  },
] as const;

export function InvestorFaqSection() {
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <SectionHeading
          eyebrow="Investor Education"
          title="Frequently asked questions"
          description="Clear answers on how mutual fund data, calculators, portfolio privacy, and news feeds work on ShriNivesh."
        />
      </div>

      <div className="lg:col-span-8 divide-y divide-border-warm rounded-2xl border border-border-warm bg-surface">
        {FAQ_ITEMS.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`${item.id}-panel`}
                onClick={() => setOpenId(isOpen ? '' : item.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 text-left transition-colors hover:bg-cream-subtle cursor-pointer"
              >
                <span className="text-sm sm:text-[15px] font-semibold text-ink">
                  {item.question}
                </span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-forest shrink-0 transition-transform duration-150',
                    isOpen ? 'rotate-180' : ''
                  )}
                  aria-hidden="true"
                />
              </button>
              {isOpen ? (
                <div
                  id={`${item.id}-panel`}
                  role="region"
                  className="px-5 pb-5 sm:px-6 text-sm leading-relaxed text-muted-strong"
                >
                  {item.answer}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
