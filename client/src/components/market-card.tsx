import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Trash2, RefreshCw, Clock } from "lucide-react";
import type { MarketWithContracts, Contract } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface MarketCardProps {
  market: MarketWithContracts;
}

function ContractRow({ contract, showYesOnly }: { contract: Contract; showYesOnly: boolean }) {
  const yesPercent = (contract.yesPrice * 100).toFixed(1);
  const noPercent = (contract.noPrice * 100).toFixed(1);
  const yesDecimalOdds = contract.yesPrice > 0 ? (1 / contract.yesPrice).toFixed(2) : "—";
  const noDecimalOdds = contract.noPrice > 0 ? (1 / contract.noPrice).toFixed(2) : "—";
  const previousProbability = contract.previousYesPrice ? contract.previousYesPrice * 100 : null;
  const currentProbability = contract.yesPrice * 100;
  const change = previousProbability !== null ? currentProbability - previousProbability : null;
  const changeFromStart = previousProbability !== null && previousProbability > 0 
    ? ((currentProbability - previousProbability) / previousProbability * 100).toFixed(1)
    : null;
  
  const percentNum = parseFloat(yesPercent);
  const rowBg = percentNum >= 80 
    ? "bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 border-emerald-200 dark:border-emerald-800"
    : percentNum >= 50 
    ? "bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-amber-200 dark:border-amber-800"
    : "bg-gradient-to-r from-slate-50 to-gray-50 dark:from-slate-800/50 dark:to-gray-800/50 border-slate-200 dark:border-slate-700";

  return (
    <div 
      className={`py-3 px-4 rounded-lg border ${rowBg}`}
      data-testid={`row-contract-${contract.ticker}`}
    >
      {/* Contract title on top */}
      <div className="mb-2">
        <p className="text-sm font-medium" data-testid={`text-contract-title-${contract.ticker}`}>
          {contract.title}
        </p>
        {contract.subtitle && (
          <p className="text-xs text-muted-foreground">{contract.subtitle}</p>
        )}
      </div>
      
      {/* Yes and No side by side */}
      <div className="flex items-center gap-4">
        {/* Yes Price */}
        <div className="flex-1 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg p-2 text-center">
          <p className="text-[10px] text-emerald-700 dark:text-emerald-300 uppercase tracking-wide font-medium">Yes</p>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400" data-testid={`badge-yes-${contract.ticker}`}>
            {yesPercent}%
          </p>
          <div className="flex justify-center gap-2 text-sm">
            <span className="text-emerald-600 dark:text-emerald-400">${contract.yesPrice.toFixed(2)}</span>
            <span className="text-emerald-700 dark:text-emerald-300 font-medium">({yesDecimalOdds})</span>
          </div>
        </div>
        
        {/* No Price - only if not showYesOnly */}
        {!showYesOnly && (
          <div className="flex-1 bg-rose-100 dark:bg-rose-900/30 rounded-lg p-2 text-center">
            <p className="text-[10px] text-rose-700 dark:text-rose-300 uppercase tracking-wide font-medium">No</p>
            <p className="text-xl font-bold text-rose-600 dark:text-rose-400" data-testid={`badge-no-${contract.ticker}`}>
              {noPercent}%
            </p>
            <div className="flex justify-center gap-2 text-sm">
              <span className="text-rose-600 dark:text-rose-400">${contract.noPrice.toFixed(2)}</span>
              <span className="text-rose-700 dark:text-rose-300 font-medium">({noDecimalOdds})</span>
            </div>
          </div>
        )}
        
        {/* Change indicator */}
        <div className="text-center min-w-[50px]">
          {change !== null && changeFromStart !== null ? (
            <>
              <p className={`text-sm font-semibold ${change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`} data-testid={`text-change-${contract.ticker}`}>
                {change >= 0 ? "+" : ""}{changeFromStart}%
              </p>
              <Badge className="bg-rose-500 hover:bg-rose-500 text-white text-[10px] px-1.5 py-0">
                Alert
              </Badge>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </div>
      </div>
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
    ? "bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white" 
    : "bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white";
  
  const cardBorder = market.source === "polymarket"
    ? "border-l-4 border-l-violet-500"
    : "border-l-4 border-l-emerald-500";

  const sourceUrl = market.sourceUrl || (market as any).kalshiUrl;

  return (
    <Card className={`overflow-hidden ${cardBorder}`} data-testid={`card-market-${market.eventTicker}`}>
      <CardHeader className="py-3 px-4 border-b border-border">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <Badge className={`text-xs ${sourceColor}`} data-testid={`badge-source-${market.eventTicker}`}>
                {market.source === "polymarket" ? "Polymarket" : "Kalshi"}
              </Badge>
              {market.category && (
                <Badge className="text-xs bg-gradient-to-r from-pink-500 to-rose-500 text-white border-0">
                  {market.category}
                </Badge>
              )}
              {market.alertThreshold && (
                <Badge variant="outline" className="text-xs">
                  {market.alertThreshold}% alert
                </Badge>
              )}
            </div>
            <h3 className="font-semibold text-base" data-testid={`text-market-title-${market.eventTicker}`}>
              {market.customName || market.title}
            </h3>
            {market.lastPolledAt && (
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Updated {formatDistanceToNow(new Date(market.lastPolledAt), { addSuffix: true })}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => refreshMutation.mutate()}
              disabled={isRefreshing}
              data-testid={`button-refresh-${market.eventTicker}`}
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => window.open(sourceUrl, "_blank")}
              data-testid={`button-open-source-${market.eventTicker}`}
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => deleteMarketMutation.mutate()}
              disabled={deleteMarketMutation.isPending}
              data-testid={`button-delete-market-${market.eventTicker}`}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3">
        <div className="space-y-2">
          {market.contracts.length > 0 ? (
            market.contracts.map((contract) => (
              <ContractRow key={contract.id} contract={contract} showYesOnly={market.showYesOnly ?? false} />
            ))
          ) : (
            <p className="text-center py-4 text-sm text-muted-foreground">
              No contracts yet. Data will appear after next poll.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
