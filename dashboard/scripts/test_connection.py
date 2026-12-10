import os
import boto3
from deltalake import DeltaTable

# Prevent EC2 metadata lookup on local Mac
os.environ["AWS_EC2_METADATA_DISABLED"] = "true"
os.environ["AWS_REGION"] = "ap-southeast-2"
os.environ["AWS_DEFAULT_REGION"] = "ap-southeast-2"

# AWS credentials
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

tables = [
    "dim_customers",
    "dim_employees",
    "dim_products",
    "dim_stores",
    "fact_orders"
]

for table in tables:
    path = f"s3://walmartyash/gold/{table}"

    try:
        dt = DeltaTable(
            path,
            storage_options=storage_options
        )

        # Use DataFusion to support deletion vectors
        df = dt.to_pandas(engine="datafusion")

        print(f"\n{'=' * 60}")
        print(f"Table: {table}")
        print(f"Records: {len(df):,}")
        print(f"Columns: {len(df.columns)}")
        print(f"Schema: {df.columns.tolist()}")
        print("Status: SUCCESS")

    except Exception as e:
        print(f"\n{table}: FAILED")
        print(e)