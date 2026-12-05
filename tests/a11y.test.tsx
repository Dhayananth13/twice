// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { App } from '../client/src/App';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('Accessibility (axe-core)', () => {
  it('home screen has skip link and no axe accessibility violations', async () => {
    const { container } = render(<App />);
    const skipLink = screen.getByRole('link', {
      name: /skip to main content/i,
    });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('result screen has no axe accessibility violations', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          pressureScore: 88,
          stage: 'payment',
          tacticsDetected: ['Fake CBI', 'Payment demand'],
          nextMove: 'They will push you to pay now.',
          counterLine: 'I am hanging up and calling 1930.',
          verdict: 'scam',
          calmMessage: 'No digital arrest exists in Indian law.',
          detectedLanguage: 'English',
          source: 'gemini',
        }),
      }),
    );

    const { container } = render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: /check a message or link/i }),
    );
    fireEvent.change(
      screen.getByLabelText(
        /paste the sms, whatsapp message or link you received/i,
      ),
      {
        target: {
          value:
            "CBI officer says arrest warrant. Don't tell anyone and pay UPI.",
        },
      },
    );
    fireEvent.click(screen.getByRole('button', { name: /^check it$/i }));

    await screen.findByText(
      /this is a scam\. hang up now\. you are not in trouble\./i,
    );

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
