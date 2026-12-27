import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import { ConfigProvider, useCalmMotion } from './context/ConfigContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PageLoading } from './components/Loading';
import { PublicLayout } from './layouts/PublicLayout';
import { StaffAppRedirect } from './components/StaffAppRedirect';
import { Themed, ThemeProvider } from './themes/ThemeContext';

import { CartPage } from './pages/CartPage';
import { Checkout } from './pages/Checkout';
import { OrderPage } from './pages/OrderPage';
import { OrderTracking } from './pages/OrderTracking';
import { ContentPage } from './pages/ContentPage';
import { Visit } from './pages/Visit';
import { Register } from './pages/Register';
import { MyOrders } from './pages/MyOrders';
import { Profile } from './pages/Profile';
import { NotFound } from './pages/NotFound';

// El panel administrativo se descarga solo cuando el personal entra en él.
const AdminApp = lazy(() => import('./admin/AdminApp'));
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })));  // Lenis y las animaciones solo se descargan al abrir la historia

function Motion({ children }: { children: React.ReactNode }) {
  const calm = useCalmMotion();
  return <MotionConfig reducedMotion={calm ? 'always' : 'user'}>{children}</MotionConfig>;
}

export default function App() {
  return (
    <BrowserRouter>
      <ConfigProvider>
        <Motion>
          <AuthProvider>
            <ThemeProvider>
              <CartProvider>
                <ToastProvider>
                  <StaffAppRedirect />
                  <Routes>
                    <Route element={<PublicLayout />}>
                      <Route path="/" element={<Themed page="Home" />} />
                      <Route path="/carta" element={<Themed page="Menu" />} />
                      <Route path="/carta/:category" element={<Themed page="Menu" />} />
                      <Route path="/producto/:slug" element={<Themed page="ProductDetail" />} />
                      <Route path="/promociones" element={<Themed page="Promotions" />} />
                      <Route path="/historia" element={<Suspense fallback={<PageLoading />}><HistoryPage /></Suspense>} />
                      <Route path="/la-cafeteria" element={<Themed page="CafePage" />} />
                      <Route path="/preguntas-frecuentes" element={<ContentPage slug="faq" />} />
                      <Route path="/visitanos" element={<Visit />} />
                      <Route path="/legal/:slug" element={<ContentPage />} />
                      <Route path="/carrito" element={<CartPage />} />
                      <Route path="/checkout" element={<Checkout />} />
                      <Route path="/pedido/:orderNumber" element={<OrderPage />} />
                      <Route path="/seguimiento" element={<OrderTracking />} />
                      <Route path="/login" element={<Themed page="Login" />} />
                      <Route path="/registro" element={<Register />} />
                      <Route path="/mis-pedidos" element={<ProtectedRoute><MyOrders /></ProtectedRoute>} />
                      <Route path="/perfil" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                      {/* Rutas anteriores, se conservan como redirección */}
                      <Route path="/menu" element={<Navigate to="/carta" replace />} />
                      <Route path="*" element={<NotFound />} />
                    </Route>
                    <Route
                      path="/admin/*"
                      element={
                        <ProtectedRoute staff>
                          <Suspense fallback={<PageLoading />}><AdminApp /></Suspense>
                        </ProtectedRoute>
                      }
                    />
                  </Routes>
                </ToastProvider>
              </CartProvider>
            </ThemeProvider>
          </AuthProvider>
        </Motion>
      </ConfigProvider>
    </BrowserRouter>
  );
}
