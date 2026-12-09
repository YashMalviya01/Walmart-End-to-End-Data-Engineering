# Walmart End-to-End Data Engineering Pipeline

![CI](https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering/actions/workflows/ci.yml/badge.svg) ![Python](https://img.shields.io/badge/Python-3.14-blue) ![dbt](https://img.shields.io/badge/dbt-1.12.8-orange) ![Airflow](https://img.shields.io/badge/Airflow-3.4.0-blue) ![Storage](https://img.shields.io/badge/Storage-AWS%20S3-orange)

An end-to-end data engineering portfolio project that ingests retail data from Neon PostgreSQL into Databricks, transforms it through a medallion architecture using dbt, and publishes analytical Delta tables directly to Amazon S3. Apache Airflow orchestrates the pipeline, while GitHub Actions provides continuous integration without running cloud workloads.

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
    N[Neon PostgreSQL - raw schema] --> I[Databricks ingestion job]
    I --> B[Bronze - six source tables]
    B --> T[Silver Technical - six dbt models]
    T --> O[Silver Business - order-item OBT]
    O --> F[Gold - fact_orders]
    O --> D[Gold - customer, product and store snapshots]
    T --> E[Employee ephemeral model]
    E --> H[Gold - employee snapshot]
    F --> S[(AWS S3 - external Delta tables)]
    D --> S
    H --> S
    A[Apache Airflow in Docker] -. orchestrates .-> I
    A -. orchestrates .-> T
    A -. orchestrates .-> O
    A -. orchestrates .-> F
    G[GitHub Actions] -. static validation .-> A
    G -. static validation .-> T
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

**Screenshot 01 — Neon database and branch setup**
<!-- ![Neon setup](docs/images/01-neon-setup.png) -->

The agent-assisted workflow involved creating the database/schema, defining the tables, loading source CSVs and checking row counts. Example reconstructed prompts (not verbatim historical prompts):

```text
Create the raw schema and six retail tables in walmart_db using the supplied CSV structures.
Load the supplied CSV files into their corresponding tables while preserving identifiers and data types.
Validate row counts and inspect primary and foreign key relationships.
```

**Screenshot 02 — Copilot / Neon agentic database prompts**
<!-- ![Agentic database](docs/images/02-agentic-db.png) -->

**Screenshot 03 — Source tables and initial data**
<!-- ![Source tables](docs/images/03-source-tables.png) -->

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

**Screenshot 04 — Databricks connection and ingestion configuration**
<!-- ![Databricks setup](docs/images/04-databricks-setup.png) -->

**Screenshot 05 — Bronze tables and ingestion results**
<!-- ![Bronze](docs/images/05-bronze.png) -->

## 3. dbt project configuration

The dbt project separates technical transformations, business transformations, ephemeral models and snapshots. Jinja `ref()` calls establish dependencies; the Databricks adapter materializes tables in their configured schemas. Gold facts and snapshots use Delta format and an S3 location root.

**Screenshot 06 — dbt project structure and configuration**
<!-- ![dbt setup](docs/images/06-dbt-setup.png) -->

### Silver Technical (`silver_t`)

Six models prepare source entities for downstream use: `customers_t`, `employees_t`, `products_t`, `stores_t`, `orders_t` and `order_items_t`. They preserve business identifiers and source timestamps and expose processing timestamps. Technical tests include identifier uniqueness, non-null checks and a product-price range check.

**Screenshot 07 — Silver Technical models**
<!-- ![Silver technical](docs/images/07-silver-technical.png) -->

### Silver Business (`silver_b`)

The `obt_b` model uses a Jinja-driven configuration to join orders, customers, order items, products and stores. The intended sales grain is one row per order item. Employee records are deliberately excluded from the sales join because orders have no employee identifier.

**Screenshot 08 — OBT SQL and Silver Business results**
<!-- ![Silver business](docs/images/08-silver-business.png) -->

### Gold (`gold`)

| Table | Purpose |
|---|---|
| `fact_orders` | Order-item sales facts, quantity, unit price and line amount |
| `dim_customers` | Customer history |
| `dim_products` | Product history |
| `dim_stores` | Store history |
| `dim_employees` | Employee history, sourced independently from Silver Technical |

The four dimensions use dbt timestamp-strategy snapshots and maintain `dbt_scd_id`, `dbt_updated_at`, `dbt_valid_from` and `dbt_valid_to`. Current records use a configured far-future validity end date. Employee sales attribution is not supported by the source data. For revenue at item grain, aggregate `line_amount`, not the repeated order-level `total_amount`. Historical dimension joins should use appropriate validity intervals to avoid fan-out.

**Screenshot 09 — Gold fact, dimensions and SCD Type 2 metadata**
<!-- ![Gold models](docs/images/09-gold-models.png) -->

## 4. Airflow orchestration

Airflow runs locally through Docker Compose with a custom image containing dbt and the Databricks adapter. The DAG triggers the Databricks job, polls its status, and stops downstream execution if ingestion fails or times out.

**Screenshot 10 — Docker Compose and Airflow services**
<!-- ![Docker Airflow](docs/images/10-docker-airflow.png) -->

```mermaid
flowchart TD
    A[ingest_cdc] --> B[clean_target] --> C[source_freshness]
    C --> D[silver_technical] --> E[silver_technical_tests]
    E --> F[silver_business] --> G[silver_business_tests]
    G --> H[gold_ephemeral] --> I[gold_dimensions]
    I --> J[gold_facts] --> K[gold_tests]
```

**Screenshot 11 — Airflow DAG graph**
<!-- ![DAG graph](docs/images/11-airflow-dag.png) -->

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

**Screenshot 12 — All 16 dbt tests passing**
<!-- ![dbt tests](docs/images/12-dbt-tests.png) -->

**Screenshot 13 — All 11 Airflow tasks successful and reconciliation evidence**
<!-- ![Pipeline success](docs/images/13-pipeline-success.png) -->

## 6. AWS S3 and IAM integration

A Unity Catalog external location was configured with an AWS IAM role and scoped permissions to the project bucket. Five Gold tables were migrated from managed storage to external Delta tables. Managed backups were retained during migration. Subsequent dbt runs write directly to the external S3 locations; no manual export is required.

The migration was checked using row counts and `EXCEPT ALL` comparisons before promotion. Existing snapshot rows and metadata were retained, but the original managed Delta transaction history was not copied by CTAS.

**Screenshot 14 — IAM role, Unity Catalog external location and permissions**
<!-- ![IAM integration](docs/images/14-aws-iam.png) -->

**Screenshot 15 — S3 Gold folders and Databricks external table details**
<!-- ![Gold S3](docs/images/15-gold-s3.png) -->

## 7. GitHub Actions continuous integration

The workflow at `.github/workflows/ci.yml` runs on pushes and pull requests to `main` and supports manual dispatch. It installs Python and locked UV dependencies, checks Python syntax, creates a placeholder dbt profile, installs dbt packages, parses the project, lists resources and checks selected sensitive filenames.

The first workflow run succeeded in 25 seconds (commit `82018c4`). CI does not connect to the live warehouse or deploy Airflow. Continuous deployment is intentionally out of scope.

<!-- Optional additional evidence: ![GitHub Actions success](docs/images/16-github-actions.png) -->

[View GitHub Actions runs](https://github.com/YashMalviya01/Walmart-End-to-End-Data-Engineering/actions)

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

## Author

**Yash Malviya** — Data Engineering portfolio project.

[GitHub profile](https://github.com/YashMalviya01)
