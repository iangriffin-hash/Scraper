import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, TrendingUp, TrendingDown, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { Alert } from "@shared/schema";

export function AlertsPanel() {
  const { data: alerts = [], isLoading } = useQuery<Alert[]>({
    queryKey: ["/api/alerts"],
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="card-alerts">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Recent Alerts
        </CardTitle>
        <CardDescription>
          Probability change alerts from monitored markets
        </CardDescription>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Bell className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No alerts yet</p>
            <p className="text-sm mt-1">
              Alerts will appear when market probabilities change significantly
            </p>
          </div>
        ) : (
          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-3">
              {alerts.map((alert) => {
                const isIncrease = alert.changePercent > 0;
                return (
                  <div
                    key={alert.id}
                    className="p-3 bg-background rounded-md border border-card-border"
                    data-testid={`alert-${alert.id}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate" data-testid={`text-alert-title-${alert.id}`}>
                          {alert.contractTitle}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground">
                          {alert.contractTicker}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {alert.sentToSlack ? (
                          <CheckCircle2 className="h-4 w-4 text-chart-2" />
                        ) : (
                          <XCircle className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge
                        variant="secondary"
                        className={`text-xs ${isIncrease ? "bg-chart-2/20 text-chart-2" : "bg-destructive/20 text-destructive"}`}
                      >
                        <span className="flex items-center gap-1">
                          {isIncrease ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : (
                            <TrendingDown className="h-3 w-3" />
                          )}
                          {isIncrease ? "+" : ""}{alert.changePercent.toFixed(1)}%
                        </span>
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {Math.round(alert.previousProbability * 100)}% → {Math.round(alert.newProbability * 100)}%
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
