import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from './App';

describe('Cerebral-Voice AI Frontend', () => {
  it('renders enterprise operations console and ingestion workbench', () => {
    render(<App />);
    expect(screen.getByText(/Cerebral-Voice AI/i)).toBeInTheDocument();
    expect(screen.getByText(/Batch Recording Upload/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Live Microphone Stream/i })).toBeInTheDocument();
  });
});
