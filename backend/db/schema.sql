CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE
);

CREATE TABLE access_tokens (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE gacha_categories (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE gachas (
    id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES gacha_categories (id),
    name TEXT NOT NULL,
    prize_min_guarantee_coin INTEGER NOT NULL,
    draw_coin INTEGER NOT NULL,
    slots INTEGER NOT NULL,
    is_featured BOOLEAN NOT NULL DEFAULT false,
    released_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE goods (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL
);

CREATE TABLE prizes (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE gacha_goods (
    id SERIAL PRIMARY KEY,
    gacha_id INTEGER NOT NULL REFERENCES gachas (id),
    goods_id INTEGER NOT NULL REFERENCES goods (id),
    exchangeable_coin INTEGER NOT NULL,
    prize_id INTEGER NOT NULL REFERENCES prizes (id),
    drawn_at TIMESTAMPTZ,
    draw_order INTEGER
);

CREATE INDEX gacha_goods_gacha_id_idx ON gacha_goods (gacha_id);

CREATE INDEX idx_gacha_goods_undrawn_draw_order
    ON gacha_goods (gacha_id, draw_order)
    WHERE drawn_at IS NULL;

CREATE TABLE gacha_results (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users (id),
    gacha_id INTEGER NOT NULL REFERENCES gachas (id),
    goods_id INTEGER NOT NULL REFERENCES goods (id),
    prize_id INTEGER NOT NULL REFERENCES prizes (id),
    exchangeable_coin INTEGER NOT NULL,
    gacha_goods_id INTEGER NOT NULL UNIQUE REFERENCES gacha_goods (id),
    drawn_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    exchanged_at TIMESTAMPTZ
);

CREATE INDEX gacha_results_user_id_idx ON gacha_results (user_id);

CREATE TABLE coin_histories (
    id SERIAL PRIMARY KEY,
    coin INTEGER NOT NULL,
    event TEXT NOT NULL,
    exchanged_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE charges (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users (id),
    amount INTEGER NOT NULL
);

CREATE TABLE charges_coin_histories (
    charge_id INTEGER NOT NULL PRIMARY KEY REFERENCES charges (id),
    coin_history_id INTEGER NOT NULL UNIQUE REFERENCES coin_histories (id)
);

CREATE TABLE gacha_results_coin_histories (
    gacha_result_id INTEGER NOT NULL PRIMARY KEY REFERENCES gacha_results (id),
    coin_history_id INTEGER NOT NULL UNIQUE REFERENCES coin_histories (id)
);

CREATE TABLE gacha_result_exchange_coin_histories (
    gacha_result_id INTEGER NOT NULL PRIMARY KEY REFERENCES gacha_results (id),
    coin_history_id INTEGER NOT NULL REFERENCES coin_histories (id)
);
