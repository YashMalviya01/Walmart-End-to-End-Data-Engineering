
{{ config(materialized='ephemeral') }}

SELECT
    employee_id,
    store_id,
    first_name AS employee_first_name,
    last_name AS employee_last_name,
    email AS employee_email,
    job_title,
    salary,
    created_timestamp AS employee_created_timestamp,
    updated_timestamp AS employee_updated_timestamp,
    is_active AS employee_is_active,
    updated_at AS employee_processed_at,
    current_timestamp() AS employee_gold_processed_at

FROM
    {{ ref('employees_t') }}
