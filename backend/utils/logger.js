const fs = require('fs');
const path = require('path');

class Logger {
    constructor() {
        this.logDir = path.join(__dirname, '../../logs');
        this.ensureLogDirectory();
    }

    ensureLogDirectory() {
        if (!fs.existsSync(this.logDir)) {
            fs.mkdirSync(this.logDir, { recursive: true });
        }
    }

    getLogFilePath(type) {
        const date = new Date().toISOString().split('T')[0];
        return path.join(this.logDir, `${type}-${date}.log`);
    }

    formatMessage(level, message, data = null) {
        const timestamp = new Date().toISOString();
        let logMessage = `[${timestamp}] [${level}] ${message}`;
        
        if (data) {
            if (typeof data === 'object') {
                logMessage += '\n' + JSON.stringify(data, null, 2);
            } else {
                logMessage += ' ' + data;
            }
        }
        
        return logMessage + '\n';
    }

    async writeToFile(type, level, message, data = null) {
        try {
            const filePath = this.getLogFilePath(type);
            const logMessage = this.formatMessage(level, message, data);
            
            fs.appendFileSync(filePath, logMessage);
        } catch (error) {
            console.error('Error writing to log file:', error);
        }
    }

    info(message, data = null) {
        console.log(`ℹ️ ${message}`, data || '');
        this.writeToFile('app', 'INFO', message, data);
    }

    success(message, data = null) {
        console.log(`✅ ${message}`, data || '');
        this.writeToFile('app', 'SUCCESS', message, data);
    }

    warn(message, data = null) {
        console.warn(`⚠️ ${message}`, data || '');
        this.writeToFile('app', 'WARN', message, data);
    }

    error(message, error = null) {
        console.error(`❌ ${message}`, error || '');
        
        const errorData = error ? {
            message: error.message,
            stack: error.stack,
            ...(error.response?.data && { responseData: error.response.data })
        } : null;
        
        this.writeToFile('error', 'ERROR', message, errorData);
    }

    // سجل الطلبات
    logOrder(action, orderId, data = null) {
        this.writeToFile('orders', 'ORDER', `${action}: ${orderId}`, data);
    }

    // سجل الواتساب
    logWhatsApp(action, phone, data = null) {
        this.writeToFile('whatsapp', 'WHATSAPP', `${action}: ${phone}`, data);
    }

    // سجل المستخدمين
    logUser(action, userId, data = null) {
        this.writeToFile('users', 'USER', `${action}: ${userId}`, data);
    }

    // سجل الأداء
    logPerformance(action, duration, data = null) {
        const message = `${action} took ${duration}ms`;
        this.writeToFile('performance', 'PERF', message, data);
    }

    // تنظيف السجلات القديمة (أقدم من 30 يوم)
    cleanupOldLogs() {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        fs.readdir(this.logDir, (err, files) => {
            if (err) return;

            files.forEach(file => {
                const filePath = path.join(this.logDir, file);
                const stats = fs.statSync(filePath);
                
                if (stats.mtime < thirtyDaysAgo) {
                    fs.unlinkSync(filePath);
                    console.log(`Deleted old log file: ${file}`);
                }
            });
        });
    }
}

module.exports = new Logger();