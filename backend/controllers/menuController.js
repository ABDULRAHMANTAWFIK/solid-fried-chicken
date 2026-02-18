const db = require('../config/database');
const logger = require('../utils/logger');

class MenuController {
    // ==================== الأقسام (للواجهة العامة) ====================

    // جلب جميع الأقسام النشطة للعملاء
    async getActiveCategories(req, res) {
        try {
            const categories = await db.all(
                `SELECT * FROM menu_categories 
                 WHERE restaurant_id = 1 AND is_active = 1 
                 ORDER BY sort_order ASC`
            );

            res.json(categories);
        } catch (error) {
            logger.error('Error fetching active categories:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب الأقسام' });
        }
    }

    // جلب قسم معين للعميل
    async getActiveCategory(req, res) {
        try {
            const category = await db.get(
                `SELECT * FROM menu_categories 
                 WHERE id = ? AND restaurant_id = 1 AND is_active = 1`,
                [req.params.id]
            );

            if (!category) {
                return res.status(404).json({ error: 'القسم غير موجود' });
            }

            res.json(category);
        } catch (error) {
            logger.error('Error fetching category:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب القسم' });
        }
    }

    // ==================== العناصر (للواجهة العامة) ====================

    // جلب عناصر القائمة المتاحة للعملاء
    async getAvailableMenuItems(req, res) {
        try {
            const { category, search, bestSeller } = req.query;
            
            let query = `
                SELECT mi.*, mc.name_ar as category_name, mc.name_en as category_name_en
                FROM menu_items mi
                JOIN menu_categories mc ON mi.category_id = mc.id
                WHERE mi.is_available = 1 AND mc.is_active = 1
            `;
            const params = [];

            if (category) {
                query += ' AND mi.category_id = ?';
                params.push(category);
            }

            if (bestSeller === 'true') {
                query += ' AND mi.is_best_seller = 1';
            }

            if (search) {
                query += ' AND (mi.name_ar LIKE ? OR mi.name_en LIKE ? OR mi.description_ar LIKE ?)';
                const searchTerm = `%${search}%`;
                params.push(searchTerm, searchTerm, searchTerm);
            }

            query += ' ORDER BY mc.sort_order, mi.sort_order';

            const items = await db.all(query, params);

            // تنسيق البيانات
            const formattedItems = items.map(item => ({
                ...item,
                price: parseFloat(item.price),
                is_available: item.is_available === 1,
                is_best_seller: item.is_best_seller === 1
            }));

            res.json(formattedItems);
        } catch (error) {
            logger.error('Error fetching menu items:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب عناصر القائمة' });
        }
    }

    // جلب عنصر معين للعميل
    async getAvailableMenuItem(req, res) {
        try {
            const item = await db.get(
                `SELECT mi.*, mc.name_ar as category_name 
                 FROM menu_items mi
                 JOIN menu_categories mc ON mi.category_id = mc.id
                 WHERE mi.id = ? AND mi.is_available = 1 AND mc.is_active = 1`,
                [req.params.id]
            );

            if (!item) {
                return res.status(404).json({ error: 'العنصر غير موجود' });
            }

            // تنسيق البيانات
            const formattedItem = {
                ...item,
                price: parseFloat(item.price),
                is_available: item.is_available === 1,
                is_best_seller: item.is_best_seller === 1
            };

            res.json(formattedItem);
        } catch (error) {
            logger.error('Error fetching menu item:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب العنصر' });
        }
    }

    // جلب الأكثر مبيعاً
    async getBestSellers(req, res) {
        try {
            const items = await db.all(
                `SELECT mi.*, mc.name_ar as category_name 
                 FROM menu_items mi
                 JOIN menu_categories mc ON mi.category_id = mc.id
                 WHERE mi.is_available = 1 AND mi.is_best_seller = 1 AND mc.is_active = 1
                 ORDER BY mi.sort_order
                 LIMIT 10`
            );

            // تنسيق البيانات
            const formattedItems = items.map(item => ({
                ...item,
                price: parseFloat(item.price),
                is_available: item.is_available === 1,
                is_best_seller: item.is_best_seller === 1
            }));

            res.json(formattedItems);
        } catch (error) {
            logger.error('Error fetching best sellers:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب الأكثر مبيعاً' });
        }
    }

    // البحث في القائمة
    async searchMenu(req, res) {
        try {
            const { q } = req.query;

            if (!q || q.length < 2) {
                return res.json([]);
            }

            const items = await db.all(
                `SELECT mi.*, mc.name_ar as category_name 
                 FROM menu_items mi
                 JOIN menu_categories mc ON mi.category_id = mc.id
                 WHERE mi.is_available = 1 AND mc.is_active = 1
                 AND (mi.name_ar LIKE ? OR mi.name_en LIKE ? OR mi.description_ar LIKE ?)
                 ORDER BY 
                    CASE 
                        WHEN mi.name_ar LIKE ? THEN 1
                        WHEN mi.name_en LIKE ? THEN 2
                        ELSE 3
                    END,
                    mi.sort_order
                 LIMIT 10`,
                [`%${q}%`, `%${q}%`, `%${q}%`, `${q}%`, `${q}%`]
            );

            // تنسيق البيانات
            const formattedItems = items.map(item => ({
                ...item,
                price: parseFloat(item.price),
                is_available: item.is_available === 1,
                is_best_seller: item.is_best_seller === 1
            }));

            res.json(formattedItems);
        } catch (error) {
            logger.error('Error searching menu:', error);
            res.status(500).json({ error: 'حدث خطأ في البحث' });
        }
    }

    // ==================== الأقسام (للمسؤول) ====================

    // جلب جميع الأقسام (للمسؤول)
    async getAllCategories(req, res) {
        try {
            const categories = await db.all(
                `SELECT * FROM menu_categories 
                 WHERE restaurant_id = 1 
                 ORDER BY sort_order ASC`
            );

            // تنسيق البيانات
            const formattedCategories = categories.map(cat => ({
                ...cat,
                is_active: cat.is_active === 1
            }));

            res.json(formattedCategories);
        } catch (error) {
            logger.error('Error fetching all categories:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب الأقسام' });
        }
    }

    // جلب قسم معين (للمسؤول)
    async getCategory(req, res) {
        try {
            const category = await db.get(
                `SELECT * FROM menu_categories 
                 WHERE id = ? AND restaurant_id = 1`,
                [req.params.id]
            );

            if (!category) {
                return res.status(404).json({ error: 'القسم غير موجود' });
            }

            // تنسيق البيانات
            const formattedCategory = {
                ...category,
                is_active: category.is_active === 1
            };

            res.json(formattedCategory);
        } catch (error) {
            logger.error('Error fetching category:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب القسم' });
        }
    }

    // إضافة قسم جديد
    async createCategory(req, res) {
        const { nameAr, nameEn, sortOrder, isActive } = req.body;

        // التحقق من صحة البيانات
        if (!nameAr) {
            return res.status(400).json({ error: 'اسم القسم مطلوب' });
        }

        try {
            const result = await db.run(
                `INSERT INTO menu_categories (restaurant_id, name_ar, name_en, sort_order, is_active, created_at, updated_at)
                 VALUES (1, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [nameAr, nameEn || null, sortOrder || 0, isActive ? 1 : 0]
            );

            logger.success(`Category created: ${nameAr}`);

            res.status(201).json({
                success: true,
                id: result.lastID,
                message: 'تم إضافة القسم بنجاح'
            });
        } catch (error) {
            logger.error('Error creating category:', error);
            res.status(500).json({ error: 'حدث خطأ في إضافة القسم' });
        }
    }

    // تحديث قسم
    async updateCategory(req, res) {
        const { id } = req.params;
        const { nameAr, nameEn, sortOrder, isActive } = req.body;

        // التحقق من صحة البيانات
        if (!nameAr) {
            return res.status(400).json({ error: 'اسم القسم مطلوب' });
        }

        try {
            // التحقق من وجود القسم
            const category = await db.get(
                'SELECT * FROM menu_categories WHERE id = ?',
                [id]
            );

            if (!category) {
                return res.status(404).json({ error: 'القسم غير موجود' });
            }

            await db.run(
                `UPDATE menu_categories 
                 SET name_ar = ?, name_en = ?, sort_order = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [nameAr, nameEn || null, sortOrder || 0, isActive ? 1 : 0, id]
            );

            logger.success(`Category updated: ${nameAr}`);

            res.json({
                success: true,
                message: 'تم تحديث القسم بنجاح'
            });
        } catch (error) {
            logger.error('Error updating category:', error);
            res.status(500).json({ error: 'حدث خطأ في تحديث القسم' });
        }
    }

    // حذف قسم
    async deleteCategory(req, res) {
        const { id } = req.params;

        try {
            // التحقق من وجود القسم
            const category = await db.get(
                'SELECT * FROM menu_categories WHERE id = ?',
                [id]
            );

            if (!category) {
                return res.status(404).json({ error: 'القسم غير موجود' });
            }

            // التحقق من عدم وجود عناصر في هذا القسم
            const items = await db.get(
                'SELECT COUNT(*) as count FROM menu_items WHERE category_id = ?',
                [id]
            );

            if (items.count > 0) {
                return res.status(400).json({ 
                    error: 'لا يمكن حذف القسم لوجود عناصر تابعة له' 
                });
            }

            await db.run('DELETE FROM menu_categories WHERE id = ?', [id]);

            logger.success(`Category deleted: ${id}`);

            res.json({
                success: true,
                message: 'تم حذف القسم بنجاح'
            });
        } catch (error) {
            logger.error('Error deleting category:', error);
            res.status(500).json({ error: 'حدث خطأ في حذف القسم' });
        }
    }

    // ==================== العناصر (للمسؤول) ====================

    // جلب جميع العناصر (للمسؤول)
    async getAllItems(req, res) {
        try {
            const { category } = req.query;
            
            let query = `SELECT * FROM menu_items`;
            const params = [];

            if (category) {
                query += ' WHERE category_id = ?';
                params.push(category);
            }

            query += ' ORDER BY sort_order';

            const items = await db.all(query, params);

            // تنسيق البيانات
            const formattedItems = items.map(item => ({
                ...item,
                price: parseFloat(item.price),
                is_available: item.is_available === 1,
                is_best_seller: item.is_best_seller === 1
            }));

            res.json(formattedItems);
        } catch (error) {
            logger.error('Error fetching all items:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب العناصر' });
        }
    }

    // جلب عنصر معين (للمسؤول)
    async getItem(req, res) {
        try {
            const item = await db.get(
                'SELECT * FROM menu_items WHERE id = ?',
                [req.params.id]
            );

            if (!item) {
                return res.status(404).json({ error: 'العنصر غير موجود' });
            }

            // تنسيق البيانات
            const formattedItem = {
                ...item,
                price: parseFloat(item.price),
                is_available: item.is_available === 1,
                is_best_seller: item.is_best_seller === 1
            };

            res.json(formattedItem);
        } catch (error) {
            logger.error('Error fetching item:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب العنصر' });
        }
    }

    // إضافة عنصر جديد
    async createMenuItem(req, res) {
        const { 
            categoryId, 
            nameAr, 
            nameEn, 
            descriptionAr, 
            descriptionEn, 
            price, 
            imageUrl, 
            isAvailable, 
            isBestSeller, 
            sortOrder 
        } = req.body;

        // التحقق من صحة البيانات
        if (!categoryId) {
            return res.status(400).json({ error: 'القسم مطلوب' });
        }
        if (!nameAr) {
            return res.status(400).json({ error: 'الاسم العربي مطلوب' });
        }
        if (!price || price <= 0) {
            return res.status(400).json({ error: 'السعر يجب أن يكون أكبر من صفر' });
        }

        try {
            // التحقق من وجود القسم
            const category = await db.get(
                'SELECT * FROM menu_categories WHERE id = ?',
                [categoryId]
            );

            if (!category) {
                return res.status(404).json({ error: 'القسم غير موجود' });
            }

            const result = await db.run(
                `INSERT INTO menu_items 
                 (category_id, name_ar, name_en, description_ar, description_en, price, image_url, 
                  is_available, is_best_seller, sort_order, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [
                    categoryId, 
                    nameAr, 
                    nameEn || null, 
                    descriptionAr || null, 
                    descriptionEn || null, 
                    price, 
                    imageUrl || null, 
                    isAvailable ? 1 : 0, 
                    isBestSeller ? 1 : 0, 
                    sortOrder || 0
                ]
            );

            logger.success(`Menu item created: ${nameAr}`);

            res.status(201).json({
                success: true,
                id: result.lastID,
                message: 'تم إضافة العنصر بنجاح'
            });
        } catch (error) {
            logger.error('Error creating menu item:', error);
            res.status(500).json({ error: 'حدث خطأ في إضافة العنصر' });
        }
    }

    // تحديث عنصر
    async updateMenuItem(req, res) {
        const { id } = req.params;
        const { 
            categoryId, 
            nameAr, 
            nameEn, 
            descriptionAr, 
            descriptionEn, 
            price, 
            imageUrl, 
            isAvailable, 
            isBestSeller, 
            sortOrder 
        } = req.body;

        // التحقق من صحة البيانات
        if (!categoryId) {
            return res.status(400).json({ error: 'القسم مطلوب' });
        }
        if (!nameAr) {
            return res.status(400).json({ error: 'الاسم العربي مطلوب' });
        }
        if (!price || price <= 0) {
            return res.status(400).json({ error: 'السعر يجب أن يكون أكبر من صفر' });
        }

        try {
            // التحقق من وجود العنصر
            const item = await db.get(
                'SELECT * FROM menu_items WHERE id = ?',
                [id]
            );

            if (!item) {
                return res.status(404).json({ error: 'العنصر غير موجود' });
            }

            // التحقق من وجود القسم
            const category = await db.get(
                'SELECT * FROM menu_categories WHERE id = ?',
                [categoryId]
            );

            if (!category) {
                return res.status(404).json({ error: 'القسم غير موجود' });
            }

            await db.run(
                `UPDATE menu_items 
                 SET category_id = ?, name_ar = ?, name_en = ?, description_ar = ?, description_en = ?, 
                     price = ?, image_url = ?, is_available = ?, is_best_seller = ?, sort_order = ?, 
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [
                    categoryId, 
                    nameAr, 
                    nameEn || null, 
                    descriptionAr || null, 
                    descriptionEn || null, 
                    price, 
                    imageUrl || null, 
                    isAvailable ? 1 : 0, 
                    isBestSeller ? 1 : 0, 
                    sortOrder || 0, 
                    id
                ]
            );

            logger.success(`Menu item updated: ${nameAr}`);

            res.json({
                success: true,
                message: 'تم تحديث العنصر بنجاح'
            });
        } catch (error) {
            logger.error('Error updating menu item:', error);
            res.status(500).json({ error: 'حدث خطأ في تحديث العنصر' });
        }
    }

    // تبديل حالة العنصر (تفعيل/تعطيل)
    async toggleMenuItem(req, res) {
        const { id } = req.params;

        try {
            const item = await db.get('SELECT is_available FROM menu_items WHERE id = ?', [id]);

            if (!item) {
                return res.status(404).json({ error: 'العنصر غير موجود' });
            }

            const newStatus = item.is_available ? 0 : 1;

            await db.run(
                'UPDATE menu_items SET is_available = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [newStatus, id]
            );

            logger.success(`Menu item toggled: ${id}`);

            res.json({
                success: true,
                is_available: newStatus === 1,
                message: `تم ${item.is_available ? 'تعطيل' : 'تفعيل'} العنصر بنجاح`
            });
        } catch (error) {
            logger.error('Error toggling menu item:', error);
            res.status(500).json({ error: 'حدث خطأ في تحديث حالة العنصر' });
        }
    }

    // تبديل حالة الأكثر مبيعاً
    async toggleBestSeller(req, res) {
        const { id } = req.params;

        try {
            const item = await db.get('SELECT is_best_seller FROM menu_items WHERE id = ?', [id]);

            if (!item) {
                return res.status(404).json({ error: 'العنصر غير موجود' });
            }

            const newStatus = item.is_best_seller ? 0 : 1;

            await db.run(
                'UPDATE menu_items SET is_best_seller = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [newStatus, id]
            );

            logger.success(`Best seller toggled: ${id}`);

            res.json({
                success: true,
                is_best_seller: newStatus === 1,
                message: `تم ${item.is_best_seller ? 'إزالة من' : 'إضافة إلى'} الأكثر مبيعاً`
            });
        } catch (error) {
            logger.error('Error toggling best seller:', error);
            res.status(500).json({ error: 'حدث خطأ في تحديث حالة الأكثر مبيعاً' });
        }
    }

    // حذف عنصر
    async deleteMenuItem(req, res) {
        const { id } = req.params;

        try {
            // التحقق من وجود العنصر
            const item = await db.get('SELECT * FROM menu_items WHERE id = ?', [id]);

            if (!item) {
                return res.status(404).json({ error: 'العنصر غير موجود' });
            }

            // التحقق من عدم وجود طلبات لهذا العنصر
            const orders = await db.get(
                'SELECT COUNT(*) as count FROM order_items WHERE menu_item_id = ?',
                [id]
            );

            if (orders.count > 0) {
                // بدلاً من الحذف، نعطل العنصر فقط
                await db.run(
                    'UPDATE menu_items SET is_available = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                    [id]
                );

                return res.json({
                    success: true,
                    message: 'تم تعطيل العنصر لوجود طلبات سابقة له'
                });
            }

            await db.run('DELETE FROM menu_items WHERE id = ?', [id]);

            logger.success(`Menu item deleted: ${id}`);

            res.json({
                success: true,
                message: 'تم حذف العنصر بنجاح'
            });
        } catch (error) {
            logger.error('Error deleting menu item:', error);
            res.status(500).json({ error: 'حدث خطأ في حذف العنصر' });
        }
    }

    // تحديث ترتيب العناصر
    async updateSortOrder(req, res) {
        const { items } = req.body;

        if (!items || !Array.isArray(items)) {
            return res.status(400).json({ error: 'بيانات غير صالحة' });
        }

        try {
            await db.run('BEGIN TRANSACTION');

            for (const item of items) {
                if (!item.id || typeof item.sortOrder !== 'number') continue;
                
                await db.run(
                    'UPDATE menu_items SET sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                    [item.sortOrder, item.id]
                );
            }

            await db.run('COMMIT');

            logger.success('Menu sort order updated');

            res.json({
                success: true,
                message: 'تم تحديث الترتيب بنجاح'
            });
        } catch (error) {
            await db.run('ROLLBACK');
            logger.error('Error updating sort order:', error);
            res.status(500).json({ error: 'حدث خطأ في تحديث الترتيب' });
        }
    }

    // تحديث ترتيب الأقسام
    async updateCategorySortOrder(req, res) {
        const { categories } = req.body;

        if (!categories || !Array.isArray(categories)) {
            return res.status(400).json({ error: 'بيانات غير صالحة' });
        }

        try {
            await db.run('BEGIN TRANSACTION');

            for (const cat of categories) {
                if (!cat.id || typeof cat.sortOrder !== 'number') continue;
                
                await db.run(
                    'UPDATE menu_categories SET sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                    [cat.sortOrder, cat.id]
                );
            }

            await db.run('COMMIT');

            logger.success('Category sort order updated');

            res.json({
                success: true,
                message: 'تم تحديث الترتيب بنجاح'
            });
        } catch (error) {
            await db.run('ROLLBACK');
            logger.error('Error updating category sort order:', error);
            res.status(500).json({ error: 'حدث خطأ في تحديث الترتيب' });
        }
    }

    // نسخ عنصر (ميزة إضافية للمسؤول)
    async duplicateMenuItem(req, res) {
        const { id } = req.params;

        try {
            // جلب العنصر الأصلي
            const item = await db.get('SELECT * FROM menu_items WHERE id = ?', [id]);

            if (!item) {
                return res.status(404).json({ error: 'العنصر غير موجود' });
            }

            // إنشاء نسخة
            const result = await db.run(
                `INSERT INTO menu_items 
                 (category_id, name_ar, name_en, description_ar, description_en, price, image_url, 
                  is_available, is_best_seller, sort_order, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [
                    item.category_id,
                    `${item.name_ar} (نسخة)`,
                    item.name_en ? `${item.name_en} (Copy)` : null,
                    item.description_ar,
                    item.description_en,
                    item.price,
                    item.image_url,
                    1, // متوفر افتراضياً
                    0, // ليس الأكثر مبيعاً
                    item.sort_order + 1
                ]
            );

            logger.success(`Menu item duplicated: ${id} -> ${result.lastID}`);

            res.status(201).json({
                success: true,
                id: result.lastID,
                message: 'تم نسخ العنصر بنجاح'
            });
        } catch (error) {
            logger.error('Error duplicating menu item:', error);
            res.status(500).json({ error: 'حدث خطأ في نسخ العنصر' });
        }
    }

    // جلب إحصائيات القائمة
    async getMenuStats(req, res) {
        try {
            const stats = {
                totalCategories: 0,
                activeCategories: 0,
                totalItems: 0,
                availableItems: 0,
                bestSellers: 0,
                totalValue: 0
            };

            // عدد الأقسام
            const categories = await db.get(
                'SELECT COUNT(*) as count FROM menu_categories WHERE restaurant_id = 1'
            );
            stats.totalCategories = categories.count;

            const activeCategories = await db.get(
                'SELECT COUNT(*) as count FROM menu_categories WHERE restaurant_id = 1 AND is_active = 1'
            );
            stats.activeCategories = activeCategories.count;

            // عدد العناصر
            const items = await db.get(
                'SELECT COUNT(*) as count FROM menu_items'
            );
            stats.totalItems = items.count;

            const availableItems = await db.get(
                'SELECT COUNT(*) as count FROM menu_items WHERE is_available = 1'
            );
            stats.availableItems = availableItems.count;

            const bestSellers = await db.get(
                'SELECT COUNT(*) as count FROM menu_items WHERE is_best_seller = 1'
            );
            stats.bestSellers = bestSellers.count;

            // القيمة الإجمالية للمخزون (مجموع الأسعار)
            const totalValue = await db.get(
                'SELECT SUM(price) as total FROM menu_items WHERE is_available = 1'
            );
            stats.totalValue = totalValue.total || 0;

            res.json(stats);
        } catch (error) {
            logger.error('Error getting menu stats:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب الإحصائيات' });
        }
    }

    // تصدير القائمة كاملة (JSON)
    async exportMenu(req, res) {
        try {
            const menu = {
                categories: [],
                items: []
            };

            // جلب الأقسام
            menu.categories = await db.all(
                'SELECT * FROM menu_categories WHERE restaurant_id = 1 ORDER BY sort_order'
            );

            // جلب العناصر
            menu.items = await db.all(
                'SELECT * FROM menu_items ORDER BY category_id, sort_order'
            );

            // تنسيق البيانات
            menu.categories = menu.categories.map(c => ({
                ...c,
                is_active: c.is_active === 1
            }));

            menu.items = menu.items.map(i => ({
                ...i,
                price: parseFloat(i.price),
                is_available: i.is_available === 1,
                is_best_seller: i.is_best_seller === 1
            }));

            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', 'attachment; filename=menu-export.json');
            res.json(menu);

            logger.info(`Menu exported by user ${req.user.id}`);
        } catch (error) {
            logger.error('Error exporting menu:', error);
            res.status(500).json({ error: 'حدث خطأ في تصدير القائمة' });
        }
    }
}

module.exports = new MenuController();