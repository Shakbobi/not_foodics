import {
  UserRole,
  OrderType,
  OrderStatus,
  PaymentMethod,
  TableStatus,
  IngredientUnit,
  StockMovementType,
} from './enums';

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: UserDTO;
}

// ─── Business & Branch ────────────────────────────────────────────────────────

export interface BusinessDTO {
  id: string;
  name: string;
  logo?: string;
  currency: string;
  taxRate: number;
}

export interface BranchDTO {
  id: string;
  businessId: string;
  name: string;
  address: string;
  phone: string;
  timezone: string;
}

// ─── Users ───────────────────────────────────────────────────────────────────

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId?: string;
  createdAt: string;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  branchId?: string;
}

export interface UpdateUserRequest {
  name?: string;
  email?: string;
  role?: UserRole;
  branchId?: string;
}

// ─── Menu ────────────────────────────────────────────────────────────────────

export interface CategoryDTO {
  id: string;
  name: string;
  image?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CreateCategoryRequest {
  name: string;
  image?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface ModifierDTO {
  id: string;
  groupId: string;
  name: string;
  priceDelta: number;
}

export interface ModifierGroupDTO {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  modifiers: ModifierDTO[];
}

export interface ProductDTO {
  id: string;
  categoryId: string;
  name: string;
  sku?: string;
  price: number;
  cost: number;
  image?: string;
  isActive: boolean;
  modifierGroups: ModifierGroupDTO[];
}

export interface CreateProductRequest {
  categoryId: string;
  name: string;
  sku?: string;
  price: number;
  cost?: number;
  image?: string;
  isActive?: boolean;
  modifierGroupIds?: string[];
}

export interface UpdateProductRequest {
  categoryId?: string;
  name?: string;
  sku?: string;
  price?: number;
  cost?: number;
  image?: string;
  isActive?: boolean;
  modifierGroupIds?: string[];
}

// ─── Tables ──────────────────────────────────────────────────────────────────

export interface TableSectionDTO {
  id: string;
  name: string;
  tables: TableDTO[];
}

export interface TableDTO {
  id: string;
  sectionId: string;
  name: string;
  capacity: number;
  status: TableStatus;
  currentOrderId?: string;
}

export interface CreateTableRequest {
  sectionId: string;
  name: string;
  capacity: number;
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export interface OrderItemModifierDTO {
  modifierId: string;
  modifierName: string;
  price: number;
}

export interface OrderItemDTO {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  notes?: string;
  modifiers: OrderItemModifierDTO[];
  subtotal: number;
}

export interface OrderDTO {
  id: string;
  branchId: string;
  tableId?: string;
  tableName?: string;
  type: OrderType;
  status: OrderStatus;
  items: OrderItemDTO[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  payment?: PaymentDTO;
}

export interface CreateOrderItemRequest {
  productId: string;
  quantity: number;
  notes?: string;
  modifierIds?: string[];
}

export interface CreateOrderRequest {
  branchId: string;
  tableId?: string;
  type: OrderType;
  items: CreateOrderItemRequest[];
  discount?: number;
}

export interface UpdateOrderStatusRequest {
  status: OrderStatus;
}

// ─── Payments ────────────────────────────────────────────────────────────────

export interface PaymentDTO {
  id: string;
  orderId: string;
  method: PaymentMethod;
  amount: number;
  changeDue: number;
  paidAt: string;
}

export interface CreatePaymentRequest {
  orderId: string;
  method: PaymentMethod;
  amountTendered: number;
}

// ─── Inventory ───────────────────────────────────────────────────────────────

export interface IngredientDTO {
  id: string;
  name: string;
  unit: IngredientUnit;
  currentStock: number;
  lowStockAlert: number;
  isLow: boolean;
}

export interface RecipeDTO {
  id: string;
  productId: string;
  ingredientId: string;
  ingredientName: string;
  quantityUsed: number;
  unit: IngredientUnit;
}

export interface StockMovementDTO {
  id: string;
  ingredientId: string;
  ingredientName: string;
  type: StockMovementType;
  quantity: number;
  note?: string;
  createdAt: string;
}

export interface CreateStockMovementRequest {
  ingredientId: string;
  type: StockMovementType;
  quantity: number;
  note?: string;
}

// ─── Reporting ───────────────────────────────────────────────────────────────

export interface DashboardStats {
  totalSalesToday: number;
  orderCountToday: number;
  averageOrderValue: number;
  topProducts: { productName: string; count: number; revenue: number }[];
  salesByHour: { hour: number; total: number }[];
}

export interface SalesReportRow {
  date: string;
  orderCount: number;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
}

// ─── API Response Wrapper ────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ApiError {
  success: false;
  error: string;
  details?: Record<string, string>;
}

// ─── Socket Events ───────────────────────────────────────────────────────────

export interface SocketEvents {
  // Server → Client
  'order:new': (order: OrderDTO) => void;
  'order:status_updated': (payload: { orderId: string; status: OrderStatus }) => void;
  'order:item_ready': (payload: { orderId: string; itemId: string }) => void;
  'table:status_updated': (table: TableDTO) => void;
  // Client → Server
  'order:join_branch': (branchId: string) => void;
  'order:update_item_status': (payload: { orderId: string; itemId: string; status: string }) => void;
}
