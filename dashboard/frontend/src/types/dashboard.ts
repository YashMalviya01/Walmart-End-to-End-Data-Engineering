export interface OverviewData {
  totalRevenue: number
  totalOrders: number
  totalCustomers: number
  totalProducts: number
  totalStores: number
  totalEmployees: number
  totalUnitsSold: number
  averageOrderValue: number
  totalOrderItems: number
  lastUpdated: string
}

export interface PaymentMethod extends Record<string, unknown> {
  paymentMethod: string
  revenue: number
  orders: number
}

export interface Product extends Record<string, unknown> {
  productId: number
  productName: string
  revenue: number
  unitsSold: number
  orders: number
}

export interface CategorySales extends Record<string, unknown> {
  category: string
  revenue: number
  unitsSold: number
}

export interface BrandSales extends Record<string, unknown> {
  brand: string
  revenue: number
}

export interface StorePerformance extends Record<string, unknown> {
  storeId: number
  storeName: string
  storeCity: string
  revenue: number
  orders: number
  unitsSold: number
  customers: number
}

export interface ProvinceSales extends Record<string, unknown> {
  storeProvince: string
  revenue: number
  orders: number
}

export interface CustomerProvince extends Record<string, unknown> {
  customerProvince: string
  customers: number
}

export interface JobDistribution extends Record<string, unknown> {
  jobTitle: string
  employees: number
}

export interface StoreWorkforce extends Record<string, unknown> {
  storeId: number
  employees: number
  storeName: string
}

export interface GoldTable extends Record<string, unknown> {
  name: string
  records: number
  currentRecords?: number
  historicalRecords?: number
}

export interface PipelineData {
  goldTables: number
  totalGoldRecords: number
  factRecords: number
  uniqueOrderItems: number
  duplicateOrderItems: number
  scdType2Dimensions: number
  storage: string
  fileFormat: string
  tables: GoldTable[]
  lastExtracted: string
}

export interface DashboardData {
  overview: OverviewData
  sales: { paymentMethods: PaymentMethod[] }
  products: {
    topProducts: Product[]
    categorySales: CategorySales[]
    brandSales: BrandSales[]
  }
  stores: {
    storePerformance: StorePerformance[]
    provinceSales: ProvinceSales[]
  }
  customers: {
    totalCustomers: number
    repeatCustomers: number
    singleOrderCustomers: number
    repeatCustomerRate: number
    averageCustomerSpending: number
    geographicalDistribution: CustomerProvince[]
  }
  employees: {
    totalEmployees: number
    averageSalary: number
    jobDistribution: JobDistribution[]
    storeWorkforce: StoreWorkforce[]
  }
  pipeline: PipelineData
}
