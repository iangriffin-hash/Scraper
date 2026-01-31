const POLYMARKET_API_BASE = "https://gamma-api.polymarket.com";

interface PolymarketMarket {
  id: string;
  question: string;
  conditionId: string;
  slug: string;
  resolutionSource: string;
  endDate: string;
  liquidity: string;
  startDate: string;
  volume: string;
  volume24hr: number;
  active: boolean;
  closed: boolean;
  archived: boolean;
  new: boolean;
  featured: boolean;
  restricted: boolean;
  groupItemTitle: string;
  groupItemThreshold: string;
  createdAt: string;
  updatedAt: string;
  competitive: number;
  enableOrderBook: boolean;
  acceptingOrders: boolean;
  acceptingOrderTimestamp: string;
  outcomes: string;
  outcomePrices: string;
  clobTokenIds: string;
  clearBookOnStart: boolean;
  spread: number;
  oneDayPriceChange: number;
  image: string;
  icon: string;
  description: string;
  events?: PolymarketEvent[];
}

interface PolymarketEvent {
  id: string;
  title: string;
  slug: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  startDate: string;
  endDate: string;
  image: string;
  icon: string;
  active: boolean;
  closed: boolean;
  archived: boolean;
  new: boolean;
  featured: boolean;
  restricted: boolean;
  liquidity: number;
  volume: number;
  volume24hr: number;
  markets?: PolymarketMarket[];
}

export interface PolymarketEventData {
  eventId: string;
  slug: string;
  title: string;
  category: string;
  contracts: PolymarketContractData[];
}

export interface PolymarketContractData {
  id: string;
  ticker: string;
  title: string;
  subtitle?: string;
  yesPrice: number;
  noPrice: number;
  volume: number;
  openInterest: number;
  status: string;
}

async function fetchWithRetry(url: string, retries = 3): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: {
          "Accept": "application/json",
          "User-Agent": "MarketMonitor/1.0",
        },
      });
      
      if (response.ok) {
        return response;
      }
      
      if (response.status === 429) {
        const delay = Math.pow(2, i) * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw new Error("Max retries exceeded");
}

export async function fetchPolymarketEvent(slugOrId: string): Promise<PolymarketEventData | null> {
  try {
    const response = await fetchWithRetry(`${POLYMARKET_API_BASE}/events?slug=${slugOrId}`);
    const events: PolymarketEvent[] = await response.json();
    
    if (!events || events.length === 0) {
      const idResponse = await fetchWithRetry(`${POLYMARKET_API_BASE}/events?id=${slugOrId}`);
      const idEvents: PolymarketEvent[] = await idResponse.json();
      if (!idEvents || idEvents.length === 0) {
        return null;
      }
      return transformEvent(idEvents[0]);
    }
    
    return transformEvent(events[0]);
  } catch (error) {
    console.error(`Failed to fetch Polymarket event ${slugOrId}:`, error);
    return null;
  }
}

export async function fetchPolymarketMarket(slugOrConditionId: string): Promise<PolymarketEventData | null> {
  try {
    const response = await fetchWithRetry(`${POLYMARKET_API_BASE}/markets?slug=${slugOrConditionId}`);
    const markets: PolymarketMarket[] = await response.json();
    
    if (!markets || markets.length === 0) {
      return null;
    }
    
    const market = markets[0];
    return transformMarketToEvent(market);
  } catch (error) {
    console.error(`Failed to fetch Polymarket market ${slugOrConditionId}:`, error);
    return null;
  }
}

function transformEvent(event: PolymarketEvent): PolymarketEventData {
  const contracts: PolymarketContractData[] = [];
  
  if (event.markets) {
    // Only include active markets that aren't closed
    const activeMarkets = event.markets.filter(m => m.active && !m.closed);
    for (const market of activeMarkets) {
      contracts.push(...parseMarketOutcomes(market));
    }
  }
  
  // Sort by yes price descending to match Polymarket's display (highest probability first)
  contracts.sort((a, b) => b.yesPrice - a.yesPrice);
  
  return {
    eventId: event.id,
    slug: event.slug,
    title: event.title,
    category: "Polymarket",
    contracts,
  };
}

function transformMarketToEvent(market: PolymarketMarket): PolymarketEventData {
  const contracts = parseMarketOutcomes(market);
  // Sort by yes price descending to match Polymarket's display (highest probability first)
  contracts.sort((a, b) => b.yesPrice - a.yesPrice);
  
  return {
    eventId: market.id,
    slug: market.slug,
    title: market.question,
    category: "Polymarket",
    contracts,
  };
}

function parseMarketOutcomes(market: PolymarketMarket): PolymarketContractData[] {
  const contracts: PolymarketContractData[] = [];
  
  try {
    const outcomes = JSON.parse(market.outcomes || "[]");
    const prices = JSON.parse(market.outcomePrices || "[]");
    const tokenIds = JSON.parse(market.clobTokenIds || "[]");
    
    if (outcomes.length === 2 && outcomes[0] === "Yes" && outcomes[1] === "No") {
      const yesPrice = parseFloat(prices[0]) || 0;
      const noPrice = parseFloat(prices[1]) || 0;
      
      contracts.push({
        id: market.id,
        ticker: `PM-${market.id}`,
        title: market.groupItemTitle || market.question,
        subtitle: market.description?.substring(0, 100),
        yesPrice,
        noPrice,
        volume: parseFloat(market.volume) || 0,
        openInterest: 0,
        status: market.closed ? "closed" : market.active ? "active" : "inactive",
      });
    } else {
      for (let i = 0; i < outcomes.length; i++) {
        const price = parseFloat(prices[i]) || 0;
        
        contracts.push({
          id: tokenIds[i] || `${market.id}-${i}`,
          ticker: `PM-${market.id}-${i}`,
          title: outcomes[i],
          subtitle: market.question,
          yesPrice: price,
          noPrice: 1 - price,
          volume: parseFloat(market.volume) || 0,
          openInterest: 0,
          status: market.closed ? "closed" : market.active ? "active" : "inactive",
        });
      }
    }
  } catch (e) {
    console.error("Failed to parse market outcomes:", e);
    
    contracts.push({
      id: market.id,
      ticker: `PM-${market.slug || market.id}`,
      title: market.question,
      yesPrice: 0.5,
      noPrice: 0.5,
      volume: parseFloat(market.volume) || 0,
      openInterest: 0,
      status: market.active ? "active" : "closed",
    });
  }
  
  return contracts;
}

export async function validatePolymarketSlug(slug: string): Promise<boolean> {
  try {
    const response = await fetch(`${POLYMARKET_API_BASE}/markets?slug=${slug}`, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "MarketMonitor/1.0",
      },
    });
    
    if (response.ok) {
      const markets: PolymarketMarket[] = await response.json();
      return markets && markets.length > 0;
    }
    
    const eventResponse = await fetch(`${POLYMARKET_API_BASE}/events?slug=${slug}`, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "MarketMonitor/1.0",
      },
    });
    
    if (eventResponse.ok) {
      const events: PolymarketEvent[] = await eventResponse.json();
      return events && events.length > 0;
    }
    
    return false;
  } catch {
    return false;
  }
}

export interface ExtractedPolymarketInfo {
  slug: string;
  type: "event" | "market";
}

export function extractPolymarketSlug(url: string): string | null {
  const info = extractPolymarketInfo(url);
  return info?.slug || null;
}

export function extractPolymarketInfo(url: string): ExtractedPolymarketInfo | null {
  const eventPattern = /polymarket\.com\/event\/([^/?#]+)/i;
  const eventMatch = url.match(eventPattern);
  if (eventMatch) {
    return { slug: eventMatch[1], type: "event" };
  }
  
  const marketPatterns = [
    /polymarket\.com\/markets\/([^/?#]+)/i,
    /polymarket\.com\/market\/([^/?#]+)/i,
  ];
  
  for (const pattern of marketPatterns) {
    const match = url.match(pattern);
    if (match) {
      return { slug: match[1], type: "market" };
    }
  }
  
  const cleanedInput = url.replace(/^https?:\/\/(www\.)?polymarket\.com\/?/i, "");
  if (cleanedInput && !cleanedInput.includes("/") && !cleanedInput.includes(" ")) {
    return { slug: cleanedInput, type: "event" as const };
  }
  
  return null;
}
