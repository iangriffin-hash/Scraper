const KALSHI_API_BASE = "https://api.elections.kalshi.com/trade-api/v2";

interface KalshiEvent {
  event_ticker: string;
  series_ticker: string;
  title: string;
  category: string;
  mutually_exclusive: boolean;
}

interface KalshiMarket {
  ticker: string;
  event_ticker: string;
  market_type: string;
  title: string;
  subtitle?: string;
  yes_sub_title?: string;
  no_sub_title?: string;
  yes_bid: number;
  yes_ask: number;
  no_bid: number;
  no_ask: number;
  last_price: number;
  previous_price: number;
  volume: number;
  volume_24h: number;
  open_interest: number;
  status: string;
}

interface KalshiEventResponse {
  event: KalshiEvent;
  markets: KalshiMarket[];
}

interface KalshiMarketsResponse {
  markets: KalshiMarket[];
  cursor?: string;
}

export interface EventData {
  eventTicker: string;
  title: string;
  category: string;
  contracts: ContractData[];
}

export interface ContractData {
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
          "User-Agent": "KalshiMonitor/1.0",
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

function decodeHtmlEntities(text: string | undefined): string | undefined {
  if (!text) return text;
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function fetchEventData(eventTicker: string): Promise<EventData | null> {
  try {
    const response = await fetchWithRetry(`${KALSHI_API_BASE}/events/${eventTicker}`);
    const data: KalshiEventResponse = await response.json();
    
    const event = data.event;
    const markets = data.markets || [];
    
    // Filter out markets with no real probability (yes_bid is 0 and no meaningful last_price)
    const validMarkets = markets.filter((market) => {
      return market.yes_bid > 0 || (market.last_price > 0 && market.volume > 0);
    });
    
    // Sort by yes_bid descending to match Kalshi's display (highest probability first)
    validMarkets.sort((a, b) => (b.yes_bid || b.last_price) - (a.yes_bid || a.last_price));
    
    return {
      eventTicker: event.event_ticker,
      title: event.title,
      category: event.category,
      contracts: validMarkets.map((market) => {
        // Use actual bid prices from the API - these are independent and don't add to 100%
        const yesPrice = market.yes_bid > 0 ? market.yes_bid / 100 : market.last_price / 100;
        const noPrice = market.no_bid > 0 ? market.no_bid / 100 : (100 - market.last_price) / 100;
        // Use yes_sub_title for selection name (e.g., "JD Vance"), fallback to subtitle or title
        const selectionName = market.yes_sub_title || decodeHtmlEntities(market.subtitle) || decodeHtmlEntities(market.title) || market.title;
        return {
          ticker: market.ticker,
          title: selectionName,
          subtitle: decodeHtmlEntities(market.subtitle),
          yesPrice: yesPrice,
          noPrice: noPrice,
          volume: market.volume || market.volume_24h || 0,
          openInterest: market.open_interest || 0,
          status: market.status || "active",
        };
      }),
    };
  } catch (error) {
    console.error(`Failed to fetch event ${eventTicker}:`, error);
    return null;
  }
}

export async function fetchMarketsByEvent(eventTicker: string): Promise<ContractData[]> {
  try {
    const response = await fetchWithRetry(
      `${KALSHI_API_BASE}/markets?event_ticker=${eventTicker}&limit=100`
    );
    const data: KalshiMarketsResponse = await response.json();
    
    // Filter out markets with no real probability
    const validMarkets = (data.markets || []).filter((market) => {
      return market.yes_bid > 0 || (market.last_price > 0 && market.volume > 0);
    });
    
    // Sort by yes_bid descending to match Kalshi's display (highest probability first)
    validMarkets.sort((a, b) => (b.yes_bid || b.last_price) - (a.yes_bid || a.last_price));
    
    return validMarkets.map((market) => {
      // Use actual bid prices from the API - these are independent and don't add to 100%
      const yesPrice = market.yes_bid > 0 ? market.yes_bid / 100 : market.last_price / 100;
      const noPrice = market.no_bid > 0 ? market.no_bid / 100 : (100 - market.last_price) / 100;
      // Use yes_sub_title for selection name (e.g., "JD Vance"), fallback to subtitle or title
      const selectionName = market.yes_sub_title || decodeHtmlEntities(market.subtitle) || decodeHtmlEntities(market.title) || market.title;
      return {
        ticker: market.ticker,
        title: selectionName,
        subtitle: decodeHtmlEntities(market.subtitle),
        yesPrice: yesPrice,
        noPrice: noPrice,
        volume: market.volume || market.volume_24h || 0,
        openInterest: market.open_interest || 0,
        status: market.status || "active",
      };
    });
  } catch (error) {
    console.error(`Failed to fetch markets for event ${eventTicker}:`, error);
    return [];
  }
}

export async function validateEventTicker(eventTicker: string): Promise<boolean> {
  try {
    const response = await fetch(`${KALSHI_API_BASE}/events/${eventTicker}`, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "KalshiMonitor/1.0",
      },
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function extractKalshiTicker(url: string): string | null {
  // For URLs like: kalshi.com/markets/kxgramsoty/grammy-for-song-of-the-year/kxgramsoty-68
  // The event ticker is the last path segment (kxgramsoty-68)
  const fullPathPattern = /kalshi\.com\/markets\/[^/]+\/[^/]+\/([A-Za-z0-9_-]+)/i;
  const fullMatch = url.match(fullPathPattern);
  if (fullMatch) {
    return fullMatch[1];
  }
  
  // For simpler URLs like: kalshi.com/markets/KXBTC or kalshi.com/events/KXBTC
  const patterns = [
    /kalshi\.com\/markets\/([A-Za-z0-9_-]+)(?:\/|$)/i,
    /kalshi\.com\/events\/([A-Za-z0-9_-]+)(?:\/|$)/i,
    /kalshi\.com\/trade\/([A-Za-z0-9_-]+)(?:\/|$)/i,
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) {
      return match[1];
    }
  }
  
  // Raw ticker input (no URL)
  if (!url.includes("/") && !url.includes(" ") && /^[A-Za-z0-9_-]+$/.test(url)) {
    return url;
  }
  
  return null;
}
