import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SectionHeading } from '@/components/ui';
import { cn } from '@/utils/cn';

const FAQ_ITEMS = [
  {
    id: 'faq-compare-funds',
    question: 'How can I compare two mutual funds before investing?',
    answer:
      'You can compare mutual funds by analysing their historical returns, expense ratios, risk measures, fund categories, benchmark performance, and portfolio holdings. ShriNivesh provides research tools to help investors evaluate these factors and make more informed investment decisions. Past performance does not guarantee future returns.',
  },
  {
    id: 'faq-sip-returns',
    question: 'Are SIP calculator returns guaranteed or only estimated?',
    answer:
      'SIP calculators provide estimated future values based on an assumed rate of return and investment duration. Mutual fund returns are market-linked and not guaranteed. Actual returns may vary depending on market conditions, fund performance, and investment duration. These calculations should be treated as illustrations rather than assured outcomes.',
  },
  {
    id: 'faq-stop-sip',
    question: 'What happens if I stop my SIP before completing the investment period?',
    answer:
      'You can generally pause or discontinue your SIP at any time, subject to the terms of your investment platform and fund. Your existing mutual fund units will remain invested and continue to be subject to market movements. You can choose to hold or redeem them, keeping applicable exit loads and tax implications in mind.',
  },
  {
    id: 'faq-capital-gains-tax',
    question: 'How are mutual fund capital gains taxed in India?',
    answer:
      'Mutual fund taxation depends on the fund category, investment date, and holding period. Equity-oriented funds and debt-oriented funds may have different tax treatments under Indian income tax rules. Capital gains may be classified as short-term or long-term, depending on the applicable provisions. Investors should check the latest tax regulations before redeeming their investments.',
  },
  {
    id: 'faq-multiple-vs-selected',
    question: 'Is it better to invest in multiple mutual funds or focus on a few selected funds?',
    answer:
      'Investing in multiple mutual funds does not necessarily mean better diversification. Holding too many funds with similar investment strategies or overlapping stock holdings can increase complexity without providing meaningful diversification. It is generally important to select funds based on your financial goals, risk tolerance, investment horizon, and asset allocation rather than simply increasing the number of funds in your portfolio.',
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
