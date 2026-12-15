import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from './App';

describe('Cerebral-Voice Frontend', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders the editorial landing page at root route', () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(screen.getByText(/Understanding the voice\./i)).toBeInTheDocument();
    expect(screen.getByText(/Explore Intelligence/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /dashboard to the login screen', () => {
    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    expect(screen.getByText(/Sign In to Console/i)).toBeInTheDocument();
  });

  it('renders operations overview when authenticated at /dashboard', () => {
    localStorage.setItem('cv_auth_token', 'test-token');
    localStorage.setItem(
      'cv_auth_user',
      JSON.stringify({ id: 1, name: 'Supervisor', email: 'supervisor@cerebralvoice.local', role: 'supervisor' })
    );
    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    expect(screen.getByText(/CEREBRAL-VOICE/i)).toBeInTheDocument();
    expect(screen.getByText(/Speech & Sound Intelligence Trajectory/i)).toBeInTheDocument();
    expect(screen.getByText(/Batch Recording Upload/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Live Microphone Stream/i })).toBeInTheDocument();
  });
});
