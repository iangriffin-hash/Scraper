import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Activity, Pause, Loader2 } from "lucide-react";
import type { Settings } from "@shared/schema";

export function PollingStatus() {
  const { data: settings, isLoading } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  if (isLoading) {
    return (
      <Badge variant="secondary" className="gap-1">
        <Loader2 className="h-3 w-3 animate-spin" />
        Loading...
      </Badge>
    );
  }

  if (!settings?.isPollingEnabled) {
    return (
      <Badge variant="secondary" className="gap-1 bg-muted text-muted-foreground" data-testid="badge-polling-paused">
        <Pause className="h-3 w-3" />
        Polling Paused
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className="gap-1 bg-chart-2/20 text-chart-2" data-testid="badge-polling-active">
      <Activity className="h-3 w-3" />
      Polling every {settings.pollingIntervalSeconds}s
    </Badge>
  );
}
