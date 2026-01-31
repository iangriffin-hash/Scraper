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

function ContractRow({ contract, showYesOnly, index }: { contract: Contract; showYesOnly: boolean; index: number }) {
  const yesPercent = (contract.yesPrice * 100).toFixed(0);
  const noPercent = (contract.noPrice * 100).toFixed(0);
  const yesOdds = contract.yesPrice > 0 ? (1 / contract.yesPrice).toFixed(2) : "—";
  const noOdds = contract.noPrice > 0 ? (1 / contract.noPrice).toFixed(2) : "—";
  
  const yesNum = parseFloat(yesPercent);
  const yesBg = yesNum >= 70 
    ? "bg-emerald-100 dark:bg-emerald-900/50" 
    : yesNum >= 40 
    ? "bg-amber-50 dark:bg-amber-900/30" 
    : "bg-slate-50 dark:bg-slate-800/50";

  return (
    <tr 
      className={`border-b border-border/30 last:border-b-0 ${index % 2 === 0 ? "bg-background" : "bg-muted/20"}`}
      data-testid={`row-contract-${contract.ticker}`}
    >
      <td className="py-2 px-3 text-sm font-medium" data-testid={`text-contract-title-${contract.ticker}`}>
        {contract.title}
      </td>
      <td className="py-2 px-3 text-right" data-testid={`badge-yes-${contract.ticker}`}>
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${yesBg}`}>
          <span className="text-emerald-700 dark:text-emerald-300 font-bold text-sm">{yesPercent}%</span>
          <span className="text-emerald-600/70 dark:text-emerald-400/70 text-xs">{yesOdds}</span>
        </span>
      </td>
      {!showYesOnly && (
        <td className="py-2 px-3 text-right" data-testid={`badge-no-${contract.ticker}`}>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-900/30">
            <span className="text-rose-700 dark:text-rose-300 font-bold text-sm">{noPercent}%</span>
            <span className="text-rose-600/70 dark:text-rose-400/70 text-xs">{noOdds}</span>
          </span>
        </td>
      )}
    </tr>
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
  
  const headerGradient = isPolymarket 
    ? "bg-gradient-to-r from-violet-500/10 to-purple-500/10 dark:from-violet-500/20 dark:to-purple-500/20"
    : "bg-gradient-to-r from-emerald-500/10 to-teal-500/10 dark:from-emerald-500/20 dark:to-teal-500/20";
  
  const borderColor = isPolymarket ? "border-l-violet-500" : "border-l-emerald-500";

  return (
    <Card className={`overflow-hidden border-l-3 ${borderColor}`} data-testid={`card-market-${market.eventTicker}`}>
      <CardHeader className={`py-2.5 px-3 border-b ${headerGradient}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Badge 
              className={`text-[10px] px-1.5 py-0 shrink-0 border-0 ${isPolymarket ? "bg-violet-500 text-white" : "bg-emerald-500 text-white"}`}
              data-testid={`badge-source-${market.eventTicker}`}
            >
              {isPolymarket ? "PM" : "K"}
            </Badge>
            <span className="font-semibold text-sm truncate" data-testid={`text-market-title-${market.eventTicker}`}>
              {market.customName || market.title}
            </span>
          </div>
          <div className="flex items-center">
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
      </CardHeader>
      <CardContent className="p-0">
        {market.contracts.length > 0 ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/40 text-xs text-muted-foreground border-b">
                <th className="py-2 px-3 text-left font-semibold">Selection</th>
                <th className="py-2 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">Yes</th>
                {!market.showYesOnly && <th className="py-2 px-3 text-right font-semibold text-rose-600 dark:text-rose-400">No</th>}
              </tr>
            </thead>
            <tbody>
              {market.contracts.map((contract, index) => (
                <ContractRow key={contract.id} contract={contract} showYesOnly={market.showYesOnly ?? false} index={index} />
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-center py-4 text-xs text-muted-foreground">
            No contracts yet
          </p>
        )}
      </CardContent>
    </Card>
  );
}
