"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sqlService = exports.SqlService = void 0;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
class SqlService {
    constructor() {
        // Create an in-memory database
        this.db = new better_sqlite3_1.default(':memory:');
        this.seedDatabase();
    }
    seedDatabase() {
        try {
            // Create Employees table
            this.db.exec(`
                CREATE TABLE Departments (
                    id INTEGER PRIMARY KEY,
                    name TEXT NOT NULL
                );

                CREATE TABLE Employees (
                    id INTEGER PRIMARY KEY,
                    name TEXT NOT NULL,
                    salary DECIMAL(10, 2),
                    department_id INTEGER,
                    FOREIGN KEY (department_id) REFERENCES Departments(id)
                );

                INSERT INTO Departments (id, name) VALUES (1, 'Engineering'), (2, 'HR'), (3, 'Sales');

                INSERT INTO Employees (id, name, salary, department_id) VALUES 
                (1, 'Alice', 90000, 1),
                (2, 'Bob', 80000, 1),
                (3, 'Charlie', 75000, 2),
                (4, 'David', 95000, 1),
                (5, 'Eve', 70000, 3);
            `);
            console.log('[SQL Service] Database seeded successfully');
        }
        catch (error) {
            console.error('[SQL Service] Error seeding database:', error);
        }
    }
    executeQuery(query) {
        // 1. Guardrails: Prevent destructive commands
        const forbiddenPattern = /\b(DROP|DELETE|UPDATE|INSERT|ALTER|TRUNCATE|GRANT|REVOKE|REPLACE|CREATE)\b/i;
        if (forbiddenPattern.test(query)) {
            return { success: false, error: 'Operation not allowed. Read-only access.' };
        }
        try {
            // 2. Execution with timeout (simulated by better-sqlite3's synchronous nature, 
            // but we can wrap in a Promise with race if needed for strict timeout. 
            // better-sqlite3 is fast enough for small in-memory DBs usually).
            // For strict timeout, we might need a separate process or worker, but for this demo:
            const stmt = this.db.prepare(query);
            // 3. Row Limit
            const results = stmt.all();
            if (results.length > 50) {
                return { success: true, data: results.slice(0, 50), error: 'Result truncated to 50 rows.' };
            }
            return { success: true, data: results };
        }
        catch (error) {
            return { success: false, error: error.message };
        }
    }
    getSchema() {
        // Return schema info for the frontend
        const tables = this.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
        const schema = {};
        for (const table of tables) {
            const columns = this.db.prepare(`PRAGMA table_info(${table.name})`).all();
            schema[table.name] = columns;
        }
        return schema;
    }
}
exports.SqlService = SqlService;
exports.sqlService = new SqlService();
