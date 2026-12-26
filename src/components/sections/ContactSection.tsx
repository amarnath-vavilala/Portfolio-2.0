import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Github,
  Linkedin,
  Loader2,
  Mail,
  Send,
} from 'lucide-react';
import { PORTFOLIO_CONFIG } from '../../data/portfolioConfig';
import { isValidEmail, isValidHttpUrl } from '../../utils/configHelpers';
import { SectionWrapper } from '../ui/SectionWrapper';

type FormValues = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

function buildMailtoUrl(recipient: string, data: FormValues): string {
  const bodyLines = [
    `Hi,`,
    ``,
    data.message.trim(),
    ``,
    `---`,
    `From: ${data.name.trim()} (${data.email.trim()})`,
  ];
  const params = new URLSearchParams({
    subject: data.subject.trim(),
    body: bodyLines.join('\n'),
  });
  return `mailto:${recipient}?${params.toString()}`;
}

function formatCopyPayload(data: FormValues): string {
  return [
    `Subject: ${data.subject.trim()}`,
    `From: ${data.name.trim()} <${data.email.trim()}>`,
    ``,
    data.message.trim(),
  ].join('\n');
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export function ContactSection() {
  const { profile, contact } = PORTFOLIO_CONFIG;
  const hasEndpoint = isValidHttpUrl(contact.formEndpoint);
  const hasEmail = isValidEmail(profile.email);
  const hasGithub = isValidHttpUrl(profile.githubUrl);
  const hasLinkedin = isValidHttpUrl(profile.linkedinUrl);

  const [values, setValues] = useState<FormValues>({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'draft-ready' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [draftMailto, setDraftMailto] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  const validate = (data: FormValues): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!data.name.trim() || data.name.trim().length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }
    if (!isValidEmail(data.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!data.subject.trim() || data.subject.trim().length < 3) {
      nextErrors.subject = 'Please enter a subject (at least 3 characters).';
    }
    if (!data.message.trim() || data.message.trim().length < 10) {
      nextErrors.message = 'Please enter a message (at least 10 characters).';
    }
    return nextErrors;
  };

  const handleCopyEmail = async () => {
    if (!hasEmail) return;
    const ok = await copyText(profile.email);
    if (ok) {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  const handleCopyMessage = async () => {
    const ok = await copyText(formatCopyPayload(values));
    if (ok) {
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 2500);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validationErrors = validate(values);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      setStatus('idle');
      setStatusMessage('');
      return;
    }

    if (!hasEndpoint) {
      if (hasEmail) {
        const mailtoUrl = buildMailtoUrl(profile.email, values);
        setDraftMailto(mailtoUrl);
        setStatus('draft-ready');
        setStatusMessage(
          `Your message is ready to send to ${profile.email}. Open it in your email app or copy it below.`,
        );
        // Trigger mailto handoff while keeping the explicit copy/open fallback visible
        const anchor = document.createElement('a');
        anchor.href = mailtoUrl;
        anchor.style.display = 'none';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
      } else {
        setStatus('error');
        setStatusMessage('Please reach out using one of the direct channels listed on this page.');
      }
      return;
    }

    setStatus('submitting');
    setStatusMessage('');

    try {
      const response = await fetch(contact.formEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        throw new Error(`Submission failed (HTTP ${response.status}).`);
      }

      setStatus('success');
      setStatusMessage('Thank you! Your message has been sent.');
      setValues({ name: '', email: '', subject: '', message: '' });
      setDraftMailto('');
    } catch (err) {
      const fallbackUrl = hasEmail ? buildMailtoUrl(profile.email, values) : '';
      setDraftMailto(fallbackUrl);
      setStatus('error');
      setStatusMessage(
        err instanceof Error
          ? `${err.message} You can still send your message via email or copy it below.`
          : 'Failed to send message. Please try sending via email or copying your message.',
      );
    }
  };

  return (
    <SectionWrapper
      id="contact"
      eyebrow="Get In Touch"
      title={contact.heading}
      subtitle={contact.description}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Direct Channels */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-5 space-y-4"
        >
          <div className="glass-panel rounded-2xl p-6 space-y-5">
            <h3 className="font-display text-lg font-semibold text-white">
              Direct Channels
            </h3>

            <div className="space-y-3">
              {/* Email */}
              {hasEmail && (
                <div className="flex items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-900/75 border border-slate-800">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/25 flex items-center justify-center text-cyan-300 shrink-0">
                      <Mail className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-slate-400">Professional Email</p>
                      <a
                        href={`mailto:${profile.email}`}
                        className="text-sm font-medium text-slate-100 hover:text-cyan-300 truncate block rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        {profile.email}
                      </a>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    aria-label={copiedEmail ? 'Email copied' : 'Copy email address'}
                    title={copiedEmail ? 'Copied!' : 'Copy email address'}
                    className="p-2 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    {copiedEmail ? (
                      <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}

              {/* LinkedIn */}
              {hasLinkedin && (
                <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-900/75 border border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-400/25 flex items-center justify-center text-purple-300 shrink-0">
                    <Linkedin className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-slate-400">LinkedIn</p>
                    <a
                      href={profile.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-slate-100 hover:text-cyan-300 truncate block rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      Connect on LinkedIn
                    </a>
                  </div>
                </div>
              )}

              {/* GitHub */}
              {hasGithub && (
                <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-900/75 border border-slate-800">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-cyan-300 shrink-0">
                    <Github className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-slate-400">GitHub</p>
                    <a
                      href={profile.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-slate-100 hover:text-cyan-300 truncate block rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      View Repositories
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Right: Contact Form */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="lg:col-span-7"
        >
          <form
            onSubmit={handleSubmit}
            noValidate
            className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5"
          >
            {!hasEndpoint && hasEmail && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-blue-500/10 border border-blue-400/25 text-xs text-blue-100">
                <Mail className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Submit the form to draft your message directly in your default email app, or copy the formatted message with one click.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-mono text-slate-300 mb-2">
                  Name
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={values.name}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, name: e.target.value }));
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder="Your name"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'contact-name-error' : undefined}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950/75 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/40"
                />
                {errors.name && (
                  <p id="contact-name-error" role="alert" className="mt-1.5 text-xs text-red-400">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-mono text-slate-300 mb-2">
                  Email
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={values.email}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, email: e.target.value }));
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'contact-email-error' : undefined}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950/75 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/40"
                />
                {errors.email && (
                  <p id="contact-email-error" role="alert" className="mt-1.5 text-xs text-red-400">
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="block text-xs font-mono text-slate-300 mb-2">
                Subject
              </label>
              <input
                id="contact-subject"
                name="subject"
                type="text"
                required
                value={values.subject}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, subject: e.target.value }));
                  if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
                }}
                placeholder="Project collaboration, internship, or inquiry"
                aria-invalid={Boolean(errors.subject)}
                aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                className="w-full px-4 py-3 rounded-xl bg-slate-950/75 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/40"
              />
              {errors.subject && (
                <p id="contact-subject-error" role="alert" className="mt-1.5 text-xs text-red-400">
                  {errors.subject}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-mono text-slate-300 mb-2">
                Message
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows={5}
                required
                value={values.message}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, message: e.target.value }));
                  if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                }}
                placeholder="Share a bit about what you'd like to build or discuss..."
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'contact-message-error' : undefined}
                className="w-full px-4 py-3 rounded-xl bg-slate-950/75 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/40 resize-y"
              />
              {errors.message && (
                <p id="contact-message-error" role="alert" className="mt-1.5 text-xs text-red-400">
                  {errors.message}
                </p>
              )}
            </div>

            <div aria-live="polite" className="space-y-3">
              {status === 'success' && (
                <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-sm text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {status === 'draft-ready' && (
                <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-400/30 text-sm text-cyan-100 space-y-3">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{statusMessage}</span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {draftMailto && (
                      <a
                        href={draftMailto}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-cyan-500/20 border border-cyan-400/40 text-cyan-100 hover:bg-cyan-500/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open in Email App</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleCopyMessage}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400/40 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      {copiedMessage ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Message Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Message</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {status === 'error' && statusMessage && (
                <div role="alert" className="p-4 rounded-xl bg-red-500/10 border border-red-400/30 text-sm text-red-200 space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{statusMessage}</span>
                  </div>
                  {draftMailto && (
                    <div className="flex flex-wrap gap-2.5">
                      <a
                        href={draftMailto}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 border border-slate-700 text-slate-100 hover:border-cyan-400/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open in Email App</span>
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyMessage}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 border border-slate-700 text-slate-100 hover:border-cyan-400/40 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        {copiedMessage ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                            <span>Message Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy Message</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={status === 'submitting'}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-medium text-sm sm:text-base text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 disabled:opacity-60 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {status === 'submitting' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{hasEndpoint ? 'Send Message' : 'Prepare Email Draft'}</span>
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    </SectionWrapper>
  );
}
