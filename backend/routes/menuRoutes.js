const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authMiddleware } = require('../middleware/auth');

// جلب جميع الأقسام
router.get('/categories', async (req, res) => {
    try {
        const categories = await db.all(
            `SELECT * FROM menu_categories 
             WHERE restaurant_id = 1 AND is_active = 1 
             ORDER BY sort_order ASC`
        );
        res.json(categories);
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الأقسام' });
    }
});

// جلب عناصر القائمة
router.get('/items', async (req, res) => {
    try {
        const { category, search } = req.query;
        let query = `
            SELECT mi.*, mc.name_ar as category_name 
            FROM menu_items mi
            JOIN menu_categories mc ON mi.category_id = mc.id
            WHERE mi.is_available = 1 AND mc.is_active = 1
        `;
        const params = [];

        if (category) {
            query += ' AND mi.category_id = ?';
            params.push(category);
        }

        if (search) {
            query += ' AND (mi.name_ar LIKE ? OR mi.name_en LIKE ? OR mi.description_ar LIKE ?)';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm);
        }

        query += ' ORDER BY mc.sort_order, mi.sort_order';

        const items = await db.all(query, params);
        res.json(items);
    } catch (error) {
        console.error('Error fetching menu items:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب عناصر القائمة' });
    }
});

// جلب عناصر الأكثر مبيعاً
router.get('/best-sellers', async (req, res) => {
    try {
        const items = await db.all(
            `SELECT * FROM menu_items 
             WHERE is_available = 1 AND is_best_seller = 1 
             ORDER BY sort_order LIMIT 10`
        );
        res.json(items);
    } catch (error) {
        console.error('Error fetching best sellers:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الأكثر مبيعاً' });
    }
});

// جلب تفاصيل عنصر معين
router.get('/items/:id', async (req, res) => {
    try {
        const item = await db.get(
            `SELECT mi.*, mc.name_ar as category_name 
             FROM menu_items mi
             JOIN menu_categories mc ON mi.category_id = mc.id
             WHERE mi.id = ?`,
            [req.params.id]
        );

        if (!item) {
            return res.status(404).json({ error: 'العنصر غير موجود' });
        }

        res.json(item);
    } catch (error) {
        console.error('Error fetching item:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب العنصر' });
    }
});

module.exports = router;