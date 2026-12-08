{{
config(
    materialized='table',
    incremental="True",
    unique_key='products_id'
)
}}

SELECT *,
    current_timestamp() as updated_at
FROM{{source('walmart_databricks', 'products')}}

{% if is_incremental() %}    
    AND updated_at > (SELECT COALESCE(MAX(updated_timestamp), '1900-01-01') FROM {{ this }})
{% endif %}