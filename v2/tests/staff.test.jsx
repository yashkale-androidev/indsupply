import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import StaffApp from '../src/staff/StaffApp.jsx';
import { StaffProvider } from '../src/staff/state.jsx';

const renderAt = (path = '/') => render(<MemoryRouter initialEntries={[path]}><StaffProvider><StaffApp /></StaffProvider></MemoryRouter>);
const login = async (user, role, id, pw) => {
  if (role === 'AGENT') await user.click(screen.getByRole('radio', { name: /delivery agent/i }));
  await user.type(screen.getByLabelText(/email or mobile|mobile number/i), id);
  await user.type(screen.getByLabelText('Password'), pw);
  await user.click(screen.getByRole('button', { name: /login as/i }));
};

describe('staff portal', () => {
  it('sends logged-out visitors to a login page that offers Admin and Delivery agent', async () => {
    renderAt('/orders');
    expect(await screen.findByRole('heading', { name: /staff login/i })).toBeInTheDocument();
    const group = screen.getByRole('radiogroup', { name: /sign in as/i });
    expect(within(group).getAllByRole('radio').map((r) => r.textContent)).toEqual([expect.stringMatching(/^Admin/), expect.stringMatching(/^Delivery agent/)]);
    expect(screen.queryByRole('link', { name: /register|cart|store/i })).toBeNull();
  });
  it('shows the right fields and a clear error for the wrong role', async () => {
    const user = userEvent.setup(); renderAt('/login');
    await login(user, 'AGENT', 'admin@indsupply.in', 'admin123');
    expect(await screen.findByRole('alert')).toHaveTextContent(/mobile number or password/i);
  });
  it('opens the admin dashboard for an admin and has no link back to the store', async () => {
    const user = userEvent.setup(); renderAt('/login');
    await login(user, 'ADMIN', 'admin@indsupply.in', 'admin123');
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(await screen.findByText(/new orders to confirm/i)).toBeInTheDocument();
    expect(screen.queryByText(/view store/i)).toBeNull();
    expect(screen.getAllByRole('link').every((a) => !/^\/(cart|login|account|category)/.test(a.getAttribute('href')))).toBe(true);
  });
  it('lets the admin confirm a new order from the orders list', async () => {
    const user = userEvent.setup(); renderAt('/login');
    await login(user, 'ADMIN', 'admin@indsupply.in', 'admin123');
    await user.click((await screen.findAllByRole('link', { name: /^orders/i }))[0]);
    await user.click(await screen.findByRole('tab', { name: /^new/i }));
    await user.click((await screen.findAllByRole('button', { name: /confirm order/i }))[0]);
    expect(await screen.findByText(/confirmed/i, { selector: '[role="status"] span' })).toBeInTheDocument();
  });
  it('opens the delivery list for an agent and keeps them out of admin pages', async () => {
    const user = userEvent.setup(); renderAt('/login');
    await login(user, 'AGENT', '9011111111', 'agent123');
    expect(await screen.findByRole('tab', { name: /to deliver/i })).toBeInTheDocument();
    expect(await screen.findByText(/cash to collect/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /products|payments|customers/i })).toBeNull();
  });
  it('shows the agent whether to collect cash or not', async () => {
    const user = userEvent.setup(); renderAt('/login');
    await login(user, 'AGENT', '9011111111', 'agent123');
    await user.click((await screen.findAllByRole('link', { name: /^open$/i }))[0]);
    expect(await screen.findByText(/collect in cash/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^delivered$/i }));
    expect(await screen.findByRole('button', { name: /cash received · mark delivered/i })).toBeInTheDocument();
  });
});
