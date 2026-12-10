import type {
  BrandSales,
  CategorySales,
  CustomerProvince,
  DashboardData,
  GoldTable,
  JobDistribution,
  OverviewData,
  PaymentMethod,
  PipelineData,
  Product,
  ProvinceSales,
  StorePerformance,
  StoreWorkforce,
} from "../types/dashboard"

type JsonRecord = Record<string, unknown>

function record(value: unknown, path: string): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${path} must be an object`)
  }
  return value as JsonRecord
}

function numberField(source: JsonRecord, key: string, path: string): number {
  const value = source[key]
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${path}.${key} must be a finite number`)
  }
  return value
}

function stringField(source: JsonRecord, key: string, path: string): string {
  const value = source[key]
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${path}.${key} must be a non-empty string`)
  }
  return value
}

function optionalNumberField(source: JsonRecord, key: string, path: string): number | undefined {
  return source[key] === undefined ? undefined : numberField(source, key, path)
}

function arrayField<T>(
  source: JsonRecord,
  key: string,
  path: string,
  decode: (item: JsonRecord, itemPath: string) => T,
): T[] {
  const value = source[key]
  if (!Array.isArray(value)) {
    throw new Error(`${path}.${key} must be an array`)
  }
  return value.map((item: unknown, index: number) => decode(record(item, `${path}.${key}[${index}]`), `${path}.${key}[${index}]`))
}

function decodeOverview(value: unknown): OverviewData {
  const source = record(value, "overview")
  return {
    totalRevenue: numberField(source, "total_revenue", "overview"),
    totalOrders: numberField(source, "total_orders", "overview"),
    totalCustomers: numberField(source, "total_customers", "overview"),
    totalProducts: numberField(source, "total_products", "overview"),
    totalStores: numberField(source, "total_stores", "overview"),
    totalEmployees: numberField(source, "total_employees", "overview"),
    totalUnitsSold: numberField(source, "total_units_sold", "overview"),
    averageOrderValue: numberField(source, "average_order_value", "overview"),
    totalOrderItems: numberField(source, "total_order_items", "overview"),
    lastUpdated: stringField(source, "last_updated", "overview"),
  }
}

function decodePaymentMethod(item: JsonRecord, path: string): PaymentMethod {
  return {
    paymentMethod: stringField(item, "payment_method", path),
    revenue: numberField(item, "revenue", path),
    orders: numberField(item, "orders", path),
  }
}

function decodeProduct(item: JsonRecord, path: string): Product {
  return {
    productId: numberField(item, "product_id", path),
    productName: stringField(item, "product_name", path),
    revenue: numberField(item, "revenue", path),
    unitsSold: numberField(item, "units_sold", path),
    orders: numberField(item, "orders", path),
  }
}

function decodeCategory(item: JsonRecord, path: string): CategorySales {
  return {
    category: stringField(item, "category", path),
    revenue: numberField(item, "revenue", path),
    unitsSold: numberField(item, "units_sold", path),
  }
}

function decodeBrand(item: JsonRecord, path: string): BrandSales {
  return {
    brand: stringField(item, "brand", path),
    revenue: numberField(item, "revenue", path),
  }
}

function decodeStore(item: JsonRecord, path: string): StorePerformance {
  return {
    storeId: numberField(item, "store_id", path),
    storeName: stringField(item, "store_name", path),
    storeCity: stringField(item, "store_city", path),
    revenue: numberField(item, "revenue", path),
    orders: numberField(item, "orders", path),
    unitsSold: numberField(item, "units_sold", path),
    customers: numberField(item, "customers", path),
  }
}

function decodeProvince(item: JsonRecord, path: string): ProvinceSales {
  return {
    storeProvince: stringField(item, "store_province", path),
    revenue: numberField(item, "revenue", path),
    orders: numberField(item, "orders", path),
  }
}

function decodeCustomerProvince(item: JsonRecord, path: string): CustomerProvince {
  return {
    customerProvince: stringField(item, "customer_province", path),
    customers: numberField(item, "customers", path),
  }
}

function decodeJob(item: JsonRecord, path: string): JobDistribution {
  return {
    jobTitle: stringField(item, "job_title", path),
    employees: numberField(item, "employees", path),
  }
}

function decodeStoreWorkforce(item: JsonRecord, path: string): StoreWorkforce {
  return {
    storeId: numberField(item, "store_id", path),
    employees: numberField(item, "employees", path),
    storeName: stringField(item, "store_name", path),
  }
}

function decodeGoldTable(item: JsonRecord, path: string): GoldTable {
  return {
    name: stringField(item, "name", path),
    records: numberField(item, "records", path),
    currentRecords: optionalNumberField(item, "current_records", path),
    historicalRecords: optionalNumberField(item, "historical_records", path),
  }
}

async function fetchJson<T>(name: string, decode: (value: unknown) => T): Promise<T> {
  const response = await fetch(`/data/${name}.json`)
  if (!response.ok) {
    throw new Error(`Could not load ${name}.json (HTTP ${response.status})`)
  }
  return decode(await response.json() as unknown)
}

export async function loadDashboardData(): Promise<DashboardData> {
  const [overview, sales, products, stores, customers, employees, pipeline] = await Promise.all([
    fetchJson("overview", decodeOverview),
    fetchJson("sales", (value) => {
      const source = record(value, "sales")
      return { paymentMethods: arrayField(source, "payment_methods", "sales", decodePaymentMethod) }
    }),
    fetchJson("products", (value) => {
      const source = record(value, "products")
      return {
        topProducts: arrayField(source, "top_products", "products", decodeProduct),
        categorySales: arrayField(source, "category_sales", "products", decodeCategory),
        brandSales: arrayField(source, "brand_sales", "products", decodeBrand),
      }
    }),
    fetchJson("stores", (value) => {
      const source = record(value, "stores")
      return {
        storePerformance: arrayField(source, "store_performance", "stores", decodeStore),
        provinceSales: arrayField(source, "province_sales", "stores", decodeProvince),
      }
    }),
    fetchJson("customers", (value) => {
      const source = record(value, "customers")
      return {
        totalCustomers: numberField(source, "total_customers", "customers"),
        repeatCustomers: numberField(source, "repeat_customers", "customers"),
        singleOrderCustomers: numberField(source, "single_order_customers", "customers"),
        repeatCustomerRate: numberField(source, "repeat_customer_rate", "customers"),
        averageCustomerSpending: numberField(source, "average_customer_spending", "customers"),
        geographicalDistribution: arrayField(source, "geographical_distribution", "customers", decodeCustomerProvince),
      }
    }),
    fetchJson("employees", (value) => {
      const source = record(value, "employees")
      return {
        totalEmployees: numberField(source, "total_employees", "employees"),
        averageSalary: numberField(source, "average_salary", "employees"),
        jobDistribution: arrayField(source, "job_distribution", "employees", decodeJob),
        storeWorkforce: arrayField(source, "store_workforce", "employees", decodeStoreWorkforce),
      }
    }),
    fetchJson("pipeline", (value) => {
      const source = record(value, "pipeline")
      const decoded: PipelineData = {
        goldTables: numberField(source, "gold_tables", "pipeline"),
        totalGoldRecords: numberField(source, "total_gold_records", "pipeline"),
        factRecords: numberField(source, "fact_records", "pipeline"),
        uniqueOrderItems: numberField(source, "unique_order_items", "pipeline"),
        duplicateOrderItems: numberField(source, "duplicate_order_items", "pipeline"),
        scdType2Dimensions: numberField(source, "scd_type_2_dimensions", "pipeline"),
        storage: stringField(source, "storage", "pipeline"),
        fileFormat: stringField(source, "file_format", "pipeline"),
        tables: arrayField(source, "tables", "pipeline", decodeGoldTable),
        lastExtracted: stringField(source, "last_extracted", "pipeline"),
      }
      return decoded
    }),
  ])

  return { overview, sales, products, stores, customers, employees, pipeline }
}
