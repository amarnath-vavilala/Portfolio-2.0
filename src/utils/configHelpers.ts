export function isConfiguredValue(value: string | undefined | null): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) return false;
  return true;
}

export function isValidHttpUrl(value: string | undefined | null): boolean {
  if (!isConfiguredValue(value)) return false;
  const trimmed = (value as string).trim();
  // Allow single-leading-slash relative paths (e.g. '/resume.pdf'), reject protocol-relative '//'
  if (/^\/(?!\/)/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidEmail(value: string | undefined | null): boolean {
  if (!isConfiguredValue(value)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((value as string).trim());
}

export function getPreferredScrollBehavior(): ScrollBehavior {
  if (typeof window === 'undefined' || !window.matchMedia) return 'auto';
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

export function scrollToSectionById(id: string): void {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: 'start' });
  }
}
