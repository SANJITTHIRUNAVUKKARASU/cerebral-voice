import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from './App';

describe('Cerebral-Voice AI Frontend', () => {
  it('renders dashboard header and audio ingestion cards', () => {
    render(<App />);
    expect(screen.getByText(/Cerebral-Voice AI/i)).toBeInTheDocument();
    expect(screen.getByText(/Upload Recording/i)).toBeInTheDocument();
    expect(screen.getByText(/Live Microphone Stream/i)).toBeInTheDocument();
  });
});
