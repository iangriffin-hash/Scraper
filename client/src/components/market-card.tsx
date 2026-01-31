import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp, ExternalLink, Trash2, TrendingUp, TrendingDown, Minus, Clock } from "lucide-react";
import type { MarketWithContracts, Contract } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface MarketCardProps {
  market: MarketWithContracts;
}

function PriceDisplay({ contract, showYesOnly }: { contract: Contract; showYesOnly: boolean }) {
  const yesPercent = Math.round(contract.yesPrice * 100);
  const noPercent = Math.round(contract.noPrice * 100);
  const yesDecimal = contract.yesPrice.toFixed(2);
  const noDecimal = contract.noPrice.toFixed(2);
  const previousProbability = contract.previousYesPrice ? Math.round(contract.previousYesPrice * 100) : null;
  const change = previousProbability !== null ? yesPercent - previousProbability : 0;
  
  let changeIcon = <Minus className="h-3 w-3" />;
  let changeColor = "text-muted-foreground";
  
  if (change > 0) {
    changeIcon = <TrendingUp className="h-3 w-3" />;
    changeColor = "text-chart-2";
  } else if (change < 0) {
    changeIcon = <TrendingDown className="h-3 w-3" />;
    changeColor = "text-destructive";
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <Badge 
          variant="secondary" 
          className="font-mono text-sm px-2 py-1 bg-chart-2/20 text-chart-2"
          data-testid={`badge-yes-${contract.ticker}`}
        >
          Yes: {yesPercent}% (${yesDecimal})
        </Badge>
        {!showYesOnly && (
          <Badge 
            variant="secondary" 
            className="font-mono text-sm px-2 py-1 bg-destructive/20 text-destructive"
            data-testid={`badge-no-${contract.ticker}`}
          >
            No: {noPercent}% (${noDecimal})
          </Badge>
        )}
      </div>
      {previousProbability !== null && change !== 0 && (
        <span className={`flex items-center gap-1 text-xs ${changeColor}`} data-testid={`text-change-${contract.ticker}`}>
          {changeIcon}
          {change > 0 ? "+" : ""}{change}%
        </span>
      )}
    </div>
  );
}

function ContractRow({ contract, showYesOnly }: { contract: Contract; showYesOnly: boolean }) {
  return (
    <div 
      className="flex items-center justify-between py-3 px-4 bg-background rounded-md border border-card-border"
      data-testid={`row-contract-${contract.ticker}`}
    >
      <div className="flex-1 min-w-0 mr-4">
        <p className="font-medium truncate" data-testid={`text-contract-title-${contract.ticker}`}>
          {contract.title}
        </p>
        {contract.subtitle && (
          <p className="text-sm text-muted-foreground truncate">
            {contract.subtitle}
          </p>
        )}
        <p className="text-xs font-mono text-muted-foreground mt-1">
          {contract.ticker}
        </p>
      </div>
      <div className="flex items-center gap-4">
        <div className="text-right">
          <PriceDisplay contract={contract} showYesOnly={showYesOnly} />
          {contract.volume !== null && contract.volume > 0 && (
            <p className="text-xs text-muted-foreground mt-1">
              Vol: {contract.volume.toLocaleString()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function MarketCard({ market }: MarketCardProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [showYesOnly, setShowYesOnly] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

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

  const statusColor = market.status === "active" 
    ? "bg-chart-2/20 text-chart-2" 
    : "bg-muted text-muted-foreground";

  const sourceColor = market.source === "polymarket" 
    ? "bg-purple-500/20 text-purple-600 dark:text-purple-400" 
    : "bg-blue-500/20 text-blue-600 dark:text-blue-400";

  const sourceUrl = market.sourceUrl || (market as any).kalshiUrl;

  return (
    <Card data-testid={`card-market-${market.eventTicker}`}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge className={`text-xs ${sourceColor}`} data-testid={`badge-source-${market.eventTicker}`}>
                  {market.source === "polymarket" ? "Polymarket" : "Kalshi"}
                </Badge>
                <Badge variant="outline" className="font-mono text-xs">
                  {market.eventTicker}
                </Badge>
                <Badge className={`text-xs ${statusColor}`}>
                  {market.status}
                </Badge>
                {market.category && (
                  <Badge variant="secondary" className="text-xs">
                    {market.category}
                  </Badge>
                )}
                {market.alertThreshold && (
                  <Badge variant="outline" className="text-xs">
                    Alert: {market.alertThreshold}%
                  </Badge>
                )}
              </div>
              <CardTitle className="text-lg leading-tight" data-testid={`text-market-title-${market.eventTicker}`}>
                {market.customName || market.title}
              </CardTitle>
              {market.customName && (
                <p className="text-sm text-muted-foreground">{market.title}</p>
              )}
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
                onClick={() => window.open(sourceUrl, "_blank")}
                data-testid={`button-open-source-${market.eventTicker}`}
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => deleteMarketMutation.mutate()}
                disabled={deleteMarketMutation.isPending}
                data-testid={`button-delete-market-${market.eventTicker}`}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
              <CollapsibleTrigger asChild>
                <Button size="icon" variant="ghost" data-testid={`button-toggle-contracts-${market.eventTicker}`}>
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="flex items-center justify-between mb-3 gap-4">
              <p className="text-sm text-muted-foreground">
                {market.contracts.length} contract{market.contracts.length !== 1 ? "s" : ""}
              </p>
              <div className="flex items-center gap-2">
                <Switch
                  id={`yes-only-${market.id}`}
                  checked={showYesOnly}
                  onCheckedChange={setShowYesOnly}
                  data-testid={`switch-yes-only-${market.eventTicker}`}
                />
                <Label htmlFor={`yes-only-${market.id}`} className="text-sm text-muted-foreground cursor-pointer">
                  Yes only
                </Label>
              </div>
            </div>
            <div className="space-y-2">
              {market.contracts.length > 0 ? (
                market.contracts.map((contract) => (
                  <ContractRow key={contract.id} contract={contract} showYesOnly={showYesOnly} />
                ))
              ) : (
                <div className="text-center py-6 text-muted-foreground">
                  <p>No contracts found for this market.</p>
                  <p className="text-sm">Contracts will appear after the next poll.</p>
                </div>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
