import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Trash2, RefreshCw } from "lucide-react";
import type { MarketWithContracts, Contract } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface MarketCardProps {
  market: MarketWithContracts;
}

function ContractRow({ contract, showYesOnly }: { contract: Contract; showYesOnly: boolean }) {
  const yesPercent = (contract.yesPrice * 100).toFixed(0);
  const noPercent = (contract.noPrice * 100).toFixed(0);
  const yesOdds = contract.yesPrice > 0 ? (1 / contract.yesPrice).toFixed(2) : "—";
  const noOdds = contract.noPrice > 0 ? (1 / contract.noPrice).toFixed(2) : "—";

  return (
    <div 
      className="grid items-center gap-3 py-2 px-3 border-b border-border/50 last:border-b-0"
      style={{ gridTemplateColumns: showYesOnly ? "1fr auto" : "1fr auto auto" }}
      data-testid={`row-contract-${contract.ticker}`}
    >
      <span className="text-sm truncate" data-testid={`text-contract-title-${contract.ticker}`}>
        {contract.title}
      </span>
      
      <div className="flex items-center gap-1.5 font-mono text-sm" data-testid={`badge-yes-${contract.ticker}`}>
        <span className="text-emerald-600 dark:text-emerald-400 font-semibold w-10 text-right">{yesPercent}%</span>
        <span className="text-muted-foreground text-xs">({yesOdds})</span>
      </div>
      
      {!showYesOnly && (
        <div className="flex items-center gap-1.5 font-mono text-sm" data-testid={`badge-no-${contract.ticker}`}>
          <span className="text-rose-600 dark:text-rose-400 font-semibold w-10 text-right">{noPercent}%</span>
          <span className="text-muted-foreground text-xs">({noOdds})</span>
        </div>
      )}
    </div>
  );
}

export function MarketCard({ market }: MarketCardProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const deleteMarketMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/markets/${market.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/markets"] });
      toast({
        title: "Market removed",
        description: "The market is no longer being monitored.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to remove market",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const refreshMutation = useMutation({
    mutationFn: async () => {
      setIsRefreshing(true);
      await apiRequest("POST", `/api/markets/${market.id}/poll`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/markets"] });
      toast({ title: "Market refreshed" });
    },
    onSettled: () => {
      setIsRefreshing(false);
    },
  });

  const sourceUrl = market.sourceUrl || (market as any).kalshiUrl;
  const isPolymarket = market.source === "polymarket";

  return (
    <Card className="overflow-hidden" data-testid={`card-market-${market.eventTicker}`}>
      <CardHeader className="py-2.5 px-3 bg-muted/30 border-b">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Badge 
              variant="outline" 
              className={`text-[10px] px-1.5 py-0 shrink-0 ${isPolymarket ? "border-violet-400 text-violet-600 dark:text-violet-400" : "border-emerald-400 text-emerald-600 dark:text-emerald-400"}`}
              data-testid={`badge-source-${market.eventTicker}`}
            >
              {isPolymarket ? "Polymarket" : "Kalshi"}
            </Badge>
            <h3 className="font-medium text-sm truncate" data-testid={`text-market-title-${market.eventTicker}`}>
              {market.customName || market.title}
            </h3>
          </div>
          <div className="flex items-center">
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={() => refreshMutation.mutate()}
              disabled={isRefreshing}
              data-testid={`button-refresh-${market.eventTicker}`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={() => window.open(sourceUrl, "_blank")}
              data-testid={`button-open-source-${market.eventTicker}`}
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={() => deleteMarketMutation.mutate()}
              disabled={deleteMarketMutation.isPending}
              data-testid={`button-delete-market-${market.eventTicker}`}
            >
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {/* Column headers */}
        <div 
          className="grid items-center gap-3 py-1.5 px-3 bg-muted/20 text-xs text-muted-foreground font-medium border-b"
          style={{ gridTemplateColumns: market.showYesOnly ? "1fr auto" : "1fr auto auto" }}
        >
          <span>Selection</span>
          <span className="text-right">Yes</span>
          {!market.showYesOnly && <span className="text-right">No</span>}
        </div>
        
        {market.contracts.length > 0 ? (
          market.contracts.map((contract) => (
            <ContractRow key={contract.id} contract={contract} showYesOnly={market.showYesOnly ?? false} />
          ))
        ) : (
          <p className="text-center py-4 text-xs text-muted-foreground">
            No contracts yet
          </p>
        )}
      </CardContent>
    </Card>
  );
}
