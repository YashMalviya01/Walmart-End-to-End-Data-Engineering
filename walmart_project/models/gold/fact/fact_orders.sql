SELECT
    order_id,
    order_item_id,
    product_id,
    store_id,
    customer_id,
    payment_method,
    total_amount,
    quantity,
    unit_price,
    line_amount
FROM
    {{ ref('obt_b') }}
WHERE
    order_item_id IS NOT NULL
