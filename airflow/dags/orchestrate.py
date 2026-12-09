import os
import time

from airflow.sdk import dag, task
from airflow.providers.standard.operators.bash import BashOperator
from databricks.sdk import WorkspaceClient
from databricks.sdk.service.jobs import (
    RunLifeCycleState,
    RunResultState
)


DBT_PROJECT_DIR = "/opt/airflow/walmart_project"
DATABRICKS_JOB_ID = 858270221685102


@dag(schedule=None, catchup=False, max_active_runs=1)
def orchestrate():

    @task
    def ingest_cdc():

        ws = WorkspaceClient(
            host="https://dbc-ba2bb7ef-f53b.cloud.databricks.com",
            token=os.environ["DATABRICKS_TOKEN"],
            auth_type="pat"
        )

        print(
            "Authentication successful:",
            ws.current_user.me().user_name
        )

        job_trigger = ws.jobs.run_now(
            job_id=DATABRICKS_JOB_ID
        )

        print(f"Job triggered. Run ID: {job_trigger.run_id}")

        start_time = time.monotonic()
        timeout = 1800

        while True:

            job_run = ws.jobs.get_run(
                run_id=job_trigger.run_id
            )

            print(
                f"Current status: "
                f"{job_run.state.life_cycle_state}"
            )

            if job_run.state.life_cycle_state in [
                RunLifeCycleState.TERMINATED,
                RunLifeCycleState.SKIPPED,
                RunLifeCycleState.INTERNAL_ERROR
            ]:

                if job_run.state.result_state == RunResultState.SUCCESS:

                    print("Job completed successfully!")

                    return job_run.run_id

                else:

                    raise RuntimeError(
                        f"Job failed: {job_run.state.result_state}. "
                        f"Reason: {job_run.state.state_message}"
                    )

            if time.monotonic() - start_time >= timeout:
                raise TimeoutError(
                    "Databricks job exceeded 30-minute polling timeout."
                )

            time.sleep(5)

    clean_target = BashOperator(
        task_id="clean_target",
        cwd=DBT_PROJECT_DIR,
        bash_command="rm -rf target"
    )

    source_freshness = BashOperator(
        task_id="source_freshness",
        cwd=DBT_PROJECT_DIR,
        bash_command="dbt source freshness --profiles-dir ."
    )

    silver_technical = BashOperator(
        task_id="silver_technical",
        cwd=DBT_PROJECT_DIR,
        bash_command=(
            "dbt run --select path:models/silver_t "
            "--profiles-dir ."
        )
    )

    silver_technical_tests = BashOperator(
        task_id="silver_technical_tests",
        cwd=DBT_PROJECT_DIR,
        bash_command=(
            "dbt test --select path:models/silver_t "
            "--profiles-dir ."
        )
    )

    silver_business = BashOperator(
        task_id="silver_business",
        cwd=DBT_PROJECT_DIR,
        bash_command=(
            "dbt run --select path:models/silver_b "
            "--profiles-dir ."
        )
    )

    silver_business_tests = BashOperator(
        task_id="silver_business_tests",
        cwd=DBT_PROJECT_DIR,
        bash_command=(
            "dbt test --select path:models/silver_b test_obt "
            "--profiles-dir ."
        )
    )

    gold_ephemeral = BashOperator(
        task_id="gold_ephemeral",
        cwd=DBT_PROJECT_DIR,
        bash_command=(
            "dbt compile --select config.materialized:ephemeral "
            "--profiles-dir ."
        )
    )

    gold_dimensions = BashOperator(
        task_id="gold_dimensions",
        cwd=DBT_PROJECT_DIR,
        bash_command="dbt snapshot --profiles-dir ."
    )

    gold_facts = BashOperator(
        task_id="gold_facts",
        cwd=DBT_PROJECT_DIR,
        bash_command=(
            "dbt run --select path:models/gold "
            "--exclude config.materialized:ephemeral "
            "--profiles-dir ."
        )
    )

    gold_tests = BashOperator(
        task_id="gold_tests",
        cwd=DBT_PROJECT_DIR,
        bash_command=(
            "dbt test --select path:models/gold "
            "--profiles-dir ."
        )
    )

    (
        ingest_cdc()
        >> clean_target
        >> source_freshness
        >> silver_technical
        >> silver_technical_tests
        >> silver_business
        >> silver_business_tests
        >> gold_ephemeral
        >> gold_dimensions
        >> gold_facts
        >> gold_tests
    )


orchestrate_dag = orchestrate()