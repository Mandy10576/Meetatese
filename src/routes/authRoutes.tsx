import type { ReactElement } from 'react';
import Login from '../pages/auth/Login';
import Signup from '../pages/auth/Signup';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword from '../pages/auth/ResetPassword';
import Account from '../pages/account/Account';
import Addresses from '../pages/account/Addresses';
import { GuestOnly, RequireAuth } from './guards';

/** Returns the page for an authentication or account path, or null for other paths. */
export function authRoute(path: string, query: URLSearchParams): ReactElement | null {
  const notice = query.get('notice');
  const next = query.get('next');
  switch (path) {
    case '/login':
      return <GuestOnly next={next}><Login key={notice} notice={notice} /></GuestOnly>;
    case '/signup':
      return <GuestOnly next={next}><Signup /></GuestOnly>;
    case '/forgot-password':
      return <ForgotPassword key={notice} notice={notice} />;
    case '/reset-password':
      return <RequireAuth path={path}><ResetPassword /></RequireAuth>;
    case '/account':
      return <RequireAuth path={path}><Account /></RequireAuth>;
    case '/account/addresses':
      return <RequireAuth path={path}><Addresses /></RequireAuth>;
    default:
      return null;
  }
}
