import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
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
  const yesPercent = (contract.yesPrice * 100).toFixed(1);
  const noPercent = (contract.noPrice * 100).toFixed(1);
  const previousProbability = contract.previousYesPrice ? contract.previousYesPrice * 100 : null;
  const currentProbability = contract.yesPrice * 100;
  const change = previousProbability !== null ? currentProbability - previousProbability : null;

  return (
    <div 
      className="flex items-center gap-2 py-1.5 px-2 rounded border bg-muted/30"
      data-testid={`row-contract-${contract.ticker}`}
    >
      {/* Contract title */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" data-testid={`text-contract-title-${contract.ticker}`}>
          {contract.title}
        </p>
      </div>
      
      {/* Yes Price */}
      <div className="flex items-center gap-1 bg-emerald-100 dark:bg-emerald-900/40 rounded px-2 py-0.5">
        <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">Y</span>
        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400" data-testid={`badge-yes-${contract.ticker}`}>
          {yesPercent}%
        </span>
        <span className="text-xs text-emerald-600 dark:text-emerald-400">
          ({contract.yesPrice > 0 ? (1 / contract.yesPrice).toFixed(2) : "—"})
        </span>
      </div>
      
      {/* No Price */}
      {!showYesOnly && (
        <div className="flex items-center gap-1 bg-rose-100 dark:bg-rose-900/40 rounded px-2 py-0.5">
          <span className="text-[10px] text-rose-700 dark:text-rose-300 font-medium">N</span>
          <span className="text-sm font-bold text-rose-600 dark:text-rose-400" data-testid={`badge-no-${contract.ticker}`}>
            {noPercent}%
          </span>
          <span className="text-xs text-rose-600 dark:text-rose-400">
            ({contract.noPrice > 0 ? (1 / contract.noPrice).toFixed(2) : "—"})
          </span>
        </div>
      )}
      
      {/* Change indicator */}
      {change !== null && Math.abs(change) >= 0.1 && (
        <span className={`text-xs font-semibold ${change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`} data-testid={`text-change-${contract.ticker}`}>
          {change >= 0 ? "+" : ""}{change.toFixed(1)}%
        </span>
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

  const sourceColor = market.source === "polymarket" 
    ? "bg-violet-500 text-white" 
    : "bg-emerald-500 text-white";
  
  const cardBorder = market.source === "polymarket"
    ? "border-l-2 border-l-violet-500"
    : "border-l-2 border-l-emerald-500";

  const sourceUrl = market.sourceUrl || (market as any).kalshiUrl;

  return (
    <Card className={`overflow-hidden ${cardBorder}`} data-testid={`card-market-${market.eventTicker}`}>
      <CardContent className="p-3">
        {/* Header row */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <Badge className={`text-[10px] px-1.5 py-0 ${sourceColor}`} data-testid={`badge-source-${market.eventTicker}`}>
              {market.source === "polymarket" ? "PM" : "K"}
            </Badge>
            <h3 className="font-semibold text-sm truncate" data-testid={`text-market-title-${market.eventTicker}`}>
              {market.customName || market.title}
            </h3>
          </div>
          <div className="flex items-center gap-0.5">
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              onClick={() => refreshMutation.mutate()}
              disabled={isRefreshing}
              data-testid={`button-refresh-${market.eventTicker}`}
            >
              <RefreshCw className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              onClick={() => window.open(sourceUrl, "_blank")}
              data-testid={`button-open-source-${market.eventTicker}`}
            >
              <ExternalLink className="h-3 w-3" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              onClick={() => deleteMarketMutation.mutate()}
              disabled={deleteMarketMutation.isPending}
              data-testid={`button-delete-market-${market.eventTicker}`}
            >
              <Trash2 className="h-3 w-3 text-destructive" />
            </Button>
          </div>
        </div>
        
        {/* Contracts */}
        <div className="space-y-1">
          {market.contracts.length > 0 ? (
            market.contracts.map((contract) => (
              <ContractRow key={contract.id} contract={contract} showYesOnly={market.showYesOnly ?? false} />
            ))
          ) : (
            <p className="text-center py-2 text-xs text-muted-foreground">
              No contracts yet
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
