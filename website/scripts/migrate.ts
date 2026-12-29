import "./env";
import { closeDb, migrateNow } from "../src/lib/db";

await migrateNow();
console.log("Database is migrated and seeded.");
await closeDb();
