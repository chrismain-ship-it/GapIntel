import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

import { ThemeProvider } from '@/hooks/use-theme';
import { Layout } from '@/components/Layout';
import { Dashboard } from '@/pages/Dashboard';
import { CornForm } from '@/pages/CornForm';
import { EntryDetail } from '@/pages/EntryDetail';
import { SoybeanList } from '@/pages/SoybeanList';
import { SoybeanForm } from '@/pages/SoybeanForm';
import { SoybeanDetail } from '@/pages/SoybeanDetail';
import { CottonList } from '@/pages/CottonList';
import { CottonForm } from '@/pages/CottonForm';
import { CottonDetail } from '@/pages/CottonDetail';
import { Admin } from '@/pages/Admin';

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <RoutedErrorBoundary>
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/corn/new" component={CornForm} />
          <Route path="/corn/:id" component={EntryDetail} />
          <Route path="/soybeans" component={SoybeanList} />
          <Route path="/soybeans/new" component={SoybeanForm} />
          <Route path="/soybeans/:id" component={SoybeanDetail} />
          <Route path="/cotton" component={CottonList} />
          <Route path="/cotton/new" component={CottonForm} />
          <Route path="/cotton/:id" component={CottonDetail} />
          <Route path="/admin" component={Admin} />
          <Route component={NotFound} />
        </Switch>
      </RoutedErrorBoundary>
    </Layout>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="gapintel-theme">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
