ALTER TABLE coin_histories
    ADD COLUMN user_id INTEGER REFERENCES users (id);

UPDATE coin_histories AS ch
SET user_id = src.user_id
FROM (
    SELECT cch.coin_history_id, c.user_id
    FROM charges_coin_histories AS cch
    INNER JOIN charges AS c ON c.id = cch.charge_id
    WHERE c.user_id IS NOT NULL
    UNION ALL
    SELECT grch.coin_history_id, gr.user_id
    FROM gacha_results_coin_histories AS grch
    INNER JOIN gacha_results AS gr ON gr.id = grch.gacha_result_id
    UNION ALL
    SELECT grech.coin_history_id, MIN(gr.user_id) AS user_id
    FROM gacha_result_exchange_coin_histories AS grech
    INNER JOIN gacha_results AS gr ON gr.id = grech.gacha_result_id
    GROUP BY grech.coin_history_id
) AS src
WHERE ch.id = src.coin_history_id;

ALTER TABLE coin_histories
    ALTER COLUMN user_id SET NOT NULL;

CREATE INDEX coin_histories_user_id_id_idx
    ON coin_histories (user_id, id DESC);

ANALYZE coin_histories;
