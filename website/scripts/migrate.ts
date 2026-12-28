import "./env";
import { asSystem, closeDb } from "../src/lib/db";

await asSystem((tx) => tx.query("select 1"));
console.log("Database is migrated and seeded.");
await closeDb();
