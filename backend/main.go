package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	sqlxtrace "github.com/DataDog/dd-trace-go/contrib/jmoiron/sqlx/v2"
	echotrace "github.com/DataDog/dd-trace-go/contrib/labstack/echo.v5/v2"
	redistrace "github.com/DataDog/dd-trace-go/contrib/redis/go-redis.v9/v2"
	"github.com/DataDog/dd-trace-go/v2/ddtrace/tracer"
	"github.com/DataDog/dd-trace-go/v2/profiler"
	"github.com/jackc/pgx/v5/pgconn"
	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/jmoiron/sqlx"
	"github.com/kelseyhightower/envconfig"
	"github.com/labstack/echo/v5"
	"github.com/labstack/echo/v5/middleware"
	"github.com/redis/go-redis/v9"
)

type env struct {
	PostgresHost            string        `envconfig:"POSTGRES_HOST" required:"true"`
	PostgresPort            string        `envconfig:"POSTGRES_PORT" required:"true"`
	PostgresUser            string        `envconfig:"POSTGRES_USER" required:"true"`
	PostgresPassword        string        `envconfig:"POSTGRES_PASSWORD" required:"true"`
	PostgresDB              string        `envconfig:"POSTGRES_DB" required:"true"`
	PostgresMaxOpenConns    int           `envconfig:"POSTGRES_MAX_OPEN_CONNS" required:"true"`
	PostgresMaxIdleConns    int           `envconfig:"POSTGRES_MAX_IDLE_CONNS" required:"true"`
	PostgresConnMaxLifetime time.Duration `envconfig:"POSTGRES_CONN_MAX_LIFETIME" required:"true"`
	PostgresConnMaxIdleTime time.Duration `envconfig:"POSTGRES_CONN_MAX_IDLE_TIME" required:"true"`
	PostgresReplicaHost     string        `envconfig:"POSTGRES_REPLICA_HOST" required:"true"`
	PostgresReplicaPort     string        `envconfig:"POSTGRES_REPLICA_PORT" required:"true"`
	RedisHost               string        `envconfig:"REDIS_HOST" required:"true"`
	RedisPort               string        `envconfig:"REDIS_PORT" required:"true"`
	DatadogTraceEnabled     bool          `envconfig:"DD_TRACE_ENABLED" required:"true"`
	DatadogAgentHost        string        `envconfig:"DD_AGENT_HOST" required:"true"`
	DatadogTraceAgentPort   string        `envconfig:"DD_TRACE_AGENT_PORT" required:"true"`
	DatadogService          string        `envconfig:"DD_SERVICE" required:"true"`
	DatadogDDEnv            string        `envconfig:"DD_ENV" required:"true"`
	Env                     string        `envconfig:"ENV" required:"true"`
}

var (
	db          *sqlx.DB
	dbReplica   *sqlx.DB
	redisClient redis.UniversalClient
)

func main() {
	var envVal env
	if err := envconfig.Process("", &envVal); err != nil {
		fmt.Fprintf(os.Stderr, "failed to load environment variables: %v\n", err)
		os.Exit(1)
	}

	tracer.Start()
	defer tracer.Stop()
	profiler.Start()
	defer profiler.Stop()

	dbURL := &url.URL{
		Scheme: "postgres",
		User:   url.UserPassword(envVal.PostgresUser, envVal.PostgresPassword),
		Host:   net.JoinHostPort(envVal.PostgresHost, envVal.PostgresPort),
		Path:   "/" + envVal.PostgresDB,
	}
	q := dbURL.Query()
	q.Set("sslmode", "disable")
	dbURL.RawQuery = q.Encode()

	var err error
	db, err = sqlxtrace.Connect("pgx", dbURL.String())
	if err != nil {
		fmt.Fprintf(os.Stderr, "failed to connect to postgres: %v\n", err)
		os.Exit(1)
	}
	defer db.Close()

	db.SetMaxOpenConns(envVal.PostgresMaxOpenConns)
	db.SetMaxIdleConns(envVal.PostgresMaxIdleConns)
	db.SetConnMaxLifetime(envVal.PostgresConnMaxLifetime)
	db.SetConnMaxIdleTime(envVal.PostgresConnMaxIdleTime)

	replicaURL := &url.URL{
		Scheme: "postgres",
		User:   url.UserPassword(envVal.PostgresUser, envVal.PostgresPassword),
		Host:   net.JoinHostPort(envVal.PostgresReplicaHost, envVal.PostgresReplicaPort),
		Path:   "/" + envVal.PostgresDB,
	}
	rq := replicaURL.Query()
	if envVal.Env == "local" {
		rq.Set("sslmode", "disable")
	} else {
		rq.Set("sslmode", "require")
	}
	replicaURL.RawQuery = rq.Encode()

	dbReplica, err = sqlxtrace.Connect("pgx", replicaURL.String())
	if err != nil {
		fmt.Fprintf(os.Stderr, "failed to connect to postgres replica: %v\n", err)
		os.Exit(1)
	}
	defer dbReplica.Close()

	dbReplica.SetMaxOpenConns(envVal.PostgresMaxOpenConns)
	dbReplica.SetMaxIdleConns(envVal.PostgresMaxIdleConns)
	dbReplica.SetConnMaxLifetime(envVal.PostgresConnMaxLifetime)
	dbReplica.SetConnMaxIdleTime(envVal.PostgresConnMaxIdleTime)

	redisClient = redistrace.NewClient(&redis.Options{
		Addr: net.JoinHostPort(envVal.RedisHost, envVal.RedisPort),
	})
	if err := redisClient.Ping(context.Background()).Err(); err != nil {
		fmt.Fprintf(os.Stderr, "failed to connect to redis: %v\n", err)
		os.Exit(1)
	}
	defer redisClient.Close()

	e := echo.New()
	echotrace.Wrap(e)
	e.Use(middleware.CORS("*"))

	e.GET("/health", func(c *echo.Context) error {
		return c.NoContent(http.StatusOK)
	})

	e.POST("/auth/signup", PostAuthSignup)
	e.POST("/auth/signin", PostAuthSignin)
	e.GET("/gachas", GetGachas)
	e.GET("/gachas/:gacha_id", GetGacha)

	auth := e.Group("", AuthMiddleware)
	auth.POST("/auth/signout", PostAuthSignout)
	auth.POST("/charge", PostCharge)
	auth.GET("/gachas/results", GetGachaResults)
	auth.POST("/gachas/results/refund", PostGachaResultsRefund)
	auth.POST("/gachas/:gacha_id/start", PostGachaStart)
	auth.GET("/coin_histories", GetCoinHistories)
	auth.GET("/profiles", GetProfile)

	if err := e.Start(":8080"); err != nil && !errors.Is(err, http.ErrServerClosed) {
		fmt.Fprintf(os.Stderr, "server stopped: %v\n", err)
		os.Exit(1)
	}
}

// Middleware

type userContextKey struct{}

type userForContext struct {
	ID          int
	Email       string
	AccessToken string
}

func getUserFromContext(ctx context.Context) (userForContext, bool) {
	user, ok := ctx.Value(userContextKey{}).(userForContext)
	return user, ok
}

func setUserFromContext(ctx context.Context, user userForContext) context.Context {
	return context.WithValue(ctx, userContextKey{}, user)
}

type accessTokensDBRowForAuthMiddleware struct {
	UserID int    `db:"user_id"`
	Email  string `db:"email"`
}

func AuthMiddleware(next echo.HandlerFunc) echo.HandlerFunc {
	return func(c *echo.Context) error {
		ctx := c.Request().Context()

		scheme, accessToken, ok := strings.Cut(c.Request().Header.Get(echo.HeaderAuthorization), " ")
		if !ok || !strings.EqualFold(scheme, "Bearer") {
			return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
		}

		accessToken = strings.TrimSpace(accessToken)
		if accessToken == "" {
			return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
		}

		var row accessTokensDBRowForAuthMiddleware
		err := db.GetContext(ctx, &row, `
			SELECT access_tokens.user_id, users.email
			FROM access_tokens
			INNER JOIN users ON users.id = access_tokens.user_id
			WHERE access_tokens.token = $1 AND access_tokens.expires_at > NOW()
		`, accessToken)
		if err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
			}
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}

		newCtx := setUserFromContext(ctx, userForContext{
			ID:          row.UserID,
			Email:       row.Email,
			AccessToken: accessToken,
		})
		c.SetRequest(c.Request().WithContext(newCtx))

		return next(c)
	}
}

// Handler

func limitOffsetFromParams(limitPtr, offsetPtr *int, defaultLimit, maxLimit int) (limit, offset int, err error) {
	limit = defaultLimit
	offset = 0
	if limitPtr != nil {
		if *limitPtr <= 0 {
			return 0, 0, echo.NewHTTPError(http.StatusBadRequest, "invalid limit")
		}
		limit = *limitPtr
	}
	if limit > maxLimit {
		limit = maxLimit
	}
	if offsetPtr != nil {
		if *offsetPtr < 0 {
			return 0, 0, echo.NewHTTPError(http.StatusBadRequest, "invalid offset")
		}
		offset = *offsetPtr
	}
	return limit, offset, nil
}

type getGachasHTTPRequestQuery struct {
	Category *string `query:"category"`
}

type gachaForGetGachasHTTPResponseBody struct {
	ID             int       `json:"id"`
	CategoryID     int       `json:"category_id"`
	CategoryName   string    `json:"category_name"`
	Name           string    `json:"name"`
	DrawCoin       int       `json:"draw_coin"`
	Slots          int       `json:"slots"`
	RemainingSlots int       `json:"remaining_slots"`
	DrawCount      int       `json:"draw_count"`
	IsFeatured     bool      `json:"is_featured"`
	ReleasedAt     time.Time `json:"released_at"`
}

type getGachasHTTPResponseBody struct {
	Gachas []gachaForGetGachasHTTPResponseBody `json:"gachas"`
}

type dbRowForGetGachas struct {
	ID              int       `db:"id"`
	GachaCategoryID int       `db:"category_id"`
	Name            string    `db:"name"`
	DrawCoin        int       `db:"draw_coin"`
	Slots           int       `db:"slots"`
	IsFeatured      bool      `db:"is_featured"`
	ReleasedAt      time.Time `db:"released_at"`
}

func GetGachas(c *echo.Context) error {
	ctx := c.Request().Context()

	var reqQuery getGachasHTTPRequestQuery
	if err := echo.BindQueryParams(c, &reqQuery); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}

	cacheKey := "gachas:list"
	if reqQuery.Category != nil {
		cacheKey = "gachas:list:" + *reqQuery.Category
	}
	cached, err := redisClient.Get(ctx, cacheKey).Bytes()
	if errors.Is(err, redis.Nil) {
	} else if err != nil {
		fmt.Fprintf(os.Stderr, "gachas cache get: %v\n", err)
	} else {
		var body getGachasHTTPResponseBody
		if err := json.Unmarshal(cached, &body); err != nil {
			fmt.Fprintf(os.Stderr, "gachas cache decode: %v\n", err)
		} else {
			return c.JSON(http.StatusOK, body)
		}
	}

	rows := make([]dbRowForGetGachas, 0)
	if err := dbReplica.SelectContext(ctx, &rows, `
		SELECT
			g.id,
			g.category_id,
			g.name,
			g.draw_coin,
			g.slots,
			g.is_featured,
			g.released_at
		FROM gachas g
		WHERE (
			$1::text IS NULL
			OR g.category_id = (SELECT id FROM gacha_categories WHERE name = $1)
		)
	`, reqQuery.Category); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	gachas := make([]gachaForGetGachasHTTPResponseBody, len(rows))
	for i, row := range rows {
		var categoryName string
		if err := dbReplica.GetContext(ctx, &categoryName, `
			SELECT name
			FROM gacha_categories
			WHERE id = $1
		`, row.GachaCategoryID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}

		var drawCount int
		if err := dbReplica.GetContext(ctx, &drawCount, `
			SELECT COUNT(*)::int
			FROM gacha_results
			WHERE gacha_id = $1
		`, row.ID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}

		gachas[i] = gachaForGetGachasHTTPResponseBody{
			ID:             row.ID,
			CategoryID:     row.GachaCategoryID,
			CategoryName:   categoryName,
			Name:           row.Name,
			DrawCoin:       row.DrawCoin,
			Slots:          row.Slots,
			RemainingSlots: row.Slots - drawCount,
			DrawCount:      drawCount,
			IsFeatured:     row.IsFeatured,
			ReleasedAt:     row.ReleasedAt,
		}
	}

	res := getGachasHTTPResponseBody{Gachas: gachas}
	payload, err := json.Marshal(res)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	if err := redisClient.SetArgs(ctx, cacheKey, payload, redis.SetArgs{
		Mode: "NX",
		TTL:  10 * time.Second,
	}).Err(); err != nil && !errors.Is(err, redis.Nil) {
		fmt.Fprintf(os.Stderr, "gachas cache set: %v\n", err)
	}
	return c.JSON(http.StatusOK, res)
}

type goodsElemForGetGachaHTTPResponseBody struct {
	GoodsName string `json:"name"`
	Coin      int    `json:"coin"`
	PrizeName string `json:"prize"`
	Stock     int    `json:"stock"`
}

type getGachaHTTPResponseBody struct {
	CategoryID            int                                    `json:"category_id"`
	CategoryName          string                                 `json:"category_name"`
	Name                  string                                 `json:"name"`
	DrawCoin              int                                    `json:"draw_coin"`
	PrizeMinGuaranteeCoin int                                    `json:"prize_min_guarantee_coin"`
	Slots                 int                                    `json:"slots"`
	RemainingSlots        int                                    `json:"remaining_slots"`
	IsFeatured            bool                                   `json:"is_featured"`
	Goods                 []goodsElemForGetGachaHTTPResponseBody `json:"goods"`
}

type dbRow1ForGetGacha struct {
	GachaCategoryID   int    `db:"category_id"`
	GachaCategoryName string `db:"gacha_category_name"`
	Name              string `db:"name"`
	DrawCoin          int    `db:"draw_coin"`
	Slots             int    `db:"slots"`
	IsFeatured        bool   `db:"is_featured"`
}

type gachaGoodsDBRowForGetGacha struct {
	GoodsName        string `db:"goods_name"`
	ExchangeableCoin int    `db:"exchangeable_coin"`
	PrizeName        string `db:"prize_name"`
	Stock            int    `db:"stock"`
}

type getGachaHTTPRequestPathParameter struct {
	GachaID int `param:"gacha_id"`
}

func GetGacha(c *echo.Context) error {
	ctx := c.Request().Context()

	var reqPath getGachaHTTPRequestPathParameter
	if err := echo.BindPathValues(c, &reqPath); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	gachaID := reqPath.GachaID

	cacheKey := fmt.Sprintf("gachas:%d", gachaID)
	cached, err := redisClient.Get(ctx, cacheKey).Bytes()
	if errors.Is(err, redis.Nil) {
	} else if err != nil {
		fmt.Fprintf(os.Stderr, "gacha cache get: %v\n", err)
	} else {
		var body getGachaHTTPResponseBody
		if err := json.Unmarshal(cached, &body); err != nil {
			fmt.Fprintf(os.Stderr, "gacha cache decode: %v\n", err)
		} else {
			return c.JSON(http.StatusOK, body)
		}
	}

	var gacha dbRow1ForGetGacha
	if err := dbReplica.GetContext(ctx, &gacha, `
		SELECT
			g.category_id,
			gacha_categories.name AS gacha_category_name,
			g.name,
			g.draw_coin,
			g.slots,
			g.is_featured
		FROM gachas g
		INNER JOIN gacha_categories ON gacha_categories.id = g.category_id
		WHERE g.id = $1
	`, gachaID); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return echo.NewHTTPError(http.StatusNotFound, "gacha not found")
		}
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	var drawCount int
	if err := dbReplica.GetContext(ctx, &drawCount, `
		SELECT COUNT(*)::int
		FROM gacha_results
		WHERE gacha_id = $1
	`, gachaID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	goodsCacheKey := fmt.Sprintf("gachas:%d:goods", gachaID)
	var goods []gachaGoodsDBRowForGetGacha
	cachedGoods, err := redisClient.Get(ctx, goodsCacheKey).Bytes()
	if errors.Is(err, redis.Nil) {
		goods = nil
	} else if err != nil {
		fmt.Fprintf(os.Stderr, "gacha goods cache get: %v\n", err)
	} else if err := json.Unmarshal(cachedGoods, &goods); err != nil {
		fmt.Fprintf(os.Stderr, "gacha goods cache decode: %v\n", err)
		goods = nil
	}
	if goods == nil {
		goods = make([]gachaGoodsDBRowForGetGacha, 0)
		if err := dbReplica.SelectContext(ctx, &goods, `
			SELECT
				goods.name AS goods_name,
				gacha_goods.exchangeable_coin,
				prizes.name AS prize_name,
				COUNT(*)::int AS stock
			FROM gacha_goods
			INNER JOIN goods ON goods.id = gacha_goods.goods_id
			INNER JOIN prizes ON prizes.id = gacha_goods.prize_id
			WHERE gacha_goods.gacha_id = $1
			GROUP BY
				goods.id,
				goods.name,
				gacha_goods.exchangeable_coin,
				prizes.id
		`, gachaID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}
		goodsPayload, err := json.Marshal(goods)
		if err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}
		if err := redisClient.SetArgs(ctx, goodsCacheKey, goodsPayload, redis.SetArgs{
			Mode: "NX",
			TTL:  5 * time.Minute,
		}).Err(); err != nil && !errors.Is(err, redis.Nil) {
			fmt.Fprintf(os.Stderr, "gacha goods cache set: %v\n", err)
		}
	}

	var prizeMinGuaranteeCoin int
	if err := dbReplica.GetContext(ctx, &prizeMinGuaranteeCoin, `
		SELECT MIN(exchangeable_coin)
		FROM gacha_goods
		WHERE gacha_id = $1
	`, gachaID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	goodsForHTTPResponseBody := make([]goodsElemForGetGachaHTTPResponseBody, len(goods))
	for i, g := range goods {
		goodsForHTTPResponseBody[i] = goodsElemForGetGachaHTTPResponseBody{
			GoodsName: g.GoodsName,
			Coin:      g.ExchangeableCoin,
			PrizeName: g.PrizeName,
			Stock:     g.Stock,
		}
	}

	res := getGachaHTTPResponseBody{
		CategoryID:            gacha.GachaCategoryID,
		CategoryName:          gacha.GachaCategoryName,
		Name:                  gacha.Name,
		DrawCoin:              gacha.DrawCoin,
		PrizeMinGuaranteeCoin: prizeMinGuaranteeCoin,
		Slots:                 gacha.Slots,
		RemainingSlots:        gacha.Slots - drawCount,
		IsFeatured:            gacha.IsFeatured,
		Goods:                 goodsForHTTPResponseBody,
	}
	payload, err := json.Marshal(res)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	if err := redisClient.SetArgs(ctx, cacheKey, payload, redis.SetArgs{
		Mode: "NX",
		TTL:  10 * time.Second,
	}).Err(); err != nil && !errors.Is(err, redis.Nil) {
		fmt.Fprintf(os.Stderr, "gacha cache set: %v\n", err)
	}
	return c.JSON(http.StatusOK, res)
}

type postGachaStartHTTPRequestPathParameter struct {
	GachaID int `param:"gacha_id"`
}

type postGachaStartHTTPRequestBody struct {
	DrawCount int `json:"count"`
}

type gachaResultForPostGachaStartHTTPResponseBody struct {
	ID               int    `json:"id"`
	GoodsName        string `json:"goods_name"`
	ExchangeableCoin int    `json:"exchangeable_coin"`
	Prize            string `json:"prize"`
}

type postGachaStartHTTPResponseBody struct {
	DrawCount    int                                            `json:"draw_count"`
	SpentCoin    int                                            `json:"spent_coin"`
	GachaResults []gachaResultForPostGachaStartHTTPResponseBody `json:"gacha_results"`
}

type dbRow1ForPostGachaStart struct {
	ID             int `db:"id"`
	DrawCoin       int `db:"draw_coin"`
	RemainingSlots int `db:"remaining_slots"`
}

type dbRow2ForPostGachaStart struct {
	SlotID           int    `db:"slot_id"`
	ID               int    `db:"id"`
	Name             string `db:"name"`
	ExchangeableCoin int    `db:"exchangeable_coin"`
	PrizeID          int    `db:"prize_id"`
	Prize            string `db:"prize"`
}

func PostGachaStart(c *echo.Context) error {
	ctx := c.Request().Context()

	user, ok := getUserFromContext(c.Request().Context())
	if !ok {
		return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	var reqPath postGachaStartHTTPRequestPathParameter
	if err := echo.BindPathValues(c, &reqPath); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	gachaID := reqPath.GachaID

	var reqBody postGachaStartHTTPRequestBody
	if err := echo.BindBody(c, &reqBody); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	if reqBody.DrawCount != 1 && reqBody.DrawCount != 10 && reqBody.DrawCount != 100 {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	drawCount := reqBody.DrawCount

	tx, err := db.BeginTxx(ctx, nil)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	defer tx.Rollback()

	var gacha dbRow1ForPostGachaStart
	if err := tx.GetContext(ctx, &gacha, `
		SELECT
			g.id,
			g.draw_coin,
			(
				SELECT COUNT(*)::int
				FROM gacha_goods gg
				WHERE gg.gacha_id = g.id AND gg.drawn_at IS NULL
			) AS remaining_slots
		FROM gachas g
		WHERE g.id = $1
	`, gachaID); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return echo.NewHTTPError(http.StatusNotFound, "gacha not found")
		}
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	if gacha.RemainingSlots <= 0 {
		return echo.NewHTTPError(http.StatusBadRequest, "no remaining slots")
	}
	if gacha.RemainingSlots < drawCount {
		return echo.NewHTTPError(http.StatusBadRequest, "not enough remaining slots")
	}

	coinNeeded := drawCount * gacha.DrawCoin

	var coinBalance int
	if err := tx.GetContext(ctx, &coinBalance, `
		SELECT coins
		FROM user_coins
		WHERE user_id = $1
		FOR UPDATE
	`, user.ID); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			coinBalance = 0
		} else {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}
	}

	if coinBalance < coinNeeded {
		return echo.NewHTTPError(http.StatusBadRequest, "insufficient coins")
	}

	pickedGoods := make([]dbRow2ForPostGachaStart, 0, drawCount)
	if err := tx.SelectContext(ctx, &pickedGoods, `
		SELECT
			gacha_goods.id AS slot_id,
			goods.id,
			goods.name,
			gacha_goods.exchangeable_coin,
			gacha_goods.prize_id,
			prizes.name AS prize
		FROM gacha_goods
		INNER JOIN goods ON goods.id = gacha_goods.goods_id
		INNER JOIN prizes ON prizes.id = gacha_goods.prize_id
		WHERE gacha_goods.gacha_id = $1
			AND gacha_goods.drawn_at IS NULL
		ORDER BY gacha_goods.draw_order
		LIMIT $2
		FOR UPDATE OF gacha_goods SKIP LOCKED
	`, gachaID, drawCount); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	if len(pickedGoods) < drawCount {
		return echo.NewHTTPError(http.StatusBadRequest, "not enough remaining slots")
	}

	gachaResults := make([]gachaResultForPostGachaStartHTTPResponseBody, drawCount)
	for i, goodsElem := range pickedGoods {
		drawnAt := time.Now()
		var gachaResultID int
		if err := tx.QueryRowxContext(ctx, `
			INSERT INTO gacha_results (user_id, gacha_id, goods_id, prize_id, exchangeable_coin, gacha_goods_id, drawn_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
			RETURNING id
		`, user.ID, gacha.ID, goodsElem.ID, goodsElem.PrizeID, goodsElem.ExchangeableCoin, goodsElem.SlotID, drawnAt).Scan(&gachaResultID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}

		var coinHistoryID int
		if err := tx.QueryRowxContext(ctx, `
			INSERT INTO coin_histories (coin, event, exchanged_at)
			VALUES ($1, 'gacha_draw', $2)
			RETURNING id
		`, gacha.DrawCoin, drawnAt).Scan(&coinHistoryID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}

		if _, err := tx.ExecContext(ctx, `
			INSERT INTO gacha_results_coin_histories (gacha_result_id, coin_history_id)
			VALUES ($1, $2)
		`, gachaResultID, coinHistoryID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}

		if _, err := tx.ExecContext(ctx, `
			UPDATE gacha_goods
			SET drawn_at = $1
			WHERE id = $2
		`, drawnAt, goodsElem.SlotID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}

		gachaResults[i] = gachaResultForPostGachaStartHTTPResponseBody{
			ID:               gachaResultID,
			GoodsName:        goodsElem.Name,
			ExchangeableCoin: goodsElem.ExchangeableCoin,
			Prize:            goodsElem.Prize,
		}
	}

	if _, err := tx.ExecContext(ctx, `
		UPDATE user_coins
		SET coins = coins - $2
		WHERE user_id = $1
	`, user.ID, coinNeeded); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	if err := tx.Commit(); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	return c.JSON(http.StatusCreated, postGachaStartHTTPResponseBody{
		DrawCount:    drawCount,
		SpentCoin:    coinNeeded,
		GachaResults: gachaResults,
	})
}

const (
	gachaResultsDefaultLimit = 20
	gachaResultsMaxLimit     = 100
)

type gachaResultForGetGachaResultsHTTPResponseBody struct {
	ID           int       `json:"id"`
	GachaID      int       `json:"gacha_id"`
	GachaName    string    `json:"gacha_name"`
	GoodsName    string    `json:"goods_name"`
	ExchangeCoin int       `json:"exchange_coin"`
	Prize        string    `json:"prize"`
	DrawnAt      time.Time `json:"drawn_at"`
}

type getGachaResultsHTTPResponseBody struct {
	GachaResults         []gachaResultForGetGachaResultsHTTPResponseBody `json:"gacha_results"`
	TotalGachaResultsNum int                                             `json:"total_gacha_results_num"`
	Limit                int                                             `json:"limit"`
	Offset               int                                             `json:"offset"`
}

type dbRowForGetGachaResults struct {
	ID               int       `db:"id"`
	GachaID          int       `db:"gacha_id"`
	GachaName        string    `db:"gacha_name"`
	GoodsName        string    `db:"goods_name"`
	ExchangeableCoin int       `db:"exchangeable_coin"`
	Prize            string    `db:"prize"`
	DrawnAt          time.Time `db:"drawn_at"`
}

type getGachaResultsHTTPRequestQuery struct {
	Limit  *int `query:"limit"`
	Offset *int `query:"offset"`
}

func GetGachaResults(c *echo.Context) error {
	ctx := c.Request().Context()

	user, ok := getUserFromContext(c.Request().Context())
	if !ok {
		return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	var reqQuery getGachaResultsHTTPRequestQuery
	if err := echo.BindQueryParams(c, &reqQuery); err != nil {
		return err
	}
	limit, offset, err := limitOffsetFromParams(reqQuery.Limit, reqQuery.Offset, gachaResultsDefaultLimit, gachaResultsMaxLimit)
	if err != nil {
		return err
	}

	var totalGachaResultsNum int
	if err := dbReplica.GetContext(ctx, &totalGachaResultsNum, `
		SELECT COUNT(*)::int
		FROM gacha_results
		WHERE user_id = $1 AND exchanged_at IS NULL
	`, user.ID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	rows := make([]dbRowForGetGachaResults, 0)
	if err := dbReplica.SelectContext(ctx, &rows, `
		SELECT
			gacha_results.id,
			gacha_results.gacha_id,
			gachas.name AS gacha_name,
			goods.name AS goods_name,
			gacha_results.exchangeable_coin,
			prizes.name AS prize,
			gacha_results.drawn_at
		FROM gacha_results
		INNER JOIN gachas ON gachas.id = gacha_results.gacha_id
		INNER JOIN goods ON goods.id = gacha_results.goods_id
		INNER JOIN prizes ON prizes.id = gacha_results.prize_id
		WHERE gacha_results.user_id = $1 AND gacha_results.exchanged_at IS NULL
		ORDER BY gacha_results.id DESC
		LIMIT $2 OFFSET $3
	`, user.ID, limit, offset); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	gachaResults := make([]gachaResultForGetGachaResultsHTTPResponseBody, len(rows))
	for i, row := range rows {
		gachaResults[i] = gachaResultForGetGachaResultsHTTPResponseBody{
			ID:           row.ID,
			GachaID:      row.GachaID,
			GachaName:    row.GachaName,
			GoodsName:    row.GoodsName,
			ExchangeCoin: row.ExchangeableCoin,
			Prize:        row.Prize,
			DrawnAt:      row.DrawnAt,
		}
	}

	return c.JSON(http.StatusOK, getGachaResultsHTTPResponseBody{
		GachaResults:         gachaResults,
		TotalGachaResultsNum: totalGachaResultsNum,
		Limit:                limit,
		Offset:               offset,
	})
}

type postGachaResultsRefundHTTPRequestBody struct {
	GachaResultIDs []int `json:"gacha_result_ids"`
}

type dbRow1ForPostGachaResultsRefund struct {
	ID               int `db:"id"`
	GachaID          int `db:"gacha_id"`
	GoodsID          int `db:"goods_id"`
	ExchangeableCoin int `db:"exchangeable_coin"`
}

func PostGachaResultsRefund(c *echo.Context) error {
	ctx := c.Request().Context()

	user, ok := getUserFromContext(c.Request().Context())
	if !ok {
		return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	var reqBody postGachaResultsRefundHTTPRequestBody
	if err := echo.BindBody(c, &reqBody); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	if len(reqBody.GachaResultIDs) == 0 {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}

	tx, err := db.BeginTxx(ctx, nil)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	defer tx.Rollback()

	gachaResultsIDs := make([]int, len(reqBody.GachaResultIDs))
	for i, id := range reqBody.GachaResultIDs {
		gachaResultsIDs[i] = id
	}

	query1, args1, err := sqlx.In(`
		SELECT id, gacha_id, goods_id, exchangeable_coin
		FROM gacha_results
		WHERE id IN (?) AND user_id = ?
		FOR UPDATE
	`, gachaResultsIDs, user.ID)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	gachaResults := make([]dbRow1ForPostGachaResultsRefund, 0)
	if err := tx.SelectContext(ctx, &gachaResults, tx.Rebind(query1), args1...); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	if len(gachaResults) != len(reqBody.GachaResultIDs) {
		return echo.NewHTTPError(http.StatusNotFound, "gacha results not found")
	}

	query2, args2, err := sqlx.In(`
		SELECT EXISTS(
			SELECT 1
			FROM gacha_result_exchange_coin_histories
			WHERE gacha_result_id IN (?)
		)
	`, gachaResultsIDs)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	var isExchanged bool
	if err := tx.GetContext(ctx, &isExchanged, tx.Rebind(query2), args2...); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	if isExchanged {
		return echo.NewHTTPError(http.StatusBadRequest, "already refunded")
	}

	var totalExchangeableCoin int
	for _, gachaResult := range gachaResults {
		totalExchangeableCoin += gachaResult.ExchangeableCoin
	}

	var coinHistoryID int
	exchangedAt := time.Now()
	if err := tx.QueryRowxContext(ctx, `
		INSERT INTO coin_histories (coin, event, exchanged_at)
		VALUES ($1, 'goods_exchange', $2)
		RETURNING id
	`, totalExchangeableCoin, exchangedAt).Scan(&coinHistoryID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	for _, gachaResult := range gachaResults {
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO gacha_result_exchange_coin_histories (gacha_result_id, coin_history_id)
			VALUES ($1, $2)
		`, gachaResult.ID, coinHistoryID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}
		if _, err := tx.ExecContext(ctx, `
			UPDATE gacha_results
			SET exchanged_at = $1
			WHERE id = $2
		`, exchangedAt, gachaResult.ID); err != nil {
			return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
		}
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO user_coins (user_id, coins)
		VALUES ($1, $2)
		ON CONFLICT (user_id) DO UPDATE
		SET coins = user_coins.coins + EXCLUDED.coins
	`, user.ID, totalExchangeableCoin); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	if err := tx.Commit(); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	return c.NoContent(http.StatusNoContent)
}

type postChargeHTTPRequestBody struct {
	Amount int `json:"amount"`
}

func PostCharge(c *echo.Context) error {
	ctx := c.Request().Context()

	user, ok := getUserFromContext(ctx)
	if !ok {
		return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	var reqBody postChargeHTTPRequestBody
	if err := echo.BindBody(c, &reqBody); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	if reqBody.Amount <= 0 {
		return echo.NewHTTPError(http.StatusBadRequest, "amount is required")
	}

	tx, err := db.BeginTxx(ctx, nil)
	if err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	defer tx.Rollback()

	var chargeID int
	if err := tx.QueryRowxContext(ctx, `
		INSERT INTO charges (user_id, amount)
		VALUES ($1, $2)
		RETURNING id
	`, user.ID, reqBody.Amount).Scan(&chargeID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	var coinHistoryID int
	if err := tx.QueryRowxContext(ctx, `
		INSERT INTO coin_histories (coin, event, exchanged_at)
		VALUES ($1, 'charge', $2)
		RETURNING id
	`, reqBody.Amount, time.Now()).Scan(&coinHistoryID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO charges_coin_histories (charge_id, coin_history_id)
		VALUES ($1, $2)
	`, chargeID, coinHistoryID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO user_coins (user_id, coins)
		VALUES ($1, $2)
		ON CONFLICT (user_id) DO UPDATE
		SET coins = user_coins.coins + EXCLUDED.coins
	`, user.ID, reqBody.Amount); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	if err := tx.Commit(); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	return c.NoContent(http.StatusNoContent)
}

type getProfileHTTPResponseBody struct {
	Email       string `json:"email"`
	CoinBalance int    `json:"coin_balance"`
}

func GetProfile(c *echo.Context) error {
	ctx := c.Request().Context()

	user, ok := getUserFromContext(c.Request().Context())
	if !ok {
		return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	var coinBalance int
	if err := db.GetContext(ctx, &coinBalance, `
		SELECT COALESCE((SELECT coins FROM user_coins WHERE user_id = $1), 0)::int
	`, user.ID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	return c.JSON(http.StatusOK, getProfileHTTPResponseBody{
		Email:       user.Email,
		CoinBalance: coinBalance,
	})
}

const (
	coinHistoriesDefaultLimit = 20
	coinHistoriesMaxLimit     = 100
)

type coinHistoryForGetCoinHistoriesHTTPResponseBody struct {
	Coin        int       `json:"coin"`
	Event       string    `json:"event"`
	ExchangedAt time.Time `json:"exchanged_at"`
}

type getCoinHistoriesHTTPResponseBody struct {
	CoinHistories         []coinHistoryForGetCoinHistoriesHTTPResponseBody `json:"coin_histories"`
	TotalCoinHistoriesNum int                                              `json:"total_coin_histories_num"`
	Limit                 int                                              `json:"limit"`
	Offset                int                                              `json:"offset"`
}

type dbRowForGetCoinHistories struct {
	Coin        int       `db:"coin"`
	Event       string    `db:"event"`
	ExchangedAt time.Time `db:"exchanged_at"`
}

type getCoinHistoriesHTTPRequestQuery struct {
	Limit  *int `query:"limit"`
	Offset *int `query:"offset"`
}

func GetCoinHistories(c *echo.Context) error {
	ctx := c.Request().Context()

	user, ok := getUserFromContext(c.Request().Context())
	if !ok {
		return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	var reqQuery getCoinHistoriesHTTPRequestQuery
	if err := echo.BindQueryParams(c, &reqQuery); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	limit, offset, err := limitOffsetFromParams(reqQuery.Limit, reqQuery.Offset, coinHistoriesDefaultLimit, coinHistoriesMaxLimit)
	if err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}

	var totalCoinHistoriesNum int
	if err := dbReplica.GetContext(ctx, &totalCoinHistoriesNum, `
		SELECT COUNT(*)::int
		FROM (
			SELECT ch.id, ch.coin, ch.event, ch.exchanged_at
			FROM coin_histories ch
			INNER JOIN charges_coin_histories cch ON cch.coin_history_id = ch.id
			INNER JOIN charges c ON c.id = cch.charge_id
			WHERE c.user_id = $1
			UNION ALL
			SELECT ch.id, ch.coin, ch.event, ch.exchanged_at
			FROM coin_histories ch
			INNER JOIN gacha_results_coin_histories grch ON grch.coin_history_id = ch.id
			INNER JOIN gacha_results gr ON gr.id = grch.gacha_result_id
			WHERE gr.user_id = $1
			UNION ALL
			SELECT ch.id, ch.coin, ch.event, ch.exchanged_at
			FROM coin_histories ch
			INNER JOIN gacha_result_exchange_coin_histories grech ON grech.coin_history_id = ch.id
			INNER JOIN gacha_results gr ON gr.id = grech.gacha_result_id
			WHERE gr.user_id = $1
		) AS user_coin_histories
	`, user.ID); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	rows := make([]dbRowForGetCoinHistories, 0)
	if err := dbReplica.SelectContext(ctx, &rows, `
		SELECT coin, event, exchanged_at
		FROM (
			SELECT ch.id, ch.coin, ch.event, ch.exchanged_at
			FROM coin_histories ch
			INNER JOIN charges_coin_histories cch ON cch.coin_history_id = ch.id
			INNER JOIN charges c ON c.id = cch.charge_id
			WHERE c.user_id = $1
			UNION ALL
			SELECT ch.id, ch.coin, ch.event, ch.exchanged_at
			FROM coin_histories ch
			INNER JOIN gacha_results_coin_histories grch ON grch.coin_history_id = ch.id
			INNER JOIN gacha_results gr ON gr.id = grch.gacha_result_id
			WHERE gr.user_id = $1
			UNION ALL
			SELECT ch.id, ch.coin, ch.event, ch.exchanged_at
			FROM coin_histories ch
			INNER JOIN gacha_result_exchange_coin_histories grech ON grech.coin_history_id = ch.id
			INNER JOIN gacha_results gr ON gr.id = grech.gacha_result_id
			WHERE gr.user_id = $1
		) AS user_coin_histories
		ORDER BY id DESC
		LIMIT $2 OFFSET $3
	`, user.ID, limit, offset); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	coinHistories := make([]coinHistoryForGetCoinHistoriesHTTPResponseBody, len(rows))
	for i, row := range rows {
		coinHistories[i] = coinHistoryForGetCoinHistoriesHTTPResponseBody{
			Coin:        row.Coin,
			Event:       row.Event,
			ExchangedAt: row.ExchangedAt,
		}
	}

	return c.JSON(http.StatusOK, getCoinHistoriesHTTPResponseBody{
		CoinHistories:         coinHistories,
		TotalCoinHistoriesNum: totalCoinHistoriesNum,
		Limit:                 limit,
		Offset:                offset,
	})
}

type postAuthSignUpHTTPRequestBody struct {
	Email string `json:"email"`
}

func PostAuthSignup(c *echo.Context) error {
	ctx := c.Request().Context()

	var req postAuthSignUpHTTPRequestBody
	if err := echo.BindBody(c, &req); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	email := strings.TrimSpace(req.Email)

	if _, err := db.ExecContext(ctx, `
		INSERT INTO users (email) VALUES ($1)
	`, email); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return echo.NewHTTPError(http.StatusBadRequest, "bad request")
		}
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	return c.NoContent(http.StatusNoContent)
}

const accessTokenTTL = 24 * time.Hour

type postAuthSignInHTTPRequestBody struct {
	Email string `json:"email"`
}

type postAuthSignInHTTPResponseBody struct {
	AccessToken string `json:"access_token"`
	Email       string `json:"email"`
}

func PostAuthSignin(c *echo.Context) error {
	ctx := c.Request().Context()

	var reqBody postAuthSignInHTTPRequestBody
	if err := echo.BindBody(c, &reqBody); err != nil {
		return echo.NewHTTPError(http.StatusBadRequest, "bad request")
	}
	email := reqBody.Email

	var userID int
	if err := db.GetContext(ctx, &userID, `
		SELECT id FROM users WHERE email = $1
	`, email); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
		}
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	accessToken := rand.Text()
	expiresAt := time.Now().UTC().Add(accessTokenTTL)

	if _, err := db.ExecContext(ctx, `
		INSERT INTO access_tokens (token, user_id, expires_at)
		VALUES ($1, $2, $3)
	`, accessToken, userID, expiresAt); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}

	return c.JSON(http.StatusOK, postAuthSignInHTTPResponseBody{
		AccessToken: accessToken,
		Email:       email,
	})
}

func PostAuthSignout(c *echo.Context) error {
	ctx := c.Request().Context()

	user, ok := getUserFromContext(ctx)
	if !ok {
		return echo.NewHTTPError(http.StatusUnauthorized, "unauthorized")
	}

	if _, err := db.ExecContext(ctx, `DELETE FROM access_tokens WHERE token = $1`, user.AccessToken); err != nil {
		return echo.NewHTTPError(http.StatusInternalServerError, "internal server error")
	}
	return c.NoContent(http.StatusNoContent)
}
