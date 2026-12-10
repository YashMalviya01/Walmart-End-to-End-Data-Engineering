# Walmart End-to-End Data Engineering Pipeline

[![Live Project Link](https://frontend-xt5wcy01c-wizard-s-hand.vercel.app/)

[![Live Pipeline](https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering/actions/workflows/pipeline.yml/badge.svg)](https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering/actions/workflows/pipeline.yml)

![CI](https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering/actions/workflows/ci.yml/badge.svg) ![Python](https://img.shields.io/badge/Python-3.14-blue) ![dbt](https://img.shields.io/badge/dbt-1.12.8-orange) ![Airflow](https://img.shields.io/badge/Airflow-3.4.0-blue) ![Storage](https://img.shields.io/badge/Storage-AWS%20S3-orange)

An end-to-end data engineering portfolio project that ingests retail data from Neon PostgreSQL into Databricks, transforms it through a medallion architecture using dbt, and publishes analytical Delta tables directly to Amazon S3.

The pipeline supports dual orchestration through Apache Airflow with Docker for local execution and GitHub Actions for remote cloud execution. The entire pipeline can be triggered remotely without requiring a local machine or an additional dedicated server.

> Portfolio project using a Walmart-themed retail dataset; not an official Walmart production system.

## Results at a glance

| Metric | Result |
|---|---:|
| Source tables | 6 |
| Order items reconciled across Bronze, Silver and Gold | 30,021 |
| Gold duplicate order items | 0 |
| dbt materialized models | 8 |
| dbt ephemeral models | 5 |
| SCD Type 2 snapshots | 4 |
| Data quality tests passed | 16/16 |
| Airflow tasks successful | 11/11 |
| Gold external Delta tables | 5 |
| First GitHub Actions run | Successful, 25 seconds |

## Architecture

```mermaid
flowchart TD
    R[GitHub Repository] --> CI[GitHub Actions CI]
    R --> CD[GitHub Actions Cloud Execution]

    A[Apache Airflow in Docker] --> I
    CD --> I
    GS[GitHub Secrets] -. Authentication .-> CD

    N[Neon PostgreSQL] --> I[Databricks Ingestion Job]
    I --> B[Bronze - Six Source Tables]
    B --> T[Silver Technical - Six dbt Models]
    T --> O[Silver Business - Order Item OBT]

    O --> F[Gold - Fact Orders]
    O --> D[Gold - Customer, Product and Store Dimensions]

    T --> E[Employee Ephemeral Model]
    E --> H[Gold - Employee Dimension]

    F --> S[(AWS S3 - External Delta Tables)]
    D --> S
    H --> S

    A -. Local Orchestration .-> T
    A -. Local Orchestration .-> O
    A -. Local Orchestration .-> F

    CD -. Cloud Orchestration .-> T
    CD -. Cloud Orchestration .-> O
    CD -. Cloud Orchestration .-> F
    CD -. Cloud Orchestration .-> D
    CD -. Cloud Orchestration .-> H

    CI -. Code Validation .-> T
```



## Technology stack

| Technology | Responsibility |
|---|---|
| Neon PostgreSQL | Operational source database |
| GitHub Copilot / Neon integration | Agent-assisted database setup and initial loading |
| Databricks | Ingestion, Unity Catalog, SQL compute and Delta Lake |
| dbt Core 1.12.8 / dbt-databricks 1.10.9 | SQL transformations, tests and snapshots |
| Python 3.14 / UV | Local development and dependency management |
| Apache Airflow 3.4.0 / Docker Compose | Workflow orchestration |
| Databricks SDK | Trigger and monitor ingestion jobs |
| AWS S3 / IAM | External Gold storage and scoped access |
| Git / GitHub / GitHub Actions | Version control and continuous integration |
| VS Code | Development environment |

## 1. Source database and agent-assisted setup

The source database is `walmart_db` in Neon PostgreSQL, with six retail entities in the `raw` schema: customers, employees, products, stores, orders and order_items. Initial CSV loading was a one-time setup operation assisted by GitHub Copilot and the Neon integration. The source setup lives separately from this pipeline repository.

### Database provisioning and connectivity

A Neon project was provisioned on the `main` branch, followed by creation of `walmart_db` and the `raw` schema. The local Python environment was managed with UV and a PostgreSQL connection test confirmed that the intended database was reachable. Connection strings and credentials remain outside the pipeline repository. Neon acts as the operational source, rather than as the analytical warehouse.

**Screenshot 01 — Neon database and branch setup**
<img width="1280" height="800" alt="NEON1" src="https://github.com/user-attachments/assets/a418ca8c-63c7-4873-97bd-cc6e663ded4a" />
<img width="1280" height="800" alt="NEON@" src="https://github.com/user-attachments/assets/6381b81e-c5d1-4474-b915-4bbed0b04bcc" />


The agent-assisted workflow involved creating the database/schema, defining the tables, loading source CSVs and checking row counts. Example reconstructed prompts (not verbatim historical prompts):

```text
Create the raw schema and six retail tables in walmart_db using the supplied CSV structures.
Load the supplied CSV files into their corresponding tables while preserving identifiers and data types.
Validate row counts and inspect primary and foreign key relationships.
```

**Screenshot 02 — Copilot / Neon agentic database prompts**
<img width="1280" height="800" alt="NEON3" src="https://github.com/user-attachments/assets/9f456a46-09b4-4563-b0ff-7e856d323016" />
<img width="1280" height="800" alt="NEON3" src="https://github.com/user-attachments/assets/9f456a46-09b4-4563-b0ff-7e856d323016" />



### Verify the initial load

Agent-generated DDL and imports should be reviewed for identifier preservation, appropriate types, missing values and relationship integrity. The following queries can be run in the separate Neon environment to inspect the source; the observed counts reported below are Bronze counts, not independently verified Neon counts.

```sql
SELECT table_name FROM information_schema.tables WHERE table_schema = 'raw';
SELECT COUNT(*) FROM raw.orders;
SELECT COUNT(*) FROM raw.order_items;
```

**Screenshot 03 — Source tables and initial data**
<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/d2c54756-17be-461c-bf87-6dd9b8bf6009" />


## 2. Databricks and Bronze ingestion

A PostgreSQL connection and Databricks ingestion pipeline (`ingest_walmart`) were configured to populate the `walmart.bronze` schema. Airflow invokes the associated Databricks job through the SDK and waits for successful completion before starting transformations.

The initial observed Bronze counts were:

| Entity | Rows |
|---|---:|
| customers | 2,000 |
| employees | 250 |
| products | 500 |
| stores | 25 |
| orders | 10,000 |
| order_items | 30,021 |
| Total | 42,796 |

### Connection and ingestion design

Unity Catalog provides the `walmart` catalog and the PostgreSQL connection `walmart_conn`. The ingestion job separates source extraction from dbt transformations: Bronze retains the ingested entities, while downstream models apply analytical logic. The job must complete successfully rather than run indefinitely for the Airflow dependency chain to proceed. The exact CDC capture mechanism (log-based or query-based) was not independently established; a controlled source-change test was deferred.

**Screenshot 04 — Databricks connection and ingestion configuration**
<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/9b802c67-28fa-4d61-bf0e-e18a3b815595" />

**Screenshot 05 — Bronze tables and ingestion results**
<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/1386996b-3e86-4deb-84c3-5a36520868e6" />


## 3. dbt project configuration

The dbt project separates technical transformations, business transformations, ephemeral models and snapshots. Jinja `ref()` calls establish dependencies; the Databricks adapter materializes tables in their configured schemas. Gold facts and snapshots use Delta format and an S3 location root.

### Project configuration and dependency management

Bronze entities are declared as dbt sources and referenced through `source()`. Downstream dependencies use `ref()`, allowing dbt to resolve execution order and inline ephemeral SQL. The project uses dbt-utils for additional validation. A local profile supplies warehouse connectivity and must not be committed.

```bash
cd walmart_project
uv run dbt deps --profiles-dir .
uv run dbt debug --profiles-dir .
uv run dbt ls --profiles-dir .
```

The Gold fact and snapshot configurations use `file_format: delta`, `location_root: s3://<your-bucket>/gold` and `include_full_name_in_path: false`. The latter keeps the table paths directly beneath the Gold prefix. Bronze and Silver remain in Databricks-managed storage.

**Screenshot 06 — dbt project structure and configuration**
<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/3fc12c28-fbb6-421c-b2e9-54dccd6b258b" />



### Silver Technical (`silver_t`)

Six models prepare source entities for downstream use: `customers_t`, `employees_t`, `products_t`, `stores_t`, `orders_t` and `order_items_t`. They preserve business identifiers and source timestamps and expose processing timestamps. Technical tests include identifier uniqueness, non-null checks and a product-price range check.

Each technical model is materialized as a table, giving downstream SQL a stable entity-level interface. Processing timestamps provide operational context without replacing source update timestamps used for historical change detection.

```bash
uv run dbt run --select path:models/silver_t --profiles-dir .
uv run dbt test --select path:models/silver_t --profiles-dir .
```

**Screenshot 07 — Silver Technical models**
<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/2e9b39d8-8e11-472b-a81e-111077abab79" />


### Silver Business (`silver_b`)

The `obt_b` model uses a Jinja-driven configuration to join orders, customers, order items, products and stores. The intended sales grain is one row per order item. Employee records are deliberately excluded from the sales join because orders have no employee identifier.

The configuration-driven model defines each relation, alias, selected columns and join condition in a Jinja list. A loop generates the SELECT and LEFT JOIN clauses. Orders join to customers and order items; order items join to products; orders join to stores. This keeps entity-specific timestamps and business attributes accessible in a single relation without assigning sales to unrelated employees.

```bash
uv run dbt run --select obt_b --profiles-dir .
uv run dbt test --select path:models/silver_b test_obt --profiles-dir .
```

**Screenshot 08 — OBT SQL and Silver Business results**
<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/a2a809a4-6bdc-4c06-b8b9-7a36f3fe86a3" />


### Gold (`gold`)

| Table | Purpose |
|---|---|
| `fact_orders` | Order-item sales facts, quantity, unit price and line amount |
| `dim_customers` | Customer history |
| `dim_products` | Product history |
| `dim_stores` | Store history |
| `dim_employees` | Employee history, sourced independently from Silver Technical |

The four dimensions use dbt timestamp-strategy snapshots and maintain `dbt_scd_id`, `dbt_updated_at`, `dbt_valid_from` and `dbt_valid_to`. Current records use a configured far-future validity end date. Employee sales attribution is not supported by the source data. For revenue at item grain, aggregate `line_amount`, not the repeated order-level `total_amount`. Historical dimension joins should use appropriate validity intervals to avoid fan-out.

### Historical modeling and fact grain

The timestamp snapshot strategy compares the source update timestamp for each business key. On a detected change, dbt closes the prior version and inserts a new current version. This is the configured behavior; a controlled update test has not been performed. The customer, product and store dimensions are derived from the OBT and therefore may omit entities without transactions. The employee dimension is sourced directly from its technical model. Five ephemeral models are configured as reusable SQL rather than physical outputs; older physical artifacts may still exist and should be reviewed before cleanup.

```bash
uv run dbt compile --select config.materialized:ephemeral --profiles-dir .
uv run dbt snapshot --profiles-dir .
uv run dbt build --select fact_orders --profiles-dir .
```

**Screenshot 09 — Gold fact, dimensions and SCD Type 2 metadata**
<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/7e7648d4-aa35-42cf-9faf-4279e457481f" />

## 4. Airflow orchestration

Airflow runs locally through Docker Compose with a custom image containing dbt and the Databricks adapter. The DAG triggers the Databricks job, polls its status, and stops downstream execution if ingestion fails or times out.

### Container configuration

The custom Airflow image installs compatible dbt and Databricks dependencies. The DAG and sibling dbt project are bind-mounted so the worker executes the same project code developed locally. Relevant Compose volume mappings are:

```yaml
- ${AIRFLOW_PROJ_DIR:-.}/dags:/opt/airflow/dags
- ${AIRFLOW_PROJ_DIR:-.}/../walmart_project:/opt/airflow/walmart_project
```

The worker receives its Databricks token through environment configuration. The SDK task triggers the configured job, polls every five seconds and raises an error on unsuccessful completion or a 30-minute timeout. Standalone API test scripts are kept outside the DAG directory to avoid accidental execution during parsing.

**Screenshot 10 — Docker Compose and Airflow services**
<img width="1280" height="800" alt="Docker2" src="https://github.com/user-attachments/assets/ce028dd3-aba5-4f0b-8e99-a4fc5419b346" />
<img width="1280" height="800" alt="DAG2" src="https://github.com/user-attachments/assets/44efc260-d523-46d8-ae60-129067836bdb" />



```mermaid
flowchart TD
    A[ingest_cdc] --> B[clean_target] --> C[source_freshness]
    C --> D[silver_technical] --> E[silver_technical_tests]
    E --> F[silver_business] --> G[silver_business_tests]
    G --> H[gold_ephemeral] --> I[gold_dimensions]
    I --> J[gold_facts] --> K[gold_tests]
```

**Screenshot 11 — Airflow DAG graph**
<img width="1280" height="800" alt="DAG3" src="https://github.com/user-attachments/assets/22f45e0d-1698-4285-ae5e-317e3e2b6372" />


The DAG uses `schedule=None`, `catchup=False` and `max_active_runs=1`. It is manually triggered to control cloud costs; once started, all stages execute automatically without manual data transfers. Local Docker services must be running to execute the DAG.

## 5. Data quality and engineering improvements

A join-cardinality defect was discovered when the fact table contained 300,513 rows but only 30,021 distinct order items. Joining orders to employees by store ID attributed every order to multiple employees. The fix removed the employee join, sourced the employee snapshot directly from `employees_t`, and removed employee attribution from the sales fact.

| Metric | Before | After |
|---|---:|---:|
| Fact rows | 300,513 | 30,021 |
| Excess rows | 270,492 | 0 |
| Fact storage bytes | 4,341,913 | 732,113 |
| Excess row reduction relative to original total | — | 90.01% |
| Observed storage reduction | — | 83.14% |

The final reconciliation returned 30,021 rows in Bronze order items, Silver Technical order items, Silver Business OBT and Gold facts, with 30,021 unique Gold order items. This establishes count consistency, not full record-by-record equivalence.

The 16 dbt tests include technical checks, business non-null checks, a custom OBT test and six Gold fact checks. The Gold uniqueness test guards against recurring join multiplication.

### Validation design

| Test group | Count | Purpose |
|---|---:|---|
| Silver Technical | 5 | Identifier uniqueness, non-null keys and product price range |
| Silver Business | 5 | Four key checks and custom OBT null-key test |
| Gold fact | 6 | Unique order-item ID and five non-null key checks |

The custom OBT test was corrected to use valid `{{ ref('obt_b') }}` syntax and remove the obsolete employee reference. A dbt singular test returns failing rows; an empty result passes. The Gold uniqueness check specifically prevents the original cardinality defect from passing silently.

```sql
SELECT COUNT(*) AS total_rows,
       COUNT(DISTINCT order_item_id) AS unique_order_items,
       COUNT(*) - COUNT(DISTINCT order_item_id) AS duplicate_rows
FROM walmart.gold.fact_orders;
```

## 6. AWS S3 and IAM integration

A Unity Catalog external location was configured with an AWS IAM role and scoped permissions to the project bucket. Five Gold tables were migrated from managed storage to external Delta tables. Managed backups were retained during migration. Subsequent dbt runs write directly to the external S3 locations; no manual export is required.

The migration was checked using row counts and `EXCEPT ALL` comparisons before promotion. Existing snapshot rows and metadata were retained, but the original managed Delta transaction history was not copied by CTAS.

### Storage authorization

The external location `walmart_s3_storage` was provisioned for a bucket in `ap-southeast-2` (Sydney). Databricks automatic AWS setup created an IAM role, scoped policy and permissions boundary. The `DatabricksExternalBucket` role tag identifies the authorized bucket. Role assumption avoids embedding AWS access keys in transformation code. Keep the permissions boundary and restrict access to the intended bucket.

```sql
SHOW STORAGE CREDENTIALS;
SHOW EXTERNAL LOCATIONS;
DESCRIBE EXTERNAL LOCATION walmart_s3_storage;
```

**Screenshot 14 — IAM role, Unity Catalog external location and permissions**
<img width="1280" height="800" alt="S3 Bucket" src="https://github.com/user-attachments/assets/8ff608de-72c4-4511-a721-678f2d7af913" />
<img width="1280" height="800" alt="IAM" src="https://github.com/user-attachments/assets/a8bd396d-3964-406a-855c-937f727e10d5" />
<img width="1280" height="800" alt="IAM2" src="https://github.com/user-attachments/assets/d1591c32-a0c6-4744-ace7-5ec74fa5d1d8" />
<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/33be825a-93f6-4c0a-b18f-f3d4e0bce06c" />
<img width="1440" height="900" alt="PL4" src="https://github.com/user-attachments/assets/c131ec28-79ad-46bf-adae-71fd56dde0eb" />
<img width="1440" height="900" alt="PL3" src="https://github.com/user-attachments/assets/1220ee42-27a8-4457-947b-3aa7304f7e90" />




### Migration and ongoing writes

A test external Delta table first established read/write connectivity. Existing production tables were then copied to distinct external paths using CTAS, compared with their managed originals, and promoted to the production names while retaining managed backups. Example migration pattern (illustrative, not a command to rerun against the completed migration):

```sql
CREATE TABLE walmart.gold.dim_customers_s3
USING DELTA
LOCATION 's3://<your-bucket>/gold/dim_customers/'
AS SELECT * FROM walmart.gold.dim_customers;
```

```text
s3://<your-bucket>/gold/
├── dim_customers/
├── dim_employees/
├── dim_products/
├── dim_stores/
└── fact_orders/
    ├── _delta_log/
    └── *.parquet
```

Each Delta table has its own transaction log and data files. Fact table replacement and a customer snapshot MERGE were observed in Delta history after migration; the customer MERGE was a no-op, not proof of a changed source record. External locations were verified for all five tables. The corrected fact table was independently confirmed at its S3 path using `DESCRIBE DETAIL`.

**Screenshot 15 — S3 Gold folders and Databricks external table details**
<img width="1280" height="800" alt="S3 Bucket" src="https://github.com/user-attachments/assets/6909efa2-e241-4d6c-a2db-58e1302b733c" />

## 7. GitHub Actions continuous integration

The workflow at `.github/workflows/ci.yml` runs on pushes and pull requests to `main` and supports manual dispatch. It installs Python and locked UV dependencies, checks Python syntax, creates a placeholder dbt profile, installs dbt packages, parses the project, lists resources and checks selected sensitive filenames.

The first workflow run succeeded in 25 seconds (commit `82018c4`). CI does not connect to the live warehouse or deploy Airflow. Continuous deployment is intentionally out of scope.


[View GitHub Actions runs](https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering/actions)

<img width="1280" height="800" alt="Action1" src="https://github.com/user-attachments/assets/f99f950b-8534-47b5-9d8e-d41ec5e8bfdb" />


## Repository structure

```text
.
├── .github/workflows/ci.yml
├── airflow/
│   ├── dags/orchestrate.py
│   ├── Dockerfile
│   └── docker-compose.yaml
├── walmart_project/
│   ├── dbt_project.yml
│   ├── packages.yml
│   ├── models/
│   │   ├── source/
│   │   ├── silver_t/
│   │   ├── silver_b/
│   │   └── gold/
│   │       ├── ephemeral/
│   │       └── fact/
│   ├── snapshots/
│   └── tests/test_obt.sql
├── src/
├── pyproject.toml
├── uv.lock
├── .gitignore
└── README.md
```


## 8. Remote Cloud Execution with GitHub Actions

The pipeline has been extended to support fully remote, on-demand cloud execution through GitHub Actions, eliminating dependency on a local machine during execution.

A dedicated workflow, `.github/workflows/pipeline.yml`, replicates the existing 11-task Apache Airflow orchestration sequence using GitHub-hosted Ubuntu runners.

### Cloud Execution Architecture

```mermaid
flowchart TD
    A[Manual Workflow Trigger] --> B[GitHub Actions Runner]
    S[GitHub Repository Secrets] --> B

    B --> C[Python 3.14 and UV Setup]
    C --> D[Install Locked Dependencies]
    D --> E[Generate Temporary dbt Profile]
    E --> F[Validate Databricks Connection]

    F --> G[Trigger Databricks Ingestion Job]
    G --> H[Bronze Layer]
    H --> I[Silver Technical Layer]
    I --> J[Technical Data Quality Tests]
    J --> K[Silver Business Layer]
    K --> L[Business Data Quality Tests]
    L --> M[Compile Ephemeral Models]
    M --> N[SCD Type 2 Dimensions]
    N --> O[Gold Fact Tables]
    O --> P[Gold Data Quality Tests]
    P --> Q[Pipeline Success Summary]
    Q --> R[Credential Cleanup]

    N --> AWS[(AWS S3 Delta Storage)]
    O --> AWS
```

### Cloud Workflow Features

- Laptop-independent pipeline execution.
- Manual execution through GitHub Actions.
- Reproducible environment using Python 3.14 and UV.
- Secure authentication through GitHub repository secrets.
- Dynamic generation of the dbt connection profile.
- Databricks ingestion job triggering and status monitoring through the Databricks SDK.
- Sequential execution of all 11 pipeline tasks.
- Automated data quality validation.
- Concurrency control to prevent overlapping cloud executions.
- Automatic temporary profile cleanup.
- Centralized execution logs and workflow summaries.
- No additional dedicated server or persistent Airflow hosting required.

### Secure Credential Management

The following GitHub repository secrets are configured:

| Secret | Purpose |
|---|---|
| `DATABRICKS_HOST` | Databricks workspace URL |
| `DATABRICKS_TOKEN` | Secure Databricks authentication |
| `DATABRICKS_HTTP_PATH` | SQL warehouse connection |
| `DATABRICKS_JOB_ID` | Databricks ingestion job identifier |

Credentials are injected into the execution environment at runtime. The dbt profile is generated dynamically and removed after workflow execution.

### Verified Cloud Execution Results

The first remote cloud execution completed successfully on December 9, 2026.

| Metric | Result |
|---|---:|
| Workflow run | #1 |
| Execution status | Success |
| Total workflow duration | 5m 41s |
| Job execution duration | 5m 37s |
| Pipeline tasks completed | 11/11 |
| Failed steps | 0 |
| Credential cleanup | Successful |
| Execution environment | GitHub-hosted Ubuntu |
| Trigger type | Manual |

### Individual Task Performance

| Task | Duration | Status |
|---|---:|---|
| CDC Ingestion | 2m 19s | Success |
| Clean Target | 0s | Success |
| Source Freshness | 7s | Success |
| Silver Technical Layer | 34s | Success |
| Silver Technical Tests | 9s | Success |
| Silver Business Layer | 10s | Success |
| Silver Business Tests | 8s | Success |
| Gold Ephemeral Models | 6s | Success |
| Gold Dimensions SCD Type 2 | 56s | Success |
| Gold Fact Tables | 19s | Success |
| Gold Data Quality Tests | 12s | Success |

### Cloud Execution Screenshots

<img width="2560" height="1600" alt="image" src="https://github.com/user-attachments/assets/194529df-57cb-4df1-81c5-6c4ab4876047" />

├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── pipeline.yml


### Dual Orchestration Strategy

| Feature | Apache Airflow | GitHub Actions |
|---|---|---|
| Execution environment | Local Docker | Cloud-hosted runner |
| Pipeline tasks | 11 | 11 |
| Local machine required | Yes | No |
| Manual triggering | Supported | Supported |
| Execution monitoring | Airflow UI | GitHub Actions logs |
| Additional server required | No | No |
| Execution status | Verified | Verified |

### Execute the Live Pipeline

1. Open the GitHub Actions tab.
2. Select Walmart Live Data Pipeline.
3. Click Run workflow.
4. Select the main branch.
5. Trigger the workflow.
6. Monitor execution through GitHub Actions logs.

Repository write permissions are required to trigger the workflow.

- [Live Pipeline Workflow](https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering/actions/workflows/pipeline.yml)
- [Successful Cloud Execution](https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering/actions/runs/48348966973)

### Cost Optimization

The cloud execution architecture eliminates the need for an additional EC2 instance, managed Airflow service or continuously running virtual machine.

Manual triggering prevents unnecessary compute consumption. GitHub-hosted standard runners can be used without additional hosting charges for public repositories, subject to applicable limits.

Existing Databricks compute and AWS S3 storage charges or quotas still apply.

The local Airflow DAG and remote GitHub Actions workflow should not be executed simultaneously because both operate on the same target tables.


## Reproduce the project

Prerequisites: Git, UV, Docker Desktop, a configured Neon database, a Databricks workspace with SQL compute and ingestion job, and an AWS bucket with an authorized Unity Catalog external location. Provision these resources separately; cloning the repository does not create them. Adapt environment-specific catalog names, job IDs, workspace host and S3 paths before execution.

```bash
git clone https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering.git
cd Walmart-End-to-End-Data-Engineering
uv sync --locked
```

Create a local `walmart_project/profiles.yml` (never commit it). Example profile; match the schema and target to your own project configuration:

```yaml
walmart_project:
  target: dev
  outputs:
    dev:
      type: databricks
      catalog: walmart
      schema: default
      host: "{{ env_var('DATABRICKS_HOST') }}"
      http_path: "{{ env_var('DATABRICKS_HTTP_PATH') }}"
      token: "{{ env_var('DATABRICKS_TOKEN') }}"
      threads: 1
```

Supply the environment variables locally and ensure they are available to Airflow containers if referenced by the profile. Configure the ingestion job and source freshness settings for your environment. Validate before running cloud workloads:

```bash
cd walmart_project
uv run dbt deps --profiles-dir .
uv run dbt parse --profiles-dir .
```

To run transformations against already ingested data (uses cloud compute):

```bash
uv run dbt build --profiles-dir .
```

To execute the complete pipeline instead, configure the ignored `airflow/.env` and Docker Compose environment, including the Databricks token and any profile variables. Update the DAG's workspace host and job ID for your deployment.

```bash
cd ../airflow
docker compose up -d --build
docker compose exec airflow-scheduler airflow dags list-import-errors
docker compose exec airflow-scheduler airflow dags trigger orchestrate
```

Monitor the run at `http://localhost:8080`. Do not trigger a second run while ingestion is already active.

## Security and cost control

- Keep real profiles, tokens, database passwords, AWS credentials and `.env` files out of version control.
- Use scoped IAM access and Unity Catalog external locations instead of embedding AWS keys in SQL.
- Rotate exposed credentials and review repository history; filename checks are not comprehensive secret scanning.
- Keep Airflow manually triggered and avoid live cloud execution in CI. S3 storage and requests may still incur charges.
- Redact credentials and sensitive source records from screenshots before publishing.

## Validation scope and limitations

The pipeline has completed an end-to-end Airflow run with 11 successful tasks, all 16 dbt tests passed in a local execution, and the first GitHub Actions workflow passed. Bronze-to-Gold order-item counts reconcile with zero duplicate Gold identifiers. A controlled new-source-record CDC test and an explicit SCD Type 2 update/history test were deferred. Full record-level reconciliation, production deployment, monitoring/alerting and unattended scheduling are not claimed. Tableau is intentionally reserved for a separate project.

## Troubleshooting

| Issue | Resolution |
|---|---|
| DAG displays old code | Save the local file, verify the bind mount and inspect DAG processor logs |
| dbt project not found | Verify the sibling project mount and task working directory |
| Databricks authentication error | Pass the token into Compose and recreate containers |
| Job skipped due to concurrency | Wait for the active job before triggering another run |
| Ephemeral models materialized as tables | Verify the folder name and dbt materialization configuration |
| Fact row multiplication | Check join cardinality and enforce order-item uniqueness |
| Singular test syntax error | Use double-brace Jinja references and remove obsolete columns |
| S3 write validation failure | Review external location, IAM role, permissions boundary and read-only settings |
| Live workflow not triggered automatically | Open GitHub Actions and manually trigger `Walmart Live Data Pipeline` |
| Workflow status not updating | Hard refresh the GitHub Actions page or open the individual workflow run |
| Duplicate workflow triggered | Cancel the unnecessary run to avoid additional compute consumption |
| Databricks authentication failed | Verify `DATABRICKS_HOST` and `DATABRICKS_TOKEN` in GitHub Secrets |
| SQL warehouse connection failed | Verify `DATABRICKS_HTTP_PATH` and warehouse availability |
| Databricks ingestion job failed | Verify `DATABRICKS_JOB_ID`, job permissions and Databricks execution logs |
| Ingestion exceeds 30 minutes | Check Databricks job logs and compute availability |
| Incorrect dbt target schema | Ensure the workflow uses `target: dev` and `schema: dbt_schema` |
| Cloud dbt tests failed | Expand the failed GitHub Actions step and inspect dbt test logs |
| Concurrent pipeline execution | Avoid running local Airflow and GitHub Actions simultaneously |
| GitHub Secrets missing or expired | Update the required repository secrets and rerun the workflow |
| Unexpected cloud consumption | Check Databricks compute usage and AWS billing; retain manual triggering |

## Screenshot index

Save images under `docs/images/` and uncomment the corresponding Markdown image links once the files exist. Redact credentials and personal information.

| # | Filename | Evidence |
|---:|---|---|
| 01 | `01-neon-setup.png` | Neon database and branch setup |
| 02 | `02-agentic-db.png` | Copilot / Neon agentic database prompts |
| 03 | `03-source-tables.png` | Source tables and initial data |
| 04 | `04-databricks-setup.png` | Databricks connection and ingestion configuration |
| 05 | `05-bronze.png` | Bronze tables and ingestion results |
| 06 | `06-dbt-setup.png` | dbt project structure and configuration |
| 07 | `07-silver-technical.png` | Silver Technical models |
| 08 | `08-silver-business.png` | OBT SQL and Silver Business results |
| 09 | `09-gold-models.png` | Gold fact, dimensions and SCD Type 2 metadata |
| 10 | `10-docker-airflow.png` | Docker Compose and Airflow services |
| 11 | `11-airflow-dag.png` | Airflow DAG graph |
| 12 | `12-dbt-tests.png` | All 16 dbt tests passing |
| 13 | `13-pipeline-success.png` | All 11 Airflow tasks successful and reconciliation evidence |
| 14 | `14-aws-iam.png` | IAM role, Unity Catalog external location and permissions |
| 15 | `15-gold-s3.png` | S3 Gold folders and Databricks external table details |

Optional CI evidence: `16-github-actions.png`.

## Author

**Yash Malviya** — Data Engineering portfolio project.

[GitHub profile](https://github.com/YashMalviya01)
