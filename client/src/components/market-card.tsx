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
    <tr className="border-b border-border/40 last:border-b-0 hover:bg-muted/20" data-testid={`row-contract-${contract.ticker}`}>
      <td className="py-1.5 px-2 text-sm" data-testid={`text-contract-title-${contract.ticker}`}>
        {contract.title}
      </td>
      <td className="py-1.5 px-2 text-right font-mono" data-testid={`badge-yes-${contract.ticker}`}>
        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{yesPercent}%</span>
        <span className="text-muted-foreground text-xs ml-1">({yesOdds})</span>
      </td>
      {!showYesOnly && (
        <td className="py-1.5 px-2 text-right font-mono" data-testid={`badge-no-${contract.ticker}`}>
          <span className="text-rose-600 dark:text-rose-400 font-semibold">{noPercent}%</span>
          <span className="text-muted-foreground text-xs ml-1">({noOdds})</span>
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

  return (
    <Card className="overflow-hidden" data-testid={`card-market-${market.eventTicker}`}>
      <CardHeader className="py-2 px-3 bg-muted/40 border-b">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Badge 
              variant="outline" 
              className={`text-[10px] px-1.5 py-0 shrink-0 ${isPolymarket ? "border-violet-400 text-violet-600 dark:text-violet-400" : "border-emerald-400 text-emerald-600 dark:text-emerald-400"}`}
              data-testid={`badge-source-${market.eventTicker}`}
            >
              {isPolymarket ? "PM" : "K"}
            </Badge>
            <span className="font-medium text-sm truncate" data-testid={`text-market-title-${market.eventTicker}`}>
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
              <tr className="bg-muted/20 text-xs text-muted-foreground">
                <th className="py-1.5 px-2 text-left font-medium">Selection</th>
                <th className="py-1.5 px-2 text-right font-medium w-24">Yes</th>
                {!market.showYesOnly && <th className="py-1.5 px-2 text-right font-medium w-24">No</th>}
              </tr>
            </thead>
            <tbody>
              {market.contracts.map((contract) => (
                <ContractRow key={contract.id} contract={contract} showYesOnly={market.showYesOnly ?? false} />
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
