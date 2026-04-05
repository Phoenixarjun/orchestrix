require("dotenv").config();
const { MongoClient } = require("mongodb");
const { Pool } = require("pg");

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "orchestrix_catalog";
const COLLECTION = "products";

const ORDER_DB_HOST = process.env.ORDER_DB_HOST || "localhost";
const ORDER_DB_PORT = process.env.ORDER_DB_PORT || "5432";
const ORDER_DB_NAME = process.env.ORDER_DB_NAME || "order_db";
const ORDER_DB_USER = process.env.ORDER_DB_USER || "order_user";
const ORDER_DB_PASSWORD = process.env.ORDER_DB_PASSWORD || "order_password";

async function synchronize() {
  const mongoClient = new MongoClient(MONGODB_URI);
  const pgPool = new Pool({
    host: ORDER_DB_HOST,
    port: ORDER_DB_PORT,
    database: ORDER_DB_NAME,
    user: ORDER_DB_USER,
    password: ORDER_DB_PASSWORD,
  });

  try {
    console.log("🔌 Connecting to MongoDB...");
    await mongoClient.connect();
    console.log("✅ Connected to MongoDB");

    console.log("🔌 Connecting to PostgreSQL...");
    await pgPool.query("SELECT 1");
    console.log("✅ Connected to PostgreSQL");

    const db = mongoClient.db(DB_NAME);
    const collection = db.collection(COLLECTION);

    const products = await collection.find({}).toArray();
    const total = products.length;
    console.log(`\n📦 Found ${total} products in MongoDB\n`);

    const upsertQuery = `
      INSERT INTO product_references (product_id, name, price, in_stock)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (product_id) DO UPDATE SET
        name = EXCLUDED.name,
        price = EXCLUDED.price,
        in_stock = EXCLUDED.in_stock
    `;

    let synced = 0;
    let errors = 0;

    for (const product of products) {
      const productId = product._id.toHexString();
      const name = product.name;
      const price = product.price;
      const inStock = product.inStock;

      try {
        await pgPool.query(upsertQuery, [productId, name, price, inStock]);
        synced++;
        if (synced % 10 === 0 || synced === total) {
          console.log(`  Synced ${synced}/${total} products...`);
        }
      } catch (err) {
        errors++;
        console.error(`  ❌ Failed to sync product ${productId}: ${err.message}`);
      }
    }

    console.log(`\n✅ Synchronization complete`);
    console.log(`   Total products: ${total}`);
    console.log(`   Synced successfully: ${synced}`);
    console.log(`   Errors: ${errors}`);

  } finally {
    console.log("\n🔌 Closing connections...");
    await mongoClient.close();
    await pgPool.end();
    console.log("✅ All connections closed");
  }
}

synchronize().catch((err) => {
  console.error("❌ Synchronization failed:", err.message);
  process.exit(1);
});
