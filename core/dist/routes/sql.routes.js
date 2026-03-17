"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const sql_service_1 = require("../services/sql.service");
const router = (0, express_1.Router)();
router.post('/execute', (req, res) => {
    const { query } = req.body;
    if (!query) {
        return res.status(400).json({ error: 'Query is required' });
    }
    const result = sql_service_1.sqlService.executeQuery(query);
    res.json(result);
});
router.get('/schema', (req, res) => {
    const schema = sql_service_1.sqlService.getSchema();
    res.json(schema);
});
exports.default = router;
