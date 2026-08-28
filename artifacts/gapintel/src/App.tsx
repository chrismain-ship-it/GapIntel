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

import { Layout } from '@/components/Layout';
import { Dashboard } from '@/pages/Dashboard';
import { CornForm } from '@/pages/CornForm';
import { SoybeanList } from '@/pages/SoybeanList';
import { SoybeanForm } from '@/pages/SoybeanForm';
import { CottonList } from '@/pages/CottonList';
import { CottonForm } from '@/pages/CottonForm';
import { CottonDetail } from '@/pages/CottonDetail';
import { Admin } from '@/pages/Admin';
import { LocationList } from '@/pages/LocationList';
import { NewLocation } from '@/pages/NewLocation';
import { LocationDetail } from '@/pages/LocationDetail';
import { PlotImportReview } from '@/pages/PlotImportReview';
import { SyncProvider } from '@/providers/SyncProvider';

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <RoutedErrorBoundary>
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/locations" component={LocationList} />
          <Route path="/locations/:crop" component={LocationList} />
          <Route path="/locations/:crop/new" component={NewLocation} />
          <Route path="/locations/:crop/:id/import" component={PlotImportReview} />
          <Route path="/locations/:crop/:id" component={LocationDetail} />
          <Route path="/corn/new" component={CornForm} />
          <Route path="/corn/:id" component={CornForm} />
          <Route path="/soybeans" component={SoybeanList} />
          <Route path="/soybeans/new">{() => <SoybeanForm />}</Route>
          <Route path="/soybeans/:id" component={SoybeanForm} />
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
    <QueryClientProvider client={queryClient}>
      <SyncProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </SyncProvider>
      </QueryClientProvider>
  );
}

export default App;
