import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config';
import { setupSocket } from './socket';
import { errorHandler, notFound } from './middleware/errorHandler';

import authRoutes from './routes/auth';
import categoriesRoutes from './routes/categories';
import productsRoutes from './routes/products';
import modifierGroupsRoutes from './routes/modifierGroups';
import tablesRoutes from './routes/tables';
import ordersRoutes, { setSocketServer } from './routes/orders';
import inventoryRoutes from './routes/inventory';
import employeesRoutes from './routes/employees';
import reportsRoutes from './routes/reports';

const app = express();
const httpServer = http.createServer(app);

// Socket.io
const io = setupSocket(httpServer);
setSocketServer(io);

// Middleware
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/uploads', express.static(config.uploadDir));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/modifier-groups', modifierGroupsRoutes);
app.use('/api/tables', tablesRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/reports', reportsRoutes);

// Error handling
app.use(notFound);
app.use(errorHandler);

httpServer.listen(config.port, () => {
  console.log(`🚀 Foodics API running on http://localhost:${config.port}`);
  console.log(`   Environment: ${config.nodeEnv}`);
});

export default app;
