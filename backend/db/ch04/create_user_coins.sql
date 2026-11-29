CREATE TABLE user_coins (
    user_id INTEGER PRIMARY KEY REFERENCES users (id),
    coins INTEGER NOT NULL
);

INSERT INTO user_coins (user_id, coins)
SELECT user_id, SUM(coin)::int
FROM (
    SELECT c.user_id, ch.coin
    FROM charges c
    INNER JOIN charges_coin_histories cch ON cch.charge_id = c.id
    INNER JOIN coin_histories ch ON ch.id = cch.coin_history_id
    UNION ALL
    SELECT gr.user_id, -ch.coin
    FROM gacha_results gr
    INNER JOIN gacha_results_coin_histories grch ON grch.gacha_result_id = gr.id
    INNER JOIN coin_histories ch ON ch.id = grch.coin_history_id
    UNION ALL
    SELECT gr.user_id, ch.coin
    FROM gacha_results gr
    INNER JOIN gacha_result_exchange_coin_histories grech ON grech.gacha_result_id = gr.id
    INNER JOIN coin_histories ch ON ch.id = grech.coin_history_id
) coins
WHERE user_id IS NOT NULL
GROUP BY user_id;
