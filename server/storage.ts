import { db } from "./db";
import { eq, desc } from "drizzle-orm";
import {
  markets,
  contracts,
  probabilityHistory,
  alerts,
  settings,
  type Market,
  type InsertMarket,
  type Contract,
  type InsertContract,
  type ProbabilityHistory,
  type InsertProbabilityHistory,
  type Alert,
  type InsertAlert,
  type Settings,
  type InsertSettings,
  type MarketWithContracts,
} from "@shared/schema";

export interface IStorage {
  getMarkets(): Promise<MarketWithContracts[]>;
  getMarket(id: string): Promise<Market | undefined>;
  getMarketByTicker(eventTicker: string): Promise<Market | undefined>;
  createMarket(market: InsertMarket): Promise<Market>;
  updateMarket(id: string, data: Partial<InsertMarket>): Promise<Market | undefined>;
  deleteMarket(id: string): Promise<void>;
  
  getContracts(marketId: string): Promise<Contract[]>;
  getContract(id: string): Promise<Contract | undefined>;
  getContractByTicker(ticker: string): Promise<Contract | undefined>;
  createContract(contract: InsertContract): Promise<Contract>;
  updateContract(id: string, data: Partial<InsertContract>): Promise<Contract | undefined>;
  deleteContractsByMarket(marketId: string): Promise<void>;
  deleteContract(id: string): Promise<void>;
  deleteContractByTicker(ticker: string): Promise<void>;
  
  addProbabilityHistory(history: InsertProbabilityHistory): Promise<ProbabilityHistory>;
  getProbabilityHistory(contractId: string, limit?: number): Promise<ProbabilityHistory[]>;
  
  getAlerts(limit?: number): Promise<Alert[]>;
  createAlert(alert: InsertAlert): Promise<Alert>;
  
  getSettings(): Promise<Settings | undefined>;
  createSettings(settingsData: InsertSettings): Promise<Settings>;
  updateSettings(id: string, data: Partial<InsertSettings>): Promise<Settings | undefined>;
}

export class DatabaseStorage implements IStorage {
  async getMarkets(): Promise<MarketWithContracts[]> {
    const allMarkets = await db.select().from(markets).orderBy(desc(markets.createdAt));
    const allContracts = await db.select().from(contracts);
    
    return allMarkets.map((market) => ({
      ...market,
      contracts: allContracts.filter((c) => c.marketId === market.id),
    }));
  }

  async getMarket(id: string): Promise<Market | undefined> {
    const [market] = await db.select().from(markets).where(eq(markets.id, id));
    return market;
  }

  async getMarketByTicker(eventTicker: string): Promise<Market | undefined> {
    const [market] = await db.select().from(markets).where(eq(markets.eventTicker, eventTicker));
    return market;
  }

  async createMarket(market: InsertMarket): Promise<Market> {
    const [newMarket] = await db.insert(markets).values(market).returning();
    return newMarket;
  }

  async updateMarket(id: string, data: Partial<InsertMarket>): Promise<Market | undefined> {
    const [updated] = await db.update(markets).set(data).where(eq(markets.id, id)).returning();
    return updated;
  }

  async deleteMarket(id: string): Promise<void> {
    await db.delete(markets).where(eq(markets.id, id));
  }

  async getContracts(marketId: string): Promise<Contract[]> {
    return await db.select().from(contracts).where(eq(contracts.marketId, marketId));
  }

  async getContract(id: string): Promise<Contract | undefined> {
    const [contract] = await db.select().from(contracts).where(eq(contracts.id, id));
    return contract;
  }

  async getContractByTicker(ticker: string): Promise<Contract | undefined> {
    const [contract] = await db.select().from(contracts).where(eq(contracts.ticker, ticker));
    return contract;
  }

  async createContract(contract: InsertContract): Promise<Contract> {
    const [newContract] = await db.insert(contracts).values(contract).returning();
    return newContract;
  }

  async updateContract(id: string, data: Partial<InsertContract>): Promise<Contract | undefined> {
    const [updated] = await db.update(contracts).set(data).where(eq(contracts.id, id)).returning();
    return updated;
  }

  async deleteContractsByMarket(marketId: string): Promise<void> {
    await db.delete(contracts).where(eq(contracts.marketId, marketId));
  }

  async deleteContract(id: string): Promise<void> {
    await db.delete(contracts).where(eq(contracts.id, id));
  }

  async deleteContractByTicker(ticker: string): Promise<void> {
    await db.delete(contracts).where(eq(contracts.ticker, ticker));
  }

  async addProbabilityHistory(history: InsertProbabilityHistory): Promise<ProbabilityHistory> {
    const [newHistory] = await db.insert(probabilityHistory).values(history).returning();
    return newHistory;
  }

  async getProbabilityHistory(contractId: string, limit = 100): Promise<ProbabilityHistory[]> {
    return await db
      .select()
      .from(probabilityHistory)
      .where(eq(probabilityHistory.contractId, contractId))
      .orderBy(desc(probabilityHistory.recordedAt))
      .limit(limit);
  }

  async getAlerts(limit = 50): Promise<Alert[]> {
    return await db.select().from(alerts).orderBy(desc(alerts.createdAt)).limit(limit);
  }

  async createAlert(alert: InsertAlert): Promise<Alert> {
    const [newAlert] = await db.insert(alerts).values(alert).returning();
    return newAlert;
  }

  async getSettings(): Promise<Settings | undefined> {
    const [setting] = await db.select().from(settings).limit(1);
    return setting;
  }

  async createSettings(settingsData: InsertSettings): Promise<Settings> {
    const [newSettings] = await db.insert(settings).values(settingsData).returning();
    return newSettings;
  }

  async updateSettings(id: string, data: Partial<InsertSettings>): Promise<Settings | undefined> {
    const [updated] = await db.update(settings).set(data).where(eq(settings.id, id)).returning();
    return updated;
  }
}

export const storage = new DatabaseStorage();
