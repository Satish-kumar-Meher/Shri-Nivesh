import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Breadcrumb, Button, Input, PageContainer, SectionHeading, Select } from '@/components/ui';
import { SITE_CONFIG } from '@/config/site';
import { contactInquirySchema, type ContactInquiryValues } from '@/schemas/forms';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function ContactPage() {
  const [submittedDraft, setSubmittedDraft] = useState<ContactInquiryValues | null>(null);

  useDocumentTitle(
    'Contact ShriNivesh',
    'Get in touch with ShriNivesh for platform questions, feedback, or data accuracy reports.'
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactInquiryValues>({
    resolver: zodResolver(contactInquirySchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      topic: 'Mutual Fund Research',
      message: '',
    },
  });

  const onSubmit = (values: ContactInquiryValues) => {
    setSubmittedDraft(values);
  };

  return (
    <PageContainer className="py-6 sm:py-8 lg:py-10 space-y-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Contact' }]} />

      <SectionHeading
        as="h1"
        eyebrow="Contact"
        title="Get in touch with ShriNivesh"
        description="Questions about mutual fund tools, data accuracy, or platform disclosures? Reach out using the channels below."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-border-warm bg-surface p-6 space-y-5">
            <h2 className="text-base font-semibold text-ink">Contact Details</h2>
            <div className="space-y-4 text-sm text-muted-strong">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 text-forest shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs text-muted">Email</p>
                  <a href={`mailto:${SITE_CONFIG.email}`} className="font-medium text-ink hover:text-forest">
                    {SITE_CONFIG.email}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 text-forest shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs text-muted">Phone</p>
                  <a href={`tel:${SITE_CONFIG.phone.replace(/\s+/g, '')}`} className="font-medium text-ink hover:text-forest">
                    {SITE_CONFIG.phone}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 text-forest shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs text-muted">Office</p>
                  <p className="font-medium text-ink">{SITE_CONFIG.location}</p>
                </div>
              </div>
            </div>
            <p className="border-t border-border-warm pt-4 text-xs leading-relaxed text-muted">
              {SITE_CONFIG.registrationNote}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-xl border border-border-warm bg-surface p-6">
            {submittedDraft ? (
              <div className="space-y-4" role="status">
                <h2 className="text-base font-semibold text-forest">Inquiry draft validated locally</h2>
                <p className="text-sm leading-relaxed text-muted-strong">
                  Thank you, {submittedDraft.fullName}. Server-side email delivery is not connected in Phase 1; you can send this message directly via email using the link below.
                </p>
                <div className="rounded-lg border border-border-warm bg-cream-subtle p-4 text-xs space-y-1 text-ink">
                  <p>Topic: {submittedDraft.topic}</p>
                  <p>Email: {submittedDraft.email}</p>
                  <p>Message: {submittedDraft.message}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <a
                    href={`mailto:${SITE_CONFIG.email}?subject=${encodeURIComponent(submittedDraft.topic)}&body=${encodeURIComponent(submittedDraft.message)}`}
                  >
                    <Button variant="primary" size="sm">Open Email Client</Button>
                  </a>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSubmittedDraft(null);
                      reset();
                    }}
                  >
                    Write another message
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <h2 className="text-base font-semibold text-ink">Send an inquiry</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Full name"
                    placeholder="Your name"
                    error={errors.fullName?.message}
                    {...register('fullName')}
                  />
                  <Input
                    label="Email address"
                    type="email"
                    placeholder="you@example.com"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Phone (optional)"
                    type="tel"
                    placeholder="+91"
                    error={errors.phone?.message}
                    {...register('phone')}
                  />
                  <Select
                    label="Topic"
                    error={errors.topic?.message}
                    options={[
                      { value: 'Mutual Fund Research', label: 'Mutual Fund Research' },
                      { value: 'Calculators & Tools', label: 'Calculators & Tools' },
                      { value: 'Portfolio X-Ray', label: 'Portfolio X-Ray' },
                      { value: 'Data Accuracy Report', label: 'Data Accuracy Report' },
                      { value: 'General Inquiry', label: 'General Inquiry' },
                    ]}
                    {...register('topic')}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="contact-message" className="text-[13px] font-medium text-ink">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    placeholder="Share your question or feedback..."
                    className="w-full rounded-lg border border-border-warm bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-forest focus:ring-2 focus:ring-forest/15 resize-y"
                    {...register('message')}
                  />
                  {errors.message ? (
                    <p className="text-xs text-negative" role="alert">
                      {errors.message.message}
                    </p>
                  ) : null}
                </div>
                <p className="text-xs text-muted">
                  Validated client-side with Zod. No inquiry data is transmitted to a remote server during Phase 1.
                </p>
                <Button type="submit" variant="primary">
                  Prepare Inquiry
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
