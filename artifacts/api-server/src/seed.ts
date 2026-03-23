import { db } from "@workspace/db";
import { iptvProductsTable, gameProductsTable } from "@workspace/db/schema";

async function seed() {
  console.log("Seeding database...");

  await db.insert(iptvProductsTable).values([
    { id: "iptv-1month", name: "IPTV 1 Mois", duration: "1month", price: "1200.00", isActive: true },
    { id: "iptv-3month", name: "IPTV 3 Mois", duration: "3months", price: "3200.00", isActive: true },
    { id: "iptv-1year", name: "IPTV 1 An", duration: "12months", price: "9000.00", isActive: true },
  ]).onConflictDoNothing();

  await db.insert(gameProductsTable).values([
    { id: "ff-100", game: "freefire", name: "100 Diamants FF", description: "100 Diamants Free Fire", price: "500.00", isActive: true },
    { id: "ff-310", game: "freefire", name: "310 Diamants FF", description: "310 Diamants Free Fire + 31 bonus", price: "1400.00", isActive: true },
    { id: "ff-520", game: "freefire", name: "520 Diamants FF", description: "520 Diamants Free Fire + 52 bonus", price: "2200.00", isActive: true },
    { id: "pubg-60", game: "pubg", name: "60 UC PUBG", description: "60 Unknown Cash PUBG Mobile", price: "400.00", isActive: true },
    { id: "pubg-325", game: "pubg", name: "325 UC PUBG", description: "325 Unknown Cash PUBG Mobile", price: "1800.00", isActive: true },
    { id: "pubg-660", game: "pubg", name: "660 UC PUBG", description: "660 Unknown Cash PUBG Mobile", price: "3500.00", isActive: true },
    { id: "steam-1000", game: "steam", name: "Steam 1000 DA", description: "Carte cadeau Steam 1000 Dinars", price: "1200.00", isActive: true },
    { id: "steam-2000", game: "steam", name: "Steam 2000 DA", description: "Carte cadeau Steam 2000 Dinars", price: "2300.00", isActive: true },
  ]).onConflictDoNothing();

  console.log("Seeding complete!");
  process.exit(0);
}

seed().catch((e) => { console.error(e); process.exit(1); });
