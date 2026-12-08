{{
config(
    materialized='table',
    incremental="True",
    unique_key='store_id'
)
}}

SELECT *,
    current_timestamp() as updated_at
FROM{{source('walmart_databricks', 'stores')}}

{% if is_incremental() %}    
    AND updated_at > (SELECT COALESCE(MAX(updated_timestamp), '1900-01-01') FROM {{ this }})
{% endif %}