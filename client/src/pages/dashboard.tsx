import { useQuery } from "@tanstack/react-query";
import { AddMarketDialog } from "@/components/add-market-dialog";
import { MarketCard } from "@/components/market-card";
import { SettingsPanel } from "@/components/settings-panel";
import { AlertsPanel } from "@/components/alerts-panel";
import { PollingStatus } from "@/components/polling-status";
import { ThemeToggle } from "@/components/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Activity, Settings, Bell, BarChart3 } from "lucide-react";
import type { MarketWithContracts } from "@shared/schema";

function MarketsSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="p-6 border border-card-border rounded-lg bg-card">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-16" />
            </div>
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyMarketsState() {
  return (
    <div className="text-center py-16 px-4">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4">
        <BarChart3 className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold mb-2">No markets being monitored</h3>
      <p className="text-muted-foreground max-w-sm mx-auto mb-6">
        Add a Kalshi market to start tracking probability changes and receive alerts.
      </p>
      <AddMarketDialog testId="button-add-market-empty-state" />
    </div>
  );
}

export default function Dashboard() {
  const { data: markets = [], isLoading } = useQuery<MarketWithContracts[]>({
    queryKey: ["/api/markets"],
    refetchInterval: 30000,
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary text-primary-foreground">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">Kalshi & Polymarket Scraper</h1>
                <p className="text-sm text-muted-foreground hidden sm:block">
                  Track Kalshi and Polymarket odds in real-time
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <PollingStatus />
              <AddMarketDialog />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <Tabs defaultValue="markets" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 max-w-md">
            <TabsTrigger value="markets" className="gap-2" data-testid="tab-markets">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Markets</span>
            </TabsTrigger>
            <TabsTrigger value="alerts" className="gap-2" data-testid="tab-alerts">
              <Bell className="h-4 w-4" />
              <span className="hidden sm:inline">Alerts</span>
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2" data-testid="tab-settings">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="markets" className="space-y-4">
            {isLoading ? (
              <MarketsSkeleton />
            ) : markets.length === 0 ? (
              <EmptyMarketsState />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {markets.map((market) => (
                  <MarketCard key={market.id} market={market} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="alerts">
            <AlertsPanel />
          </TabsContent>

          <TabsContent value="settings">
            <SettingsPanel />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
