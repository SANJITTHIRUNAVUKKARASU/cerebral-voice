import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from './App';

describe('Cerebral-Voice AI Frontend', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('redirects unauthenticated users to the login screen', () => {
    render(<App />);
    expect(screen.getByText(/Sign In to Console/i)).toBeInTheDocument();
  });

  it('renders enterprise operations console when authenticated', () => {
    localStorage.setItem('cv_auth_token', 'test-token');
    localStorage.setItem(
      'cv_auth_user',
      JSON.stringify({ id: 1, name: 'Supervisor Demo', email: 'supervisor@cerebralvoice.local', role: 'supervisor' })
    );
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(screen.getByText(/Cerebral-Voice AI/i)).toBeInTheDocument();
    expect(screen.getByText(/Batch Recording Upload/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Live Microphone Stream/i })).toBeInTheDocument();
  });
});
