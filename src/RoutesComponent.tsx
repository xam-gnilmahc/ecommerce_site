import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';

import Navbar from './components/ui/Navbar';
import Footer from './components/ui/Footer';

// Layouts
import GuestLayout from './components/layout/layouts/GuestLayout';
import AuthLayout from './components/layout/layouts/AuthLayout';

// Pages
import Home from './pages/home/Home';
const Product = lazy(() => import('./pages/product/Product'));
const Products = lazy(() => import('./pages/products/Products'));
const AboutPage = lazy(() => import('./pages/static/AboutPage'));
const ContactPage = lazy(() => import('./pages/static/ContactPage'));
const Cart = lazy(() => import('./pages/cart/Cart'));
const AuthPage = lazy(() => import('./pages/auth/AuthPage'));
const Checkout = lazy(() => import('./pages/checkout/Checkout'));
const PageNotFound = lazy(() => import('./pages/static/PageNotFound'));

const UpdatePassword = lazy(() => import('./pages/auth/UpdatePassword'));
const OrderDetailsSheet = lazy(() => import('./pages/orders/OrderDetailsSheet'));
const TermsandConditions = lazy(() => import('./pages/static/TermsandConditions'));
const OrdersPage = lazy(() => import('./pages/orders/OrdersPage'));
const OrderDetailsPage = lazy(() => import('./pages/orders/OrderDetails'));
const Profile = lazy(() => import('./pages/profile/Profile'));
const CancelledOrderPage = lazy(() => import('./pages/orders/CancelledOrderPage'));
const PaymentsPage = lazy(() => import('./pages/payments/PaymentsPage'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const NotificationPage = lazy(() => import('./pages/profile/NotificationPage'));
const NotificationSettings = lazy(() => import('./pages/profile/SetttingPage'));
const RafflePage = lazy(() => import('./pages/raffle/RafflePage'));
const AddAddress = lazy(() => import('./pages/address/AddAddress'));

const RouteFallback = () => (
  <div
    style={{
      padding: '40px 20px',
      textAlign: 'center',
      color: '#595959',
      fontSize: '12px',
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
    }}
  >
    Loading…
  </div>
);

const RoutesComponent = () => {
  const { pathname } = useLocation();
  const isAuthScreen = pathname === '/login' || pathname === '/register';

  // Route-aware document title for usability + SEO
  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'UOM Store',
      '/search': 'Shop All — UOM',
      '/about': 'About — UOM',
      '/contact': 'Contact — UOM',
      '/login': 'Sign in — UOM',
      '/register': 'Create account — UOM',
      '/cart': 'Your bag — UOM',
      '/checkout': 'Checkout — UOM',
      '/order': 'Orders — UOM',
      '/profile': 'Profile — UOM',
      '/terms': 'Terms & Conditions — UOM',
      '/raffles': 'Raffles — UOM',
    };
    const base = 'UOM Store';
    document.title =
      titles[pathname] || (pathname.startsWith('/product/') ? 'Product — UOM' : base);
  }, [pathname]);

  return (
    <>
      {!isAuthScreen && <Navbar />}

      <main id="main-content" className="app-main" tabIndex={-1}>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Public/Guest Layout */}
            <Route element={<GuestLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/search" element={<Products />} />
              <Route path="/product/:id" element={<Product />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/register" element={<AuthPage />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/update-password" element={<UpdatePassword />} />
              <Route path="/order-details" element={<OrderDetailsSheet />} />
              <Route path="/terms" element={<TermsandConditions />} />
              <Route path="*" element={<PageNotFound />} />
              <Route path="/raffles" element={<RafflePage />} />
            </Route>

            {/* Authenticated Layout */}
            <Route element={<AuthLayout />}>
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/order" element={<OrdersPage />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/return-cancel" element={<CancelledOrderPage />} />
              <Route path="/orders/:orderId" element={<OrderDetailsPage />} />
              <Route path="/notification" element={<NotificationPage />} />
              <Route path="/settings" element={<NotificationSettings />} />
              <Route path="/add-address" element={<AddAddress />} />
            </Route>
          </Routes>
        </Suspense>
      </main>

      {!isAuthScreen && <Footer />}
    </>
  );
};

export default RoutesComponent;
