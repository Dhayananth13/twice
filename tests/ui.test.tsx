// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../client/src/App';

beforeAll(() => {
  // jsdom does not implement HTMLDialogElement.showModal() / .close() natively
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

describe('Twice UI flows', () => {
  it('renders the Home screen with main Listen and Check-message buttons', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: /your second pair of ears on every scary call/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: /listen to my call/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /check a message or link/i }),
    ).toBeInTheDocument();
  });

  it('Check a message flow shows the scam banner for a digital-arrest text', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        pressureScore: 92,
        stage: 'payment',
        tacticsDetected: [
          'Fake CBI authority',
          'Secrecy',
          'UPI payment demand',
        ],
        nextMove: 'They will demand immediate payment.',
        counterLine: 'I am hanging up and calling 1930.',
        verdict: 'scam',
        calmMessage: 'No digital arrest exists in Indian law.',
        detectedLanguage: 'English',
        source: 'gemini',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    fireEvent.click(
      screen.getByRole('button', { name: /check a message or link/i }),
    );

    const textarea = screen.getByLabelText(
      /paste the sms, whatsapp message or link you received/i,
    );
    expect(textarea).toBeInTheDocument();

    fireEvent.change(textarea, {
      target: {
        value:
          "This is CBI officer. You have an arrest warrant. Don't tell anyone and transfer UPI verification amount.",
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /^check it$/i }));

    expect(
      await screen.findByText(
        /this is a scam\. hang up now\. you are not in trouble\./i,
      ),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/analyze',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });

  it('saves a trusted contact in Settings and shows "Bring {name} in"', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /settings/i }));

    fireEvent.change(screen.getByLabelText(/person’s name/i), {
      target: { value: 'Rohan' },
    });
    fireEvent.change(
      screen.getByLabelText(/phone number \(with country code\)/i),
      {
        target: { value: '+919876543210' },
      },
    );

    fireEvent.click(
      screen.getByRole('button', { name: /save trusted person/i }),
    );

    fireEvent.click(
      screen.getByRole('button', { name: /check a message or link/i }),
    );

    const waLink = await screen.findByRole('link', {
      name: /bring rohan in \(whatsapp\)/i,
    });
    expect(waLink).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/919876543210?text='),
    );
    expect(screen.getByRole('link', { name: /call rohan/i })).toHaveAttribute(
      'href',
      'tel:+919876543210',
    );
  });
});
