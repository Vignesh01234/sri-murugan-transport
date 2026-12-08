import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { DB, initDatabase } from './server/db.js';
import { getLiveServerConfig, saveLiveServerConfig, getLiveServerHealth } from './server/liveServerConfig.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
async function startServer() {
    await initDatabase();
    const app = express();
    const port = Number(process.env.PORT) || 3000;
    app.use(express.json({ limit: '20mb' }));
    // Helper to extract acting user from header
    const getActingUser = (req) => {
        return req.headers['x-user-name'] || 'Admin';
    };
    // --- API Endpoints ---
    // Settings
    app.get('/api/settings', (req, res) => {
        res.json(DB.getSettings());
    });
    app.put('/api/settings', (req, res) => {
        try {
            const updated = DB.updateSettings(req.body, getActingUser(req));
            res.json(updated);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    // Next LR Number
    app.get('/api/lr/next-number', (req, res) => {
        res.json({ nextLrNumber: DB.getNextLRNumber() });
    });
    // LRs
    app.get('/api/lr', (req, res) => {
        let lrs = DB.getLRs();
        const { search, status, paymentType, fromCity, toCity, startDate, endDate, party } = req.query;
        if (search && typeof search === 'string') {
            const q = search.toLowerCase();
            lrs = lrs.filter(l => l.lrNumber.toLowerCase().includes(q) ||
                l.consignorName.toLowerCase().includes(q) ||
                l.consigneeName.toLowerCase().includes(q) ||
                l.vehicleNumber.toLowerCase().includes(q) ||
                l.fromCity.toLowerCase().includes(q) ||
                l.toCity.toLowerCase().includes(q) ||
                (l.invoiceNumber && l.invoiceNumber.toLowerCase().includes(q)));
        }
        if (status && typeof status === 'string' && status !== 'All') {
            lrs = lrs.filter(l => l.status === status);
        }
        if (paymentType && typeof paymentType === 'string' && paymentType !== 'All') {
            lrs = lrs.filter(l => l.paymentType === paymentType);
        }
        if (fromCity && typeof fromCity === 'string') {
            lrs = lrs.filter(l => l.fromCity.toLowerCase() === fromCity.toLowerCase());
        }
        if (toCity && typeof toCity === 'string') {
            lrs = lrs.filter(l => l.toCity.toLowerCase() === toCity.toLowerCase());
        }
        if (party && typeof party === 'string') {
            const p = party.toLowerCase();
            lrs = lrs.filter(l => l.consignorName.toLowerCase().includes(p) || l.consigneeName.toLowerCase().includes(p));
        }
        if (startDate && typeof startDate === 'string') {
            lrs = lrs.filter(l => l.lrDate >= startDate);
        }
        if (endDate && typeof endDate === 'string') {
            lrs = lrs.filter(l => l.lrDate <= endDate);
        }
        res.json(lrs);
    });
    app.get('/api/lr/:id', (req, res) => {
        const lr = DB.getLRById(req.params.id);
        if (!lr)
            return res.status(404).json({ error: 'LR not found' });
        res.json(lr);
    });
    app.post('/api/lr', (req, res) => {
        try {
            const lr = DB.saveLR(req.body, getActingUser(req));
            res.json(lr);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.patch('/api/lr/:id/status', (req, res) => {
        try {
            const { status, details } = req.body;
            const mergedDetails = details || req.body;
            const lr = DB.updateLRStatus(req.params.id, status, mergedDetails, getActingUser(req));
            res.json(lr);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.delete('/api/lr/:id', (req, res) => {
        try {
            const { reason } = req.body;
            const lr = DB.cancelLR(req.params.id, reason || 'Cancelled by user', getActingUser(req));
            res.json(lr);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Parties
    app.get('/api/parties', (req, res) => {
        res.json(DB.getParties());
    });
    app.post('/api/parties', (req, res) => {
        try {
            const party = DB.saveParty(req.body, getActingUser(req));
            res.json(party);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.delete('/api/parties/:id', (req, res) => {
        try {
            DB.deleteParty(req.params.id, getActingUser(req));
            res.json({ success: true });
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Vehicles
    app.get('/api/vehicles', (req, res) => {
        res.json(DB.getVehicles());
    });
    app.post('/api/vehicles', (req, res) => {
        try {
            const veh = DB.saveVehicle(req.body, getActingUser(req));
            res.json(veh);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.delete('/api/vehicles/:id', (req, res) => {
        try {
            DB.deleteVehicle(req.params.id, getActingUser(req));
            res.json({ success: true });
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Drivers
    app.get('/api/drivers', (req, res) => {
        res.json(DB.getDrivers());
    });
    app.post('/api/drivers', (req, res) => {
        try {
            const drv = DB.saveDriver(req.body, getActingUser(req));
            res.json(drv);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.delete('/api/drivers/:id', (req, res) => {
        try {
            DB.deleteDriver(req.params.id, getActingUser(req));
            res.json({ success: true });
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Cities & Routes
    app.get('/api/cities', (req, res) => {
        res.json(DB.getCities());
    });
    app.post('/api/cities', (req, res) => {
        try {
            const c = DB.saveCity(req.body, getActingUser(req));
            res.json(c);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.get('/api/routes', (req, res) => {
        res.json(DB.getRoutes());
    });
    app.post('/api/routes', (req, res) => {
        try {
            const r = DB.saveRoute(req.body, getActingUser(req));
            res.json(r);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Package Types Master
    app.get('/api/package-types', (req, res) => {
        res.json(DB.getPackageTypes());
    });
    app.post('/api/package-types', (req, res) => {
        try {
            const pkg = DB.savePackageType(req.body, getActingUser(req));
            res.json(pkg);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.delete('/api/package-types/:id', (req, res) => {
        try {
            DB.deletePackageType(req.params.id, getActingUser(req));
            res.json({ success: true });
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Payments
    app.get('/api/payments', (req, res) => {
        res.json(DB.getPayments());
    });
    app.post('/api/payments', (req, res) => {
        try {
            const pay = DB.recordPayment(req.body, getActingUser(req));
            res.json(pay);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.delete('/api/payments/:id', (req, res) => {
        try {
            DB.deletePayment(req.params.id, getActingUser(req));
            res.json({ success: true });
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Customer Ledger
    app.get('/api/ledger/:party', (req, res) => {
        const { startDate, endDate } = req.query;
        const ledger = DB.getPartyLedger(req.params.party, typeof startDate === 'string' ? startDate : undefined, typeof endDate === 'string' ? endDate : undefined);
        res.json(ledger);
    });
    // Expenses
    app.get('/api/expenses', (req, res) => {
        res.json(DB.getExpenses());
    });
    app.post('/api/expenses', (req, res) => {
        try {
            const exp = DB.saveExpense(req.body, getActingUser(req));
            res.json(exp);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.delete('/api/expenses/:id', (req, res) => {
        try {
            DB.deleteExpense(req.params.id, getActingUser(req));
            res.json({ success: true });
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Users
    app.get('/api/users', (req, res) => {
        res.json(DB.getUsers());
    });
    app.post('/api/users', (req, res) => {
        try {
            const u = DB.saveUser(req.body, getActingUser(req));
            res.json(u);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    // Audit Logs
    app.get('/api/audit-logs', (req, res) => {
        res.json(DB.getAuditLogs());
    });
    // Dashboard Stats
    app.get('/api/dashboard/stats', (req, res) => {
        const lrs = DB.getLRs();
        const payments = DB.getPayments();
        const expenses = DB.getExpenses();
        const todayStr = new Date().toISOString().split('T')[0];
        const currentMonthStr = todayStr.substring(0, 7);
        const activeLRs = lrs.filter(l => l.status !== 'Cancelled');
        const cancelledLRs = lrs.filter(l => l.status === 'Cancelled');
        const todayLRs = activeLRs.filter(l => l.lrDate === todayStr);
        const thisMonthLRs = activeLRs.filter(l => l.lrDate.startsWith(currentMonthStr));
        const totalPackagesBooked = activeLRs.reduce((sum, l) => sum + (l.totalPackages || 0), 0);
        const totalWeightBooked = activeLRs.reduce((sum, l) => sum + (l.totalWeight || 0), 0);
        const totalFreightBilled = activeLRs.reduce((sum, l) => sum + (l.grandTotal || 0), 0);
        const totalPaymentsCollected = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
        const totalOutstandingBalance = activeLRs.reduce((sum, l) => sum + (l.balanceDue || 0), 0);
        const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
        const toPayLRsCount = activeLRs.filter(l => l.paymentType === 'To Pay' && l.paymentStatus !== 'Paid').length;
        const paidLRsCount = activeLRs.filter(l => l.paymentStatus === 'Paid').length;
        const inTransitLRsCount = activeLRs.filter(l => l.status === 'In Transit').length;
        const deliveredLRsCount = activeLRs.filter(l => l.status === 'Delivered').length;
        // Route wise summary
        const routeMap = {};
        for (const lr of activeLRs) {
            const rKey = `${lr.fromCity} -> ${lr.toCity}`;
            if (!routeMap[rKey]) {
                routeMap[rKey] = { count: 0, freight: 0, weight: 0 };
            }
            routeMap[rKey].count++;
            routeMap[rKey].freight += lr.grandTotal;
            routeMap[rKey].weight += lr.totalWeight;
        }
        const routeSummary = Object.entries(routeMap)
            .map(([route, data]) => ({ route, ...data }))
            .sort((a, b) => b.freight - a.freight)
            .slice(0, 5);
        res.json({
            totalLRsToday: todayLRs.length,
            totalLRsThisMonth: thisMonthLRs.length,
            totalPackagesBooked,
            totalWeightBooked,
            totalFreightBilled,
            totalPaymentsCollected,
            totalOutstandingBalance,
            totalExpenses,
            toPayLRsCount,
            paidLRsCount,
            inTransitLRsCount,
            deliveredLRsCount,
            cancelledLRsCount: cancelledLRs.length,
            recentLRs: lrs.slice(0, 6),
            recentPayments: payments.slice(0, 6),
            routeSummary
        });
    });
    // Backup & Reset
    app.get('/api/backup/export', (req, res) => {
        const backup = DB.exportBackup();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename=sri_murugan_transport_backup_${new Date().toISOString().split('T')[0]}.json`);
        res.send(JSON.stringify(backup, null, 2));
    });
    // Offline PC Desktop Downloads
    app.get('/api/download/pc-package', (req, res) => {
        const zipPaths = [
            path.resolve(__dirname, 'public/Sri_Murugan_Transport_PC_Offline_Package.zip'),
            path.resolve(__dirname, 'dist/Sri_Murugan_Transport_PC_Offline_Package.zip')
        ];
        for (const p of zipPaths) {
            if (fs.existsSync(p)) {
                res.setHeader('Content-Type', 'application/zip');
                res.setHeader('Content-Disposition', 'attachment; filename=Sri_Murugan_Transport_PC_Offline_Package.zip');
                return res.sendFile(p);
            }
        }
        res.status(404).json({ error: 'PC package not found. Building package...' });
    });
    app.get('/api/download/standalone-html', (req, res) => {
        const htmlPaths = [
            path.resolve(__dirname, 'public/Sri_Murugan_Transport_Offline_Desktop_App.html'),
            path.resolve(__dirname, 'dist/Sri_Murugan_Transport_Offline_Desktop_App.html')
        ];
        for (const p of htmlPaths) {
            if (fs.existsSync(p)) {
                res.setHeader('Content-Type', 'text/html');
                res.setHeader('Content-Disposition', 'attachment; filename=Sri_Murugan_Transport_Offline_Desktop_App.html');
                return res.sendFile(p);
            }
        }
        res.status(404).json({ error: 'Standalone file not found.' });
    });
    app.post('/api/backup/import', (req, res) => {
        try {
            DB.importBackup(req.body, getActingUser(req));
            res.json({ success: true, message: 'Database restored successfully' });
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.post('/api/reset-demo', (req, res) => {
        try {
            DB.resetDemoData(getActingUser(req));
            res.json({ success: true, message: 'Demo data reset to factory initial state' });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    // --- SQL & MySQL Offline Server Endpoints ---
    app.get('/api/sql/status', (req, res) => {
        try {
            res.json(DB.getServerDatabaseStatus(port));
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.post('/api/sql/query', (req, res) => {
        try {
            const { query } = req.body;
            const result = DB.executeSqlQuery(query);
            res.json(result);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.put('/api/mysql/config', (req, res) => {
        try {
            const updated = DB.updateMySqlConfig(req.body);
            res.json({
                ...updated,
                password: updated.password ? '••••••••' : ''
            });
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.post('/api/mysql/test', async (req, res) => {
        try {
            const result = await DB.testMySql(req.body);
            res.json(result);
        }
        catch (err) {
            res.status(500).json({ connected: false, error: err.message });
        }
    });
    app.post('/api/mysql/sync-push', async (req, res) => {
        try {
            const result = await DB.pushToMySql(req.body, getActingUser(req));
            res.json(result);
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.post('/api/mysql/sync-pull', async (req, res) => {
        try {
            const result = await DB.pullFromMySql(req.body, getActingUser(req));
            res.json(result);
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
    app.get('/api/download/mysql-dump', (req, res) => {
        try {
            const dumpPath = DB.getMySqlDumpFilePath();
            res.setHeader('Content-Type', 'application/sql; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename=sri_murugan_transport_mysql.sql');
            res.sendFile(dumpPath);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.get('/api/download/sqlite-db', (req, res) => {
        try {
            const buffer = DB.exportSqliteBuffer();
            const dateStr = new Date().toISOString().split('T')[0];
            res.setHeader('Content-Type', 'application/vnd.sqlite3');
            res.setHeader('Content-Disposition', `attachment; filename=sri_murugan_transport_${dateStr}.sqlite`);
            res.setHeader('Content-Length', String(buffer.length));
            return res.send(buffer);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.post('/api/sql/export-sqlite', (req, res) => {
        try {
            const buffer = DB.exportSqliteBuffer();
            const dateStr = new Date().toISOString().split('T')[0];
            res.setHeader('Content-Type', 'application/vnd.sqlite3');
            res.setHeader('Content-Disposition', `attachment; filename=sri_murugan_transport_${dateStr}.sqlite`);
            res.setHeader('Content-Length', String(buffer.length));
            return res.send(buffer);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.post('/api/sql/import-sqlite', (req, res) => {
        try {
            const { base64Data, mode } = req.body;
            if (!base64Data) {
                return res.status(400).json({ error: 'Missing SQLite file payload' });
            }
            const importMode = mode === 'replace' ? 'replace' : 'merge';
            const result = DB.importSqliteBuffer(base64Data, getActingUser(req), importMode);
            res.json({
                success: true,
                ...result
            });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err.message });
        }
    });
    // --- Live Server & JSON Configuration Endpoints ---
    app.get('/api/health', (req, res) => {
        try {
            res.json(getLiveServerHealth(port));
        }
        catch (err) {
            res.status(500).json({ status: 'error', error: err.message });
        }
    });
    app.get('/api/live-server/status', (req, res) => {
        try {
            const health = getLiveServerHealth(port);
            const config = getLiveServerConfig();
            res.json({
                ...health,
                config
            });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.get('/api/live-server/config', (req, res) => {
        try {
            res.json(getLiveServerConfig());
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.put('/api/live-server/config', (req, res) => {
        try {
            const updated = saveLiveServerConfig(req.body);
            res.json(updated);
        }
        catch (err) {
            res.status(400).json({ error: err.message });
        }
    });
    app.get('/api/download/live-server-config', (req, res) => {
        try {
            const cfg = getLiveServerConfig();
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', 'attachment; filename=live-server.config.json');
            res.send(JSON.stringify(cfg, null, 2));
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.get('/api/download/live-server-deploy-pack', (req, res) => {
        try {
            const cfg = getLiveServerConfig();
            const files = {
                'live-server.config.json': JSON.stringify(cfg, null, 2),
                'ecosystem.config.cjs': fs.existsSync(path.resolve(__dirname, 'ecosystem.config.cjs'))
                    ? fs.readFileSync(path.resolve(__dirname, 'ecosystem.config.cjs'), 'utf-8')
                    : '',
                'ecosystem.config.json': fs.existsSync(path.resolve(__dirname, 'ecosystem.config.json'))
                    ? fs.readFileSync(path.resolve(__dirname, 'ecosystem.config.json'), 'utf-8')
                    : '',
                'Dockerfile': fs.existsSync(path.resolve(__dirname, 'Dockerfile'))
                    ? fs.readFileSync(path.resolve(__dirname, 'Dockerfile'), 'utf-8')
                    : '',
                'docker-compose.yml': fs.existsSync(path.resolve(__dirname, 'docker-compose.yml'))
                    ? fs.readFileSync(path.resolve(__dirname, 'docker-compose.yml'), 'utf-8')
                    : '',
                'nginx.conf': fs.existsSync(path.resolve(__dirname, 'nginx.conf'))
                    ? fs.readFileSync(path.resolve(__dirname, 'nginx.conf'), 'utf-8')
                    : '',
                'srimurugan-tms.service': fs.existsSync(path.resolve(__dirname, 'srimurugan-tms.service'))
                    ? fs.readFileSync(path.resolve(__dirname, 'srimurugan-tms.service'), 'utf-8')
                    : '',
                'deploy.sh': fs.existsSync(path.resolve(__dirname, 'scripts/deploy-live-server.sh'))
                    ? fs.readFileSync(path.resolve(__dirname, 'scripts/deploy-live-server.sh'), 'utf-8')
                    : '',
                'README.md': fs.existsSync(path.resolve(__dirname, 'LIVE_SERVER_SETUP.md'))
                    ? fs.readFileSync(path.resolve(__dirname, 'LIVE_SERVER_SETUP.md'), 'utf-8')
                    : ''
            };
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', 'attachment; filename=sri_murugan_tms_live_server_pack.json');
            res.send(JSON.stringify(files, null, 2));
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    app.post('/api/live-server/test-remote', async (req, res) => {
        try {
            const { targetUrl } = req.body;
            if (!targetUrl || typeof targetUrl !== 'string') {
                return res.status(400).json({ connected: false, error: 'Target URL is required' });
            }
            const cleanUrl = targetUrl.replace(/\/+$/, '');
            const healthEndpoint = `${cleanUrl}/api/health`;
            const start = Date.now();
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 6000);
            try {
                const resp = await fetch(healthEndpoint, { signal: controller.signal });
                clearTimeout(timeoutId);
                const latencyMs = Date.now() - start;
                if (resp.ok) {
                    const body = await resp.json();
                    return res.json({
                        connected: true,
                        latencyMs,
                        targetUrl: cleanUrl,
                        status: body.status || 'healthy',
                        environment: body.environment || 'production',
                        uptimeFormatted: body.uptimeFormatted || 'unknown',
                        databaseStatus: body.databaseStatus || {}
                    });
                }
                else {
                    return res.json({
                        connected: false,
                        latencyMs,
                        statusCode: resp.status,
                        error: `Server responded with HTTP ${resp.status} ${resp.statusText}`
                    });
                }
            }
            catch (fErr) {
                clearTimeout(timeoutId);
                return res.json({
                    connected: false,
                    error: fErr.name === 'AbortError' ? 'Connection timed out after 6 seconds' : fErr.message
                });
            }
        }
        catch (err) {
            res.status(500).json({ connected: false, error: err.message });
        }
    });
    // --- Serve Frontend ---
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd) {
        const distPath = path.resolve(__dirname, 'dist');
        app.use(express.static(distPath));
        app.get('*', (req, res) => {
            res.sendFile(path.resolve(distPath, 'index.html'));
        });
    }
    else {
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
            server: {
                middlewareMode: true,
                hmr: false,
            },
            appType: 'spa',
        });
        app.use(vite.middlewares);
    }
    app.listen(port, '0.0.0.0', () => {
        console.log(`Sri Murugan Transport server active on port ${port}`);
    });
}
startServer().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
});
