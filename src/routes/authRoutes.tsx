import type { ReactElement } from 'react';
import Login from '../pages/auth/Login';
import Signup from '../pages/auth/Signup';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword from '../pages/auth/ResetPassword';
import Account from '../pages/account/Account';
import Addresses from '../pages/account/Addresses';
import Orders from '../pages/account/Orders';
import OrderDetail from '../pages/account/OrderDetail';
import Checkout from '../pages/Checkout';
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
    case '/checkout':
      return <RequireAuth path={path}><Checkout /></RequireAuth>;
    case '/account/orders':
      return <RequireAuth path={path}><Orders /></RequireAuth>;
    case '/account/addresses':
      return <RequireAuth path={path}><Addresses /></RequireAuth>;
    default: {
      const order = path.match(/^\/account\/orders\/([0-9a-fA-F-]{36})$/)?.[1];
      return order ? <RequireAuth path={path}><OrderDetail key={order} id={order} placed={query.get('placed') === '1'} /></RequireAuth> : null;
    }
  }
}
