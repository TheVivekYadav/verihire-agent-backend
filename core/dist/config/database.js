"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.driver = exports.closeDriver = exports.getSession = exports.initDriver = void 0;
const neo4j_driver_1 = __importDefault(require("neo4j-driver"));
let driver = null;
exports.driver = driver;
const initDriver = () => {
    if (!driver) {
        exports.driver = driver = neo4j_driver_1.default.driver(process.env.NEO4J_URI || 'bolt://localhost:7687', neo4j_driver_1.default.auth.basic(process.env.NEO4J_USERNAME || 'neo4j', process.env.NEO4J_PASSWORD || 'password'));
        console.log('✓ Neo4j driver initialized');
    }
    return driver;
};
exports.initDriver = initDriver;
const getSession = () => {
    if (!driver) {
        (0, exports.initDriver)();
    }
    return driver.session();
};
exports.getSession = getSession;
const closeDriver = async () => {
    if (driver) {
        await driver.close();
        exports.driver = driver = null;
        console.log('✓ Neo4j driver closed');
    }
};
exports.closeDriver = closeDriver;
