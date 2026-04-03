require("dotenv").config();
const { MongoClient } = require("mongodb");
const { createClient } = require("@clickhouse/client");

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "orchestrix_catalog";

// Initialize ClickHouse Client
const clickhouse = createClient({
  url: process.env.CLICKHOUSE_URL || "http://localhost:8123",
  username: process.env.CLICKHOUSE_USER || "analytics_admin",
  password: process.env.CLICKHOUSE_PASSWORD || "analytics_password",
  database: process.env.CLICKHOUSE_DB || "analytics_db",
});

// Helper to format JS Dates to ClickHouse DateTime ('YYYY-MM-DD HH:mm:ss')
function toClickHouseDate(date) {
  if (!date) return new Date().toISOString().replace("T", " ").substring(0, 19);
  return new Date(date).toISOString().replace("T", " ").substring(0, 19);
}

async function backfill() {
  let mongoClient;

  try {
    console.log("⏳ Connecting to databases...");
    console.log(`📡 MongoDB URI: ${MONGODB_URI}`);
    console.log(`📡 Database: ${DB_NAME}`);
    
    mongoClient = await MongoClient.connect(MONGODB_URI);
    const db = mongoClient.db(DB_NAME);
    const productsCollection = db.collection("products");

    // 1. Fetch all products from MongoDB
    const products = await productsCollection.find({}).toArray();
    console.log(`📦 Found ${products.length} products in MongoDB.`);

    if (products.length === 0) {
      console.log("No products to sync. Exiting.");
      return;
    }

    // 2. Map MongoDB documents to ClickHouse schema
    const clickhouseData = products.map((p) => ({
      product_id: p._id.toString(),
      name: p.name,
      brand: p.brand || "Unknown",
      category: p.category || "Unknown",
      price: p.price || 0,
      updated_at: toClickHouseDate(p.updatedAt || p.createdAt),
    }));

    // 3. Bulk Insert into ClickHouse
    console.log("🚀 Inserting into ClickHouse dim_products...");
    await clickhouse.insert({
      table: "dim_products",
      values: clickhouseData,
      format: "JSONEachRow",
    });

    console.log(`✅ Successfully backfilled ${products.length} products to Analytics!`);

  } catch (error) {
    console.error("❌ Backfill failed:", error);
  } finally {
    // 4. Graceful cleanup
    if (mongoClient) await mongoClient.close();
    await clickhouse.close();
    console.log("🔌 Connections closed.");
  }
}

backfill();