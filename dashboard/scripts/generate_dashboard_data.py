import os
import json
import boto3
import pandas as pd

from pathlib import Path
from datetime import datetime, timezone
from deltalake import DeltaTable

# ==========================================
# AWS CONFIGURATION
# ==========================================

os.environ["AWS_EC2_METADATA_DISABLED"] = "true"
os.environ["AWS_REGION"] = "ap-southeast-2"
os.environ["AWS_DEFAULT_REGION"] = "ap-southeast-2"

session = boto3.Session(
    profile_name="walmart-dashboard",
    region_name="ap-southeast-2"
)

credentials = session.get_credentials().get_frozen_credentials()

storage_options = {
    "AWS_ACCESS_KEY_ID": credentials.access_key,
    "AWS_SECRET_ACCESS_KEY": credentials.secret_key,
    "AWS_REGION": "ap-southeast-2"
}

if credentials.token:
    storage_options["AWS_SESSION_TOKEN"] = credentials.token

BASE_PATH = "s3://walmartyash/gold"

OUTPUT_PATH = Path(__file__).resolve().parents[1] / "data"
OUTPUT_PATH.mkdir(parents=True, exist_ok=True)

# ==========================================
# HELPER FUNCTIONS
# ==========================================

def read_table(table_name):
    print(f"Reading {table_name}...")

    return DeltaTable(
        f"{BASE_PATH}/{table_name}",
        storage_options=storage_options
    ).to_pandas(engine="datafusion")


def current_records(df, primary_key):
    # Support both NULL and 9999-12-31 SCD2 end dates
    valid_to = df["dbt_valid_to"].astype(str)

    current = df[
        df["dbt_valid_to"].isna()
        | valid_to.str.startswith("9999-12-31")
    ].copy()

    if current[primary_key].duplicated().any():
        raise ValueError(
            f"Duplicate current SCD records: {primary_key}"
        )

    return current


def save_json(filename, data):
    path = OUTPUT_PATH / filename

    with open(path, "w") as file:
        json.dump(
            data,
            file,
            indent=2,
            default=str,
            allow_nan=False
        )

    print(f"Generated: {filename}")


def records(df):
    return json.loads(
        df.to_json(orient="records")
    )


# ==========================================
# LOAD GOLD TABLES
# ==========================================

customers_raw = read_table("dim_customers")
employees_raw = read_table("dim_employees")
products_raw = read_table("dim_products")
stores_raw = read_table("dim_stores")
facts = read_table("fact_orders")

customers = current_records(customers_raw, "customer_id")
employees = current_records(employees_raw, "employee_id")
products = current_records(products_raw, "product_id")
stores = current_records(stores_raw, "store_id")

for column in ["line_amount", "quantity", "unit_price"]:
    facts[column] = pd.to_numeric(
        facts[column], errors="raise"
    )

employees["salary"] = pd.to_numeric(
    employees["salary"], errors="raise"
)

if facts["order_item_id"].isna().any():
    raise ValueError("Missing order item IDs")

if facts["order_item_id"].duplicated().any():
    raise ValueError("Duplicate fact records detected")

# ==========================================
# EXECUTIVE OVERVIEW
# ==========================================

revenue = float(facts["line_amount"].sum())
orders = int(facts["order_id"].nunique())

overview = {
    "total_revenue": round(revenue, 2),
    "total_orders": orders,
    "total_customers": int(facts["customer_id"].nunique()),
    "total_products": int(products["product_id"].nunique()),
    "total_stores": int(stores["store_id"].nunique()),
    "total_employees": int(employees["employee_id"].nunique()),
    "total_units_sold": int(facts["quantity"].sum()),
    "average_order_value": round(revenue / orders, 2) if orders else 0,
    "total_order_items": len(facts),
    "last_updated": datetime.now(timezone.utc).isoformat()
}

save_json("overview.json", overview)

# ==========================================
# PRODUCT ANALYTICS
# ==========================================

product_sales = facts.merge(
    products[["product_id", "product_name", "category", "brand"]],
    on="product_id",
    how="left",
    validate="many_to_one"
)

top_products = (
    product_sales.groupby(
        ["product_id", "product_name"],
        dropna=False
    )
    .agg(
        revenue=("line_amount", "sum"),
        units_sold=("quantity", "sum"),
        orders=("order_id", "nunique")
    )
    .reset_index()
    .sort_values("revenue", ascending=False)
    .head(20)
)

category_sales = (
    product_sales.groupby("category", dropna=False)
    .agg(
        revenue=("line_amount", "sum"),
        units_sold=("quantity", "sum")
    )
    .reset_index()
    .sort_values("revenue", ascending=False)
)

brand_sales = (
    product_sales.groupby("brand", dropna=False)
    .agg(revenue=("line_amount", "sum"))
    .reset_index()
    .sort_values("revenue", ascending=False)
)

save_json("products.json", {
    "top_products": records(top_products),
    "category_sales": records(category_sales),
    "brand_sales": records(brand_sales)
})

# ==========================================
# STORE ANALYTICS
# ==========================================

store_sales = facts.merge(
    stores[[
        "store_id",
        "store_name",
        "store_city",
        "store_province",
        "store_country"
    ]],
    on="store_id",
    how="left",
    validate="many_to_one"
)

store_performance = (
    store_sales.groupby(
        ["store_id", "store_name", "store_city"],
        dropna=False
    )
    .agg(
        revenue=("line_amount", "sum"),
        orders=("order_id", "nunique"),
        units_sold=("quantity", "sum"),
        customers=("customer_id", "nunique")
    )
    .reset_index()
    .sort_values("revenue", ascending=False)
)

province_sales = (
    store_sales.groupby("store_province", dropna=False)
    .agg(
        revenue=("line_amount", "sum"),
        orders=("order_id", "nunique")
    )
    .reset_index()
)

save_json("stores.json", {
    "store_performance": records(store_performance),
    "province_sales": records(province_sales)
})

# ==========================================
# CUSTOMER ANALYTICS
# ==========================================

customer_spending = (
    facts.groupby("customer_id")
    .agg(
        spending=("line_amount", "sum"),
        orders=("order_id", "nunique")
    )
    .reset_index()
)

repeat_customers = int(
    (customer_spending["orders"] > 1).sum()
)

customer_count = len(customer_spending)

customer_geography = (
    customers.groupby("customer_province", dropna=False)
    .agg(customers=("customer_id", "nunique"))
    .reset_index()
)

save_json("customers.json", {
    "total_customers": customer_count,
    "repeat_customers": repeat_customers,
    "single_order_customers": customer_count - repeat_customers,
    "repeat_customer_rate": round(
        repeat_customers / customer_count * 100, 2
    ) if customer_count else 0,
    "average_customer_spending": round(
        revenue / customer_count, 2
    ) if customer_count else 0,
    "geographical_distribution": records(customer_geography)
})

# ==========================================
# EMPLOYEE ANALYTICS
# ==========================================

# Aggregate only; never export employee-level details
job_distribution = (
    employees.groupby("job_title", dropna=False)
    .agg(employees=("employee_id", "nunique"))
    .reset_index()
)

workforce = (
    employees.groupby("store_id")
    .agg(employees=("employee_id", "nunique"))
    .reset_index()
    .merge(
        stores[["store_id", "store_name"]],
        on="store_id",
        how="left",
        validate="many_to_one"
    )
)

save_json("employees.json", {
    "total_employees": len(employees),
    "average_salary": (
        round(float(employees["salary"].mean()), 2)
        if employees["salary"].notna().any() else None
    ),
    "job_distribution": records(job_distribution),
    "store_workforce": records(workforce)
})

# ==========================================
# PAYMENT ANALYTICS
# ==========================================

payment_methods = (
    facts.groupby("payment_method", dropna=False)
    .agg(
        revenue=("line_amount", "sum"),
        orders=("order_id", "nunique")
    )
    .reset_index()
    .sort_values("revenue", ascending=False)
)

save_json("sales.json", {
    "payment_methods": records(payment_methods)
})

# ==========================================
# DATA ENGINEERING METRICS
# ==========================================

save_json("pipeline.json", {
    "gold_tables": 5,
    "total_gold_records": (
        len(customers_raw)
        + len(employees_raw)
        + len(products_raw)
        + len(stores_raw)
        + len(facts)
    ),
    "fact_records": len(facts),
    "unique_order_items": int(facts["order_item_id"].nunique()),
    "duplicate_order_items": int(
        facts["order_item_id"].duplicated().sum()
    ),
    "scd_type_2_dimensions": 4,
    "storage": "AWS S3",
    "file_format": "Delta Lake",
    "tables": [
        {
            "name": name,
            "records": len(raw),
            "current_records": len(current),
            "historical_records": len(raw) - len(current)
        }
        for name, raw, current in [
            ("dim_customers", customers_raw, customers),
            ("dim_employees", employees_raw, employees),
            ("dim_products", products_raw, products),
            ("dim_stores", stores_raw, stores)
        ]
    ] + [
        {
            "name": "fact_orders",
            "records": len(facts)
        }
    ],
    "last_extracted": datetime.now(timezone.utc).isoformat()
})

print("\n" + "=" * 60)
print("DASHBOARD DATA GENERATED SUCCESSFULLY")
print(f"Total Revenue: {revenue:,.2f}")
print(f"Total Orders: {orders:,}")
print(f"Output Directory: {OUTPUT_PATH}")
print("=" * 60)