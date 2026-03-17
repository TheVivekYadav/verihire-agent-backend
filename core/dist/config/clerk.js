"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateClerkConfig = exports.getClerkClient = void 0;
const clerk_sdk_node_1 = require("@clerk/clerk-sdk-node");
const getClerkClient = () => {
    const apiKey = process.env.CLERK_SECRET_KEY;
    if (!apiKey) {
        throw new Error('CLERK_SECRET_KEY is not defined');
    }
    return clerk_sdk_node_1.clerkClient;
};
exports.getClerkClient = getClerkClient;
const validateClerkConfig = () => {
    if (!process.env.CLERK_SECRET_KEY) {
        throw new Error('CLERK_SECRET_KEY is not defined');
    }
    console.log('✓ Clerk configuration validated');
};
exports.validateClerkConfig = validateClerkConfig;
